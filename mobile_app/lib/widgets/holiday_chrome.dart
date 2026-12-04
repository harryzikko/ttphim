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

/// Stitch Winter Holiday "CINEVIET" logo lockup with snow caps, Santa sleigh + 2 reindeer, and snowman
class FestiveBrandLogo extends StatelessWidget {
  final double fontSize;

  const FestiveBrandLogo({super.key, this.fontSize = 21});

  @override
  Widget build(BuildContext context) {
    final double logoHeight = (fontSize * 1.95).clamp(32.0, 56.0);
    final double logoWidth = logoHeight * (238.0 / 72.0);
    return Semantics(
      label: 'CineViet',
      child: SizedBox(
        width: logoWidth,
        height: logoHeight,
        child: const CustomPaint(
          painter: _StitchFestiveLogoPainter(),
        ),
      ),
    );
  }
}

class _StitchFestiveLogoPainter extends CustomPainter {
  const _StitchFestiveLogoPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.scale(size.width / 238.0, size.height / 72.0);

    // 1. Golden crescent moon
    final moonOuter = Path()..addOval(Rect.fromCircle(center: const Offset(196, 11), radius: 7.5));
    final moonCut = Path()..addOval(Rect.fromCircle(center: const Offset(199, 10), radius: 6.2));
    final crescent = Path.combine(PathOperation.difference, moonOuter, moonCut);
    canvas.drawPath(crescent, Paint()..color = const Color(0x73FBBF24));

    // 2. Glowing stardust trail & sparkle stars
    final trailPath = Path()
      ..moveTo(10, 26)
      ..quadraticBezierTo(62, 27, 108, 16);
    final trailPaint = Paint()
      ..shader = const LinearGradient(
        colors: [Color(0x0038BDF8), Color(0x99E0F2FE), Color(0xFFFBBF24)],
      ).createShader(const Rect.fromLTWH(10, 14, 98, 14))
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0
      ..strokeCap = StrokeCap.round;
    // Dashed stroke effect
    for (final metric in trailPath.computeMetrics()) {
      double d = 0;
      while (d < metric.length) {
        final end = (d + 3.0).clamp(0.0, metric.length).toDouble();
        canvas.drawPath(metric.extractPath(d, end), trailPaint);
        d += 6.0;
      }
    }
    canvas.drawCircle(const Offset(24, 25), 1.2, Paint()..color = const Color(0xCCBAE6FD));
    canvas.drawCircle(const Offset(56, 24), 1.4, Paint()..color = const Color(0xE6FFFFFF));
    canvas.drawCircle(const Offset(95, 18), 1.6, Paint()..color = const Color(0xFFFBBF24));

    final starCyan = Path()
      ..moveTo(38, 22)
      ..lineTo(39.2, 24.5)
      ..lineTo(41.8, 25.5)
      ..lineTo(39.2, 26.5)
      ..lineTo(38, 29)
      ..lineTo(36.8, 26.5)
      ..lineTo(34.2, 25.5)
      ..lineTo(36.8, 24.5)
      ..close();
    canvas.drawPath(starCyan, Paint()..color = const Color(0xFFE0F2FE));

    final starGold = Path()
      ..moveTo(74, 19)
      ..lineTo(75.5, 22)
      ..lineTo(78.5, 23.2)
      ..lineTo(75.5, 24.4)
      ..lineTo(74, 27.4)
      ..lineTo(72.5, 24.4)
      ..lineTo(69.5, 23.2)
      ..lineTo(72.5, 22)
      ..close();
    canvas.drawPath(starGold, Paint()..color = const Color(0xFFFBBF24));

    // 3. Santa Sleigh & 2 Reindeer
    canvas.save();
    canvas.translate(104, 1);
    canvas.rotate(-5 * 3.14159265 / 180.0);

    final runner = Path()
      ..moveTo(3, 19)
      ..lineTo(29, 19)
      ..quadraticBezierTo(35, 19, 36, 14)
      ..quadraticBezierTo(36.5, 11.8, 34.2, 12.4);
    final goldStroke = Paint()
      ..color = const Color(0xFFFBBF24)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.1
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(runner, goldStroke);
    canvas.drawLine(const Offset(9, 19), const Offset(9, 14.5), goldStroke..strokeWidth = 1.5);
    canvas.drawLine(const Offset(23, 19), const Offset(23, 14.5), goldStroke..strokeWidth = 1.5);

    canvas.drawCircle(const Offset(10, 11.5), 3.6, Paint()..color = const Color(0xFFB91C1C));
    canvas.drawCircle(
      const Offset(10, 11.5),
      3.6,
      Paint()
        ..color = const Color(0xFFFBBF24)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.8,
    );

    final sleigh = Path()
      ..moveTo(4, 10.5)
      ..quadraticBezierTo(5, 15.5, 11, 15.5)
      ..lineTo(26.5, 15.5)
      ..quadraticBezierTo(31, 15.5, 30, 9.5)
      ..lineTo(24.5, 9.5)
      ..quadraticBezierTo(21.5, 12.2, 16, 12.2)
      ..lineTo(9, 12.2)
      ..quadraticBezierTo(6, 12.2, 4, 10.5)
      ..close();
    canvas.drawPath(sleigh, Paint()..color = const Color(0xFFE50914));
    canvas.drawPath(
      sleigh,
      Paint()
        ..color = const Color(0xFFFBBF24)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.0,
    );

    final torso = Path()
      ..moveTo(13.5, 12.2)
      ..quadraticBezierTo(17, 7.5, 21, 12.2)
      ..close();
    canvas.drawPath(torso, Paint()..color = const Color(0xFFE50914));
    canvas.drawCircle(const Offset(17.2, 6.8), 2.8, Paint()..color = Colors.white);
    final hat = Path()
      ..moveTo(14.2, 6.2)
      ..quadraticBezierTo(17.2, 1.5, 20.6, 5.8)
      ..close();
    canvas.drawPath(hat, Paint()..color = const Color(0xFFE50914));
    canvas.drawCircle(const Offset(21, 4.8), 1.3, Paint()..color = Colors.white);
    canvas.drawLine(
      const Offset(20, 10),
      const Offset(23.2, 7.2),
      Paint()
        ..color = const Color(0xFFE50914)
        ..strokeWidth = 1.7
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawLine(
      const Offset(29, 11.5),
      const Offset(74, 8),
      Paint()
        ..color = const Color(0xF2FBBF24)
        ..strokeWidth = 1.0,
    );

    void drawDeer(double dx, double dy, bool rudolph) {
      canvas.save();
      canvas.translate(dx, dy);
      canvas.drawOval(
        const Rect.fromLTWH(2.7, 5.5, 9.6, 4.6),
        Paint()..color = const Color(0xFFF8FAFC),
      );
      final head = Path()
        ..moveTo(11, 6.8)
        ..lineTo(13.8, 3.2)
        ..lineTo(16.2, 3.8)
        ..lineTo(14.2, 5.6)
        ..close();
      canvas.drawPath(head, Paint()..color = const Color(0xFFF8FAFC));
      if (rudolph) {
        canvas.drawCircle(const Offset(16.5, 4.0), 1.5, Paint()..color = const Color(0xFFE50914));
      }
      final antlerPaint = Paint()
        ..color = const Color(0xFFFBBF24)
        ..strokeWidth = 1.05
        ..strokeCap = StrokeCap.round;
      canvas.drawLine(const Offset(13, 3.2), const Offset(12.2, 0.2), antlerPaint);
      canvas.drawLine(const Offset(14.2, 3.2), const Offset(15.6, 0.6), antlerPaint);
      final legPaint = Paint()
        ..color = const Color(0xFFE0F2FE)
        ..strokeWidth = 1.4
        ..strokeCap = StrokeCap.round;
      canvas.drawLine(const Offset(3.5, 9.2), const Offset(1, 13.2), legPaint);
      canvas.drawLine(const Offset(10, 9.2), const Offset(13, 12.5), legPaint);
      canvas.restore();
    }

    drawDeer(40, 4, false);
    drawDeer(61, 2, true);
    canvas.restore();

    // 4. Typography CINE (metallic silver) + VIET (crimson glow)
    final silverShader = const LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [Color(0xFFFFFFFF), Color(0xFFE2E8F0), Color(0xFF94A3B8)],
    ).createShader(const Rect.fromLTWH(6, 28, 100, 36));
    final crimsonShader = const LinearGradient(
      begin: Alignment.topCenter,
      end: Alignment.bottomCenter,
      colors: [Color(0xFFFF4757), Color(0xFFE50914), Color(0xFF991B1B)],
    ).createShader(const Rect.fromLTWH(100, 28, 95, 36));

    final tp = TextPainter(
      text: TextSpan(
        style: const TextStyle(
          fontSize: 35,
          fontWeight: FontWeight.w900,
          letterSpacing: 1.4,
          height: 1.0,
        ),
        children: [
          TextSpan(text: 'CINE', style: TextStyle(foreground: Paint()..shader = silverShader)),
          TextSpan(
            text: 'VIET',
            style: TextStyle(
              foreground: Paint()..shader = crimsonShader,
              shadows: const [Shadow(color: Color(0x99E50914), blurRadius: 8)],
            ),
          ),
        ],
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, const Offset(6, 28));

    // 5. Snow caps & icicles across C I N E V I E T
    final snowPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xFFFFFFFF), Color(0xFFE0F2FE), Color(0xFF7DD3FC)],
      ).createShader(const Rect.fromLTWH(6, 28, 186, 16));

    final snowPaths = <Path>[
      Path()..moveTo(7.5, 34)..quadraticBezierTo(17, 28.5, 30, 32.5)..quadraticBezierTo(31.5, 35.5, 28, 36.5)..quadraticBezierTo(18, 33.8, 10, 37.2)..quadraticBezierTo(6.5, 36, 7.5, 34)..close(),
      Path()..moveTo(34.5, 33)..quadraticBezierTo(39, 29.8, 43.5, 33)..quadraticBezierTo(43.5, 36, 39, 36)..quadraticBezierTo(34.5, 36, 34.5, 33)..close(),
      Path()..moveTo(48, 33)..quadraticBezierTo(53, 29.5, 58, 32.5)..lineTo(64, 32.5)..quadraticBezierTo(68, 29.5, 72, 33)..quadraticBezierTo(72, 36, 67, 36)..lineTo(51, 36)..quadraticBezierTo(47, 35.5, 48, 33)..close(),
      Path()..moveTo(76.5, 33)..quadraticBezierTo(88, 29.2, 99, 33)..quadraticBezierTo(99.5, 36, 95, 36)..quadraticBezierTo(86, 34.2, 78, 36)..quadraticBezierTo(75.5, 35.5, 76.5, 33)..close(),
      Path()..moveTo(96, 36)..quadraticBezierTo(97.4, 40, 96, 43)..quadraticBezierTo(94.6, 40, 96, 36)..close(),
      Path()..moveTo(104, 33)..quadraticBezierTo(109.5, 29.8, 115, 33)..quadraticBezierTo(114.5, 36, 109.5, 36)..quadraticBezierTo(104.5, 36, 104, 33)..close(),
      Path()..moveTo(124, 33)..quadraticBezierTo(129, 29.8, 134, 33)..quadraticBezierTo(133.5, 36, 129, 36)..quadraticBezierTo(124.5, 36, 124, 33)..close(),
      Path()..moveTo(138, 33)..quadraticBezierTo(142.5, 29.8, 147, 33)..quadraticBezierTo(147, 36, 142.5, 36)..quadraticBezierTo(138, 36, 138, 33)..close(),
      Path()..moveTo(145.5, 33)..quadraticBezierTo(156, 29.2, 166.5, 33)..quadraticBezierTo(167, 36, 163, 36)..quadraticBezierTo(155, 34.2, 147, 36)..quadraticBezierTo(144.5, 35.5, 145.5, 33)..close(),
      Path()..moveTo(149, 36)..quadraticBezierTo(150, 38.8, 149, 41)..quadraticBezierTo(148, 38.8, 149, 36)..close(),
      Path()..moveTo(169.5, 33)..quadraticBezierTo(180, 29.6, 190.5, 33)..quadraticBezierTo(190.8, 35.6, 188, 35.6)..quadraticBezierTo(180, 34.2, 171, 35.6)..quadraticBezierTo(168.8, 35.2, 169.5, 33)..close(),
    ];
    for (final p in snowPaths) {
      canvas.drawPath(p, snowPaint);
    }

    // 6. Snowman at the end of CINEVIET
    canvas.save();
    canvas.translate(193, 22);
    final armPaint = Paint()
      ..color = const Color(0xFFCBD5E1)
      ..strokeWidth = 1.4
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(const Offset(8, 25), const Offset(1.5, 19.5), armPaint);
    canvas.drawLine(const Offset(1.5, 19.5), const Offset(-0.5, 17), armPaint);
    canvas.drawLine(const Offset(1.5, 19.5), const Offset(3.8, 16.8), armPaint);
    canvas.drawLine(const Offset(23, 25), const Offset(29.5, 19.5), armPaint);
    canvas.drawLine(const Offset(29.5, 19.5), const Offset(31.5, 17), armPaint);
    canvas.drawLine(const Offset(29.5, 19.5), const Offset(27.2, 16.8), armPaint);

    canvas.drawCircle(const Offset(15.5, 28.5), 10, Paint()..color = Colors.white);
    canvas.drawCircle(const Offset(15.5, 26), 1.3, Paint()..color = const Color(0xFF0F172A));
    canvas.drawCircle(const Offset(15.5, 31), 1.3, Paint()..color = const Color(0xFF0F172A));

    canvas.drawCircle(const Offset(15.5, 14.5), 7.2, Paint()..color = Colors.white);
    canvas.drawCircle(const Offset(11.6, 16), 1.4, Paint()..color = const Color(0xE6FCA5A5));
    canvas.drawCircle(const Offset(19.4, 16), 1.4, Paint()..color = const Color(0xE6FCA5A5));

    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(9, 19, 13, 3.8), const Radius.circular(1.9)),
      Paint()..color = const Color(0xFFE50914),
    );
    canvas.drawRect(const Rect.fromLTWH(11.8, 19, 2.4, 3.8), Paint()..color = const Color(0xFFFBBF24));
    canvas.drawRect(const Rect.fromLTWH(16.8, 19, 2.4, 3.8), Paint()..color = const Color(0xFFFBBF24));
    final scarfTail = Path()
      ..moveTo(17.5, 22.2)
      ..lineTo(22, 29)
      ..lineTo(18, 30)
      ..lineTo(15.5, 22.5)
      ..close();
    canvas.drawPath(scarfTail, Paint()..color = const Color(0xFFE50914));

    canvas.drawCircle(const Offset(13.2, 13.4), 1.15, Paint()..color = const Color(0xFF0F172A));
    canvas.drawCircle(const Offset(17.8, 13.4), 1.15, Paint()..color = const Color(0xFF0F172A));
    final carrot = Path()
      ..moveTo(15.5, 14.6)
      ..lineTo(22.8, 15.6)
      ..lineTo(15.5, 16.8)
      ..close();
    canvas.drawPath(carrot, Paint()..color = const Color(0xFFF97316));

    final smHat = Path()
      ..moveTo(9, 9.5)
      ..quadraticBezierTo(15.5, 1.5, 22, 9.5)
      ..close();
    canvas.drawPath(smHat, Paint()..color = const Color(0xFFE50914));
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(8.5, 8.5, 14, 2.6), const Radius.circular(1.3)),
      Paint()..color = Colors.white,
    );
    canvas.drawCircle(const Offset(22.2, 5.2), 2.0, Paint()..color = Colors.white);
    canvas.restore();

    canvas.restore();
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
