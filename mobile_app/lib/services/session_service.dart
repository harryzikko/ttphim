import 'dart:convert';
import 'dart:io' show Platform;
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

class SessionService {
  static const _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
  );
  static const _androidCompatStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: false),
  );

  static const String _vaultPrefKey = 'cineviet_session_envelope_v2';
  static const String _vaultPrefix = 'cv2:';
  static const List<int> _vaultSeed = <int>[
    0x43, 0x69, 0x6e, 0x65, 0x56, 0x69, 0x65, 0x74,
    0x5f, 0x53, 0x65, 0x73, 0x73, 0x69, 0x6f, 0x6e,
    0x5f, 0x56, 0x61, 0x75, 0x6c, 0x74, 0x5f, 0x32,
    0x30, 0x32, 0x36, 0x5f, 0x6b, 0x65, 0x79, 0x21,
  ];

  static final ValueNotifier<int> changes = ValueNotifier(0);
  static Future<void> _pendingWrite = Future<void>.value();

  static Future<T> _serialized<T>(Future<T> Function() action) {
    final next = _pendingWrite.then((_) => action());
    _pendingWrite = next.then((_) {}, onError: (_) {});
    return next;
  }

  static bool get _isAndroid {
    if (kIsWeb) return false;
    try {
      return Platform.isAndroid;
    } catch (_) {
      return false;
    }
  }

  static Future<String?> _safeSecureRead(String key) async {
    try {
      final primary = await _storage.read(key: key);
      if (primary != null && primary.isNotEmpty) return primary;
    } catch (_) {}
    if (_isAndroid) {
      try {
        final fallback = await _androidCompatStorage.read(key: key);
        if (fallback != null && fallback.isNotEmpty) return fallback;
      } catch (_) {}
    }
    return null;
  }

  static Future<void> _safeSecureWrite(String key, String value) async {
    try {
      await _storage.write(key: key, value: value);
    } catch (_) {}
    if (_isAndroid) {
      try {
        await _androidCompatStorage.write(key: key, value: value);
      } catch (_) {}
    }
  }

  static Future<void> _safeSecureDelete(String key) async {
    try {
      await _storage.delete(key: key);
    } catch (_) {}
    if (_isAndroid) {
      try {
        await _androidCompatStorage.delete(key: key);
      } catch (_) {}
    }
  }

  static List<int> _deriveBlock(List<int> salt, int counter) {
    var stateA = 0x811c9dc5 ^ counter;
    var stateB = 0x9e3779b9 ^ (counter * 0x45d9f3b);
    for (final b in _vaultSeed) {
      stateA = ((stateA ^ b) * 0x01000193) & 0xffffffff;
      stateB = ((stateB + b + counter) * 0x27d4eb2d) & 0xffffffff;
    }
    for (final b in salt) {
      stateA = ((stateA ^ b) * 0x01000193) & 0xffffffff;
      stateB = ((stateB ^ (b << 3)) * 0x165667b1) & 0xffffffff;
    }
    final block = List<int>.filled(16, 0);
    for (var i = 0; i < 16; i++) {
      stateA ^= (stateA << 13) & 0xffffffff;
      stateA ^= (stateA >> 17) & 0xffffffff;
      stateA ^= (stateA << 5) & 0xffffffff;
      stateB = ((stateB * 0x85ebca6b) ^ (stateA + i)) & 0xffffffff;
      block[i] = ((stateA ^ stateB) >> ((i % 4) * 8)) & 0xff;
    }
    return block;
  }

  static List<int> _computeMac(List<int> salt, List<int> cipher) {
    var h1 = 0x6a09e667;
    var h2 = 0xbb67ae85;
    for (final b in _vaultSeed) {
      h1 = ((h1 ^ b) * 0x01000193) & 0xffffffff;
      h2 = ((h2 + b) * 0x85ebca6b) & 0xffffffff;
    }
    for (final b in salt) {
      h1 = ((h1 ^ b) * 0x27d4eb2d) & 0xffffffff;
      h2 = ((h2 ^ (b * 31)) * 0xc2b2ae35) & 0xffffffff;
    }
    for (var i = 0; i < cipher.length; i++) {
      h1 = ((h1 ^ cipher[i]) * 0x01000193) & 0xffffffff;
      h2 = ((h2 + cipher[i] + i) * 0x165667b1) & 0xffffffff;
    }
    return <int>[
      (h1 >> 24) & 0xff,
      (h1 >> 16) & 0xff,
      (h1 >> 8) & 0xff,
      h1 & 0xff,
      (h2 >> 24) & 0xff,
      (h2 >> 16) & 0xff,
      (h2 >> 8) & 0xff,
      h2 & 0xff,
    ];
  }

  static String _sealEnvelope(String token, Map<String, dynamic> user) {
    Random rng;
    try {
      rng = Random.secure();
    } catch (_) {
      rng = Random();
    }
    final salt = List<int>.generate(12, (_) => rng.nextInt(256));
    final plain = utf8.encode(json.encode(<String, dynamic>{'t': token, 'u': user}));
    final cipher = List<int>.filled(plain.length, 0);
    var prev = 0x5a;
    for (var i = 0; i < plain.length; i++) {
      final block = _deriveBlock(salt, i ~/ 16);
      final mixed = plain[i] ^ block[i % 16] ^ prev;
      cipher[i] = mixed & 0xff;
      prev = cipher[i];
    }
    final mac = _computeMac(salt, cipher);
    final packed = <int>[...salt, ...mac, ...cipher];
    return '$_vaultPrefix${base64Url.encode(packed)}';
  }

  static Map<String, dynamic>? _openEnvelope(String? raw) {
    if (raw == null || !raw.startsWith(_vaultPrefix)) return null;
    try {
      final packed = base64Url.decode(raw.substring(_vaultPrefix.length));
      if (packed.length < 21) return null;
      final salt = packed.sublist(0, 12);
      final mac = packed.sublist(12, 20);
      final cipher = packed.sublist(20);
      final expectedMac = _computeMac(salt, cipher);
      var diff = 0;
      for (var i = 0; i < 8; i++) {
        diff |= mac[i] ^ expectedMac[i];
      }
      if (diff != 0) return null;

      final plain = List<int>.filled(cipher.length, 0);
      var prev = 0x5a;
      for (var i = 0; i < cipher.length; i++) {
        final block = _deriveBlock(salt, i ~/ 16);
        plain[i] = (cipher[i] ^ block[i % 16] ^ prev) & 0xff;
        prev = cipher[i];
      }
      final decoded = json.decode(utf8.decode(plain));
      if (decoded is! Map<String, dynamic>) return null;
      final token = decoded['t'];
      final user = decoded['u'];
      if (token is! String || token.isEmpty || user is! Map) return null;
      return <String, dynamic>{
        'token': token,
        'user': Map<String, dynamic>.from(user),
      };
    } catch (_) {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> _readVaultSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return _openEnvelope(prefs.getString(_vaultPrefKey));
    } catch (_) {
      return null;
    }
  }

  static Future<void> _writeVaultSession(String token, Map<String, dynamic> user) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_vaultPrefKey, _sealEnvelope(token, user));
    } catch (_) {}
  }

  static Future<void> _saveInternal(String token, Map<String, dynamic> user) async {
    // Write atomic encrypted vault first, then overwrite secure storage in place
    // so concurrent readers during startup restore never observe a missing token.
    await _writeVaultSession(token, user);
    await _safeSecureWrite('cineviet_user', json.encode(user));
    await _safeSecureWrite('cineviet_token', token);
    await _safeSecureDelete('ttphim_token');
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('cineviet_token');
      await prefs.remove('cineviet_user');
      await prefs.remove('ttphim_token');
      await prefs.remove('ttphim_user');
    } catch (_) {}
    changes.value++;
  }

  static Future<void> save(String token, Map<String, dynamic> user) {
    return _serialized(() => _saveInternal(token, user));
  }

  static Future<String?> getToken() async {
    await _pendingWrite;
    final token = await _safeSecureRead('cineviet_token') ?? await _safeSecureRead('ttphim_token');
    if (token != null) {
      // Backfill encrypted sandbox envelope for users upgrading from older builds.
      try {
        final prefs = await SharedPreferences.getInstance();
        if (prefs.getString(_vaultPrefKey) == null) {
          final rawUser = await _safeSecureRead('cineviet_user') ?? await _safeSecureRead('ttphim_user');
          Map<String, dynamic> userMap = const {};
          if (rawUser != null) {
            final parsed = json.decode(rawUser);
            if (parsed is Map) userMap = Map<String, dynamic>.from(parsed);
          }
          await _writeVaultSession(token, userMap);
        }
      } catch (_) {}
      return token;
    }

    // Recover session when iOS Keychain entitlement or Android KeyStore resets across updates.
    final vault = await _readVaultSession();
    if (vault != null) {
      final recoveredToken = vault['token'] as String;
      final recoveredUser = vault['user'] as Map<String, dynamic>;
      await _safeSecureWrite('cineviet_user', json.encode(recoveredUser));
      await _safeSecureWrite('cineviet_token', recoveredToken);
      return recoveredToken;
    }

    // Migrate sessions saved by the earlier app without losing a valid login.
    try {
      final prefs = await SharedPreferences.getInstance();
      final legacyToken = prefs.getString('cineviet_token') ?? prefs.getString('ttphim_token');
      final legacyUser = prefs.getString('cineviet_user') ?? prefs.getString('ttphim_user');
      if (legacyToken != null && legacyUser != null) {
        final user = json.decode(legacyUser);
        if (user is Map<String, dynamic>) {
          await _saveInternal(legacyToken, user);
          return legacyToken;
        }
      }
    } catch (_) {
      /* Ignore an invalid legacy session. */
    }
    return null;
  }

  static Future<Map<String, dynamic>?> getUser() async {
    if (await getToken() == null) return null;
    final raw = await _safeSecureRead('cineviet_user') ?? await _safeSecureRead('ttphim_user');
    if (raw != null) {
      try {
        final decoded = json.decode(raw);
        if (decoded is Map<String, dynamic>) return decoded;
      } on FormatException {
        /* Fallback to vault user if secure storage copy is corrupt. */
      }
    }
    final vault = await _readVaultSession();
    if (vault != null && vault['user'] is Map<String, dynamic>) {
      final user = vault['user'] as Map<String, dynamic>;
      await _safeSecureWrite('cineviet_user', json.encode(user));
      return user;
    }
    return null;
  }

  static Future<void> clear() {
    return _serialized(() async {
      await _safeSecureDelete('cineviet_token');
      await _safeSecureDelete('ttphim_token');
      await _safeSecureDelete('cineviet_user');
      await _safeSecureDelete('ttphim_user');
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove(_vaultPrefKey);
        await prefs.remove('cineviet_token');
        await prefs.remove('cineviet_user');
        await prefs.remove('ttphim_token');
        await prefs.remove('ttphim_user');
      } catch (_) {}
      changes.value++;
    });
  }
}
