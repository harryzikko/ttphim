package live.cineviet.tv.ui.theme

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

// CineViet Winter Holiday Cinema Edition Palette (Unified across Web, Mobile & TV)
val CineVietRed = Color(0xFFE50914)      // Christmas Crimson
val CineVietRedLight = Color(0xFFB91C1C) // Deep Berry
val CineVietRedDark = Color(0xFF990008)

// Deep Midnight & Frosted Ice Surfaces
val TvBackground = Color(0xFF090D16)       // Midnight Canvas
val TvSurface = Color(0xFF0E1320)          // Midnight Rail
val TvSurfaceLow = Color(0xFF151B2B)       // Ice Glass Low
val TvSurfaceContainer = Color(0xFF1B2236) // Ice Glass Elevated
val TvSurfaceHigh = Color(0xFF242C44)      // Ice Glass Modal
val TvSurfaceHighest = Color(0xFF2A3450)
val TvFrostBorder = Color(0x1FE0F2FE)      // 1px Frost Border

// Text Colors
val TvOnSurface = Color(0xFFF8FAFC)
val TvOnSurfaceVariant = Color(0xFFCBD5E1)
val TvOnSurfaceMuted = Color(0xFF94A3B8)

// Festive Accents
val TvGold = Color(0xFFFBBF24)             // Champagne Gold
val CineVietGold = TvGold
val GoldRating = TvGold
val TvAmberGlow = Color(0xFFF59E0B)
val EmeraldGreen = Color(0xFF10B981)       // Pine Emerald
val TvFrostCyan = Color(0xFF38BDF8)        // Frost Cyan
val TvSurfaceContainerHighest = TvSurfaceHighest
val TvFocusBorder = TvGold                 // High-contrast Champagne Gold D-Pad Ring
val TvFocusGlow = Color(0x66E50914)

// Brand & Holiday Gradients
val PrimaryRedGradient = Brush.horizontalGradient(listOf(CineVietRed, CineVietRedLight))
val CardSurfaceGradient = Brush.verticalGradient(listOf(TvSurfaceContainer, TvSurfaceLow))
val ScrimDarkGradient = Brush.verticalGradient(listOf(Color.Transparent, Color(0x99090D16), Color(0xFF090D16)))
val HolidayLightBarGradient = Brush.horizontalGradient(listOf(EmeraldGreen, TvGold, CineVietRed, TvFrostCyan))
