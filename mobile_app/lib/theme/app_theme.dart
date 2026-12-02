import 'package:flutter/material.dart';

class AppTheme {
  // Winter Holiday Cinema Edition Palette
  static const Color background = Color(0xFF090D16); // Midnight Canvas
  static const Color surface = Color(0xFF0E1320); // Midnight Rail
  static const Color card = Color(0xFF151B2B); // Ice Glass Low
  static const Color cardElevated = Color(0xFF1B2236); // Ice Glass Elevated
  static const Color cardModal = Color(0xFF242C44); // Ice Glass Modal
  static const Color border = Color(0x1FE0F2FE); // 1px Frosted Ice Border

  // Festive Accents
  static const Color primary = Color(0xFFE50914); // Christmas Crimson
  static const Color primaryLight = Color(0xFFB91C1C); // Deep Berry
  static const Color gold = Color(0xFFFBBF24); // Champagne Gold
  static const Color amberGlow = Color(0xFFF59E0B); // Amber Glow
  static const Color pine = Color(0xFF10B981); // Pine Emerald
  static const Color deepPine = Color(0xFF065F46); // Deep Pine
  static const Color cyan = Color(0xFF38BDF8); // Frost Cyan
  static const Color frostIce = Color(0xFFE0F2FE); // Ice Highlight

  // Typography Colors
  static const Color textPrimary = Color(0xFFF8FAFC);
  static const Color textSecondary = Color(0xFFCBD5E1);
  static const Color textMuted = Color(0xFF94A3B8);

  // Gradients
  static const LinearGradient primaryGradient = LinearGradient(
    colors: [primary, primaryLight],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static const LinearGradient festiveGradient = LinearGradient(
    colors: [primary, amberGlow, gold],
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
  );

  static const LinearGradient goldGradient = LinearGradient(
    colors: [gold, amberGlow],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static const LinearGradient cardGradient = LinearGradient(
    colors: [cardElevated, card],
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
  );

  static const LinearGradient heroFadeGradient = LinearGradient(
    colors: [
      Colors.transparent,
      Color(0x80090D16),
      Color(0xFF090D16),
    ],
    stops: [0.0, 0.6, 1.0],
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
  );

  // ThemeData
  static ThemeData darkTheme = ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: background,
    colorScheme: const ColorScheme.dark(
      primary: primary,
      secondary: gold,
      tertiary: pine,
      surface: card,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      iconTheme: IconThemeData(color: textPrimary),
      titleTextStyle: TextStyle(
        color: textPrimary,
        fontSize: 20,
        fontWeight: FontWeight.bold,
        letterSpacing: 0.5,
      ),
    ),
    bottomNavigationBarTheme: const BottomNavigationBarThemeData(
      backgroundColor: surface,
      selectedItemColor: gold,
      unselectedItemColor: textMuted,
      type: BottomNavigationBarType.fixed,
      elevation: 12,
      selectedLabelStyle: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
      unselectedLabelStyle: TextStyle(fontSize: 11, fontWeight: FontWeight.normal),
    ),
  );
}
