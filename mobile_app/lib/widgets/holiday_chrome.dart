import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Signature 2px Winter Holiday string-light gradient hairline
class HolidayStringLightBar extends StatelessWidget {
  final double height;

  const HolidayStringLightBar({super.key, this.height = 2.0});

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [
            AppTheme.pine,
            AppTheme.gold,
            AppTheme.primary,
            AppTheme.cyan,
          ],
        ),
        boxShadow: [
          BoxShadow(
            color: Color(0x55FBBF24),
            blurRadius: 10,
            offset: Offset(0, 1),
          ),
        ],
      ),
    );
  }
}

/// Brand mark ("CINEVIET") crowned with a minimalist Santa hat on the "C"
class FestiveBrandLogo extends StatelessWidget {
  final double fontSize;

  const FestiveBrandLogo({super.key, this.fontSize = 21});

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 5, left: 3),
          child: RichText(
            text: TextSpan(
              style: TextStyle(
                fontSize: fontSize,
                fontWeight: FontWeight.w900,
                letterSpacing: 1.0,
                height: 1.0,
              ),
              children: [
                const TextSpan(
                  text: 'CINE',
                  style: TextStyle(color: AppTheme.textPrimary),
                ),
                TextSpan(
                  text: 'VIET',
                  style: TextStyle(
                    color: AppTheme.primary,
                    shadows: [
                      Shadow(
                        color: AppTheme.primary.withOpacity(0.55),
                        blurRadius: 10,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        Positioned(
          top: -5,
          left: -3,
          child: IgnorePointer(
            child: Transform.rotate(
              angle: -12 * math.pi / 180,
              child: const CustomPaint(
                size: Size(18, 16),
                painter: _SantaHatPainter(),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _SantaHatPainter extends CustomPainter {
  const _SantaHatPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final redPaint = Paint()..color = AppTheme.primary;
    final whitePaint = Paint()..color = AppTheme.textPrimary;

    final body = Path()
      ..moveTo(size.width * 0.14, size.height * 0.78)
      ..quadraticBezierTo(
        size.width * 0.38,
        size.height * 0.14,
        size.width * 0.84,
        size.height * 0.34,
      )
      ..lineTo(size.width * 0.88, size.height * 0.62)
      ..lineTo(size.width * 0.22, size.height * 0.82)
      ..close();
    canvas.drawPath(body, redPaint);

    // Brim
    final brimRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(
        size.width * 0.08,
        size.height * 0.68,
        size.width * 0.68,
        size.height * 0.24,
      ),
      const Radius.circular(4),
    );
    canvas.drawRRect(brimRect, whitePaint);

    // Pom-pom
    canvas.drawCircle(
      Offset(size.width * 0.86, size.height * 0.44),
      size.width * 0.13,
      whitePaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Subtle warm bokeh & frost snow accents tucked behind hero content (never interactive)
class WinterBackdropGlow extends StatelessWidget {
  const WinterBackdropGlow({super.key});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Stack(
        children: [
          Positioned(
            top: -70,
            right: -40,
            child: Container(
              width: 240,
              height: 240,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    AppTheme.gold.withOpacity(0.11),
                    AppTheme.primary.withOpacity(0.05),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
          const Positioned(
            top: 24,
            left: 22,
            child: _FrostDot(size: 5, opacity: 0.28),
          ),
          const Positioned(
            top: 66,
            right: 42,
            child: _FrostDot(size: 4, opacity: 0.22),
          ),
          const Positioned(
            top: 118,
            left: 112,
            child: _FrostDot(size: 4, opacity: 0.20),
          ),
          const Positioned(
            top: 90,
            right: 120,
            child: _FrostDot(size: 5, color: AppTheme.gold, opacity: 0.18),
          ),
        ],
      ),
    );
  }
}

class _FrostDot extends StatelessWidget {
  final double size;
  final double opacity;
  final Color color;

  const _FrostDot({
    required this.size,
    required this.opacity,
    this.color = AppTheme.frostIce,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: color.withOpacity(opacity),
      ),
    );
  }
}
