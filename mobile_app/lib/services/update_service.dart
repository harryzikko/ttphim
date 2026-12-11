import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/app_update_info.dart';
import 'api_service.dart';
import 'app_config.dart';

class UpdateService {
  static String _version = '1.0.14';
  static int _buildNumber = 15;
  static bool _versionInitialized = false;

  static String get currentVersion => _version;
  static int get currentBuildNumber => _buildNumber;

  static const MethodChannel _channel = MethodChannel(
    'com.cineviet.app/updater',
  );

  static File get _pendingUpdateApkFile =>
      File('${Directory.systemTemp.path}/CineViet_update.apk');

  /// Return size in bytes of any leftover downloaded APK update installer.
  static Future<int> getCachedUpdateApkBytes() async {
    if (kIsWeb) return 0;
    try {
      final file = _pendingUpdateApkFile;
      if (await file.exists()) {
        return await file.length();
      }
    } catch (_) {}
    return 0;
  }

  /// Delete any leftover downloaded APK update installer and return freed bytes.
  static Future<int> clearCachedUpdateApk() async {
    if (kIsWeb) return 0;
    try {
      final file = _pendingUpdateApkFile;
      if (await file.exists()) {
        final size = await file.length();
        await file.delete();
        return size;
      }
    } catch (_) {}
    return 0;
  }

  /// Initialize real installed version from native package manager or PackageInfo
  static Future<void> initVersion() async {
    if (_versionInitialized) return;
    try {
      final info = await PackageInfo.fromPlatform();
      if (info.version.isNotEmpty) {
        _version = info.version.trim();
      }
      final bCode = int.tryParse(info.buildNumber);
      if (bCode != null && bCode > 0) {
        _buildNumber = bCode;
      }
    } catch (_) {
      try {
        final res = await _channel.invokeMethod('getAppVersion');
        if (res is Map) {
          final vName = res['versionName'];
          final vCode = res['versionCode'];
          if (vName is String && vName.trim().isNotEmpty) {
            _version = vName.trim();
          }
          if (vCode is int && vCode > 0) {
            _buildNumber = vCode;
          }
        }
      } catch (_) {}
    }
    _versionInitialized = true;
  }

  /// Compare two semantic version strings (e.g. "1.0.1" vs "1.0.0")
  static bool isNewerVersion(String latest, String current) {
    try {
      final lParts = latest
          .trim()
          .split('.')
          .map((e) => int.tryParse(e) ?? 0)
          .toList();
      final cParts = current
          .trim()
          .split('.')
          .map((e) => int.tryParse(e) ?? 0)
          .toList();
      final maxLen = lParts.length > cParts.length
          ? lParts.length
          : cParts.length;

      for (int i = 0; i < maxLen; i++) {
        final l = i < lParts.length ? lParts[i] : 0;
        final c = i < cParts.length ? cParts[i] : 0;
        if (l > c) return true;
        if (l < c) return false;
      }
    } catch (_) {}
    return false;
  }

  /// Check if a newer version is available from server
  static Future<AppUpdateInfo?> checkUpdate() async {
    try {
      await initVersion();
      final info = await ApiService.getAppUpdate();
      if (!info.enabled) return null;

      final hasNewerBuild = info.latestBuild > currentBuildNumber;
      final hasNewerVer = isNewerVersion(info.latestVersion, currentVersion);

      if (hasNewerBuild || hasNewerVer) {
        return info;
      }
    } catch (e) {
      debugPrint('[UpdateService] Check update error: $e');
    }
    return null;
  }

  /// Get the appropriate download URL based on OS and device type
  static String getDownloadUrl(AppUpdateInfo info, {bool isTv = false}) {
    if (kIsWeb) return info.apkMobileUrl;

    if (Platform.isAndroid) {
      if (isTv) {
        return info.apkTvUrl.isNotEmpty ? info.apkTvUrl : info.apkMobileUrl;
      }
      return info.apkMobileUrl.isNotEmpty ? info.apkMobileUrl : info.apkTvUrl;
    } else if (Platform.isIOS || Platform.isMacOS) {
      return info.iosUrl;
    }
    return info.apkMobileUrl;
  }

  /// Download the APK directly in the app and invoke installation
  static Future<void> downloadAndInstallApk({
    required String downloadUrl,
    required void Function(double progress) onProgress,
    required void Function(String error) onError,
    required void Function() onSuccess,
  }) async {
    http.Client? client;
    try {
      final cleanUrl = downloadUrl.trim();
      if (cleanUrl.isEmpty) {
        onError('Đường dẫn tải APK chưa được thiết lập');
        return;
      }

      // Resolve relative path if provided (e.g. /downloads/app.apk)
      Uri currentUri;
      if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) {
        currentUri = Uri.parse(cleanUrl);
      } else {
        currentUri = AppConfig.backendUri(
          cleanUrl.startsWith('/') ? cleanUrl : '/$cleanUrl',
        );
      }

      client = http.Client();
      http.StreamedResponse response;
      int redirects = 0;

      while (true) {
        final request = http.Request('GET', currentUri);
        response = await client.send(request);

        if ([301, 302, 303, 307, 308].contains(response.statusCode) &&
            response.headers.containsKey('location')) {
          redirects++;
          if (redirects > 5) {
            onError('Quá nhiều lượt chuyển hướng khi tải');
            client.close();
            return;
          }
          final location = response.headers['location']!;
          currentUri = currentUri.resolve(location);
          continue;
        }
        break;
      }

      if (response.statusCode == 404) {
        onError(
          'Không tìm thấy tệp cập nhật (Mã lỗi 404). Vui lòng kiểm tra lại đường dẫn APK trên trang quản trị.',
        );
        client.close();
        return;
      }

      if (response.statusCode != 200) {
        onError('Máy chủ trả về mã lỗi ${response.statusCode}');
        client.close();
        return;
      }

      final contentLength = response.contentLength ?? 0;
      final apkFile = _pendingUpdateApkFile;
      if (await apkFile.exists()) {
        try {
          await apkFile.delete();
        } catch (_) {}
      }

      final sink = apkFile.openWrite();
      int received = 0;

      await for (final chunk in response.stream) {
        received += chunk.length;
        sink.add(chunk);
        if (contentLength > 0) {
          onProgress(received / contentLength);
        } else {
          onProgress(-1.0); // Indeterminate
        }
      }

      await sink.flush();
      await sink.close();
      client.close();

      onProgress(1.0);

      // Trigger Android native package installer
      try {
        final result = await _channel.invokeMethod('installApk', {
          'filePath': apkFile.path,
        });

        if (result == true) {
          onSuccess();
          return;
        }
      } on PlatformException catch (pe) {
        debugPrint(
          '[UpdateService] PlatformException: ${pe.code} - ${pe.message}',
        );
        if (pe.code == 'PERMISSION_REQUIRED') {
          onError(
            'Vui lòng bật quyền "Cài đặt ứng dụng không rõ nguồn" trong cài đặt máy, sau đó ấn Tải lại.',
          );
          return;
        }
        // Fall through to external launcher
      } catch (channelErr) {
        debugPrint(
          '[UpdateService] MethodChannel failed, falling back to external launcher: $channelErr',
        );
      }

      // Fallback: Open URL externally in browser if native channel fails
      try {
        final launched = await launchUrl(
          currentUri,
          mode: LaunchMode.externalApplication,
        );
        if (launched) {
          onSuccess();
          return;
        }
      } catch (_) {}

      try {
        final launched = await launchUrl(
          currentUri,
          mode: LaunchMode.platformDefault,
        );
        if (launched) {
          onSuccess();
          return;
        }
      } catch (_) {}

      onError(
        'Không thể mở trình cài đặt tệp APK tự động. Vui lòng mở trình duyệt và truy cập: $cleanUrl',
      );
    } catch (e) {
      client?.close();
      debugPrint('[UpdateService] Download error: $e');
      onError(
        'Lỗi khi tải bản cập nhật: ${e.toString().replaceAll('Exception:', '').trim()}',
      );
    }
  }

  /// Open iOS update link (IPA / TestFlight / Web)
  static Future<void> openIosUpdate(String url) async {
    try {
      final uri = Uri.parse(url);
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } catch (e) {
      debugPrint('[UpdateService] iOS open update error: $e');
    }
  }
}
