package live.cineviet.tv.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Stitch Winter Holiday CineViet Logo lockup:
 * Metallic silver "CINE" + Crimson glow "VIET", snow caps & icicles,
 * golden crescent moon + stardust trail, Santa sleigh + 2 reindeer, and snowman.
 */
@Composable
fun FestiveBrandLogo(
    width: Dp = 196.dp,
    modifier: Modifier = Modifier
) {
    val height = width * (72f / 238f)
    val textMeasurer = rememberTextMeasurer()
    val silverBrush = remember {
        Brush.verticalGradient(listOf(Color.White, Color(0xFFE2E8F0), Color(0xFF94A3B8)))
    }
    val crimsonBrush = remember {
        Brush.verticalGradient(listOf(Color(0xFFFF4757), Color(0xFFE50914), Color(0xFF991B1B)))
    }
    val snowBrush = remember {
        Brush.verticalGradient(listOf(Color.White, Color(0xFFE0F2FE), Color(0xFF7DD3FC)))
    }
    val wordmark: AnnotatedString = remember(silverBrush, crimsonBrush) {
        buildAnnotatedString {
            withStyle(SpanStyle(brush = silverBrush)) { append("CINE") }
            withStyle(SpanStyle(brush = crimsonBrush)) { append("VIET") }
        }
    }

    Box(modifier = modifier.width(width).height(height)) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val sx = size.width / 238f
            val sy = size.height / 72f

            scale(scaleX = sx, scaleY = sy, pivot = Offset.Zero) {
                // Crescent moon accent
                drawCircle(Color(0x73FBBF24), radius = 7.5f, center = Offset(196f, 11f))
                drawCircle(Color(0xFF090D16), radius = 6.2f, center = Offset(199f, 10f))

                // Dashed stardust trail + sparkles
                val trailPath = Path().apply {
                    moveTo(10f, 26f)
                    quadraticTo(62f, 27f, 108f, 16f)
                }
                drawPath(
                    path = trailPath,
                    brush = Brush.horizontalGradient(listOf(Color(0x0038BDF8), Color(0x99E0F2FE), Color(0xFFFBBF24))),
                    style = Stroke(width = 2f, cap = StrokeCap.Round, pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 3f)))
                )
                drawCircle(Color(0xCCBAE6FD), radius = 1.2f, center = Offset(24f, 25f))
                drawCircle(Color(0xE6FFFFFF), radius = 1.4f, center = Offset(56f, 24f))
                drawCircle(Color(0xFFFBBF24), radius = 1.6f, center = Offset(95f, 18f))

                // 4-pt sparkle stars
                val starCyan = Path().apply {
                    moveTo(38f, 22f); lineTo(39.2f, 24.5f); lineTo(41.8f, 25.5f)
                    lineTo(39.2f, 26.5f); lineTo(38f, 29f); lineTo(36.8f, 26.5f)
                    lineTo(34.2f, 25.5f); lineTo(36.8f, 24.5f); close()
                }
                drawPath(starCyan, Color(0xFFE0F2FE))

                val starGold = Path().apply {
                    moveTo(74f, 19f); lineTo(75.5f, 22f); lineTo(78.5f, 23.2f)
                    lineTo(75.5f, 24.4f); lineTo(74f, 27.4f); lineTo(72.5f, 24.4f)
                    lineTo(69.5f, 23.2f); lineTo(72.5f, 22f); close()
                }
                drawPath(starGold, Color(0xFFFBBF24))

                // Santa Sleigh + 2 Reindeer
                translate(left = 104f, top = 1f) {
                    rotate(degrees = -5f, pivot = Offset.Zero) {
                        val runner = Path().apply {
                            moveTo(3f, 19f); lineTo(29f, 19f)
                            quadraticTo(35f, 19f, 36f, 14f)
                            quadraticTo(36.5f, 11.8f, 34.2f, 12.4f)
                        }
                        drawPath(runner, Color(0xFFFBBF24), style = Stroke(width = 2.1f, cap = StrokeCap.Round))
                        drawLine(Color(0xFFFBBF24), Offset(9f, 19f), Offset(9f, 14.5f), strokeWidth = 1.5f)
                        drawLine(Color(0xFFFBBF24), Offset(23f, 19f), Offset(23f, 14.5f), strokeWidth = 1.5f)

                        drawCircle(Color(0xFFB91C1C), radius = 3.6f, center = Offset(10f, 11.5f))
                        drawCircle(Color(0xFFFBBF24), radius = 3.6f, center = Offset(10f, 11.5f), style = Stroke(0.8f))

                        val sleigh = Path().apply {
                            moveTo(4f, 10.5f)
                            quadraticTo(5f, 15.5f, 11f, 15.5f)
                            lineTo(26.5f, 15.5f)
                            quadraticTo(31f, 15.5f, 30f, 9.5f)
                            lineTo(24.5f, 9.5f)
                            quadraticTo(21.5f, 12.2f, 16f, 12.2f)
                            lineTo(9f, 12.2f)
                            quadraticTo(6f, 12.2f, 4f, 10.5f)
                            close()
                        }
                        drawPath(sleigh, Color(0xFFE50914))
                        drawPath(sleigh, Color(0xFFFBBF24), style = Stroke(1f))

                        // Santa torso + head + hat
                        val torso = Path().apply {
                            moveTo(13.5f, 12.2f)
                            quadraticTo(17f, 7.5f, 21f, 12.2f)
                            close()
                        }
                        drawPath(torso, Color(0xFFE50914))
                        drawCircle(Color.White, radius = 2.8f, center = Offset(17.2f, 6.8f))
                        val santaHat = Path().apply {
                            moveTo(14.2f, 6.2f)
                            quadraticTo(17.2f, 1.5f, 20.6f, 5.8f)
                            close()
                        }
                        drawPath(santaHat, Color(0xFFE50914))
                        drawCircle(Color.White, radius = 1.3f, center = Offset(21f, 4.8f))
                        drawLine(Color(0xFFE50914), Offset(20f, 10f), Offset(23.2f, 7.2f), strokeWidth = 1.7f, cap = StrokeCap.Round)
                        drawLine(Color(0xFFFBBF24).copy(alpha = 0.95f), Offset(29f, 11.5f), Offset(74f, 8f), strokeWidth = 1f)

                        // Two reindeer
                        fun drawDeer(dx: Float, dy: Float, rudolph: Boolean) {
                            translate(left = dx, top = dy) {
                                drawOval(Color(0xFFF8FAFC), topLeft = Offset(2.7f, 5.5f), size = Size(9.6f, 4.6f))
                                val head = Path().apply {
                                    moveTo(11f, 6.8f); lineTo(13.8f, 3.2f); lineTo(16.2f, 3.8f); lineTo(14.2f, 5.6f); close()
                                }
                                drawPath(head, Color(0xFFF8FAFC))
                                if (rudolph) {
                                    drawCircle(Color(0xFFE50914), radius = 1.5f, center = Offset(16.5f, 4.0f))
                                }
                                drawLine(Color(0xFFFBBF24), Offset(13f, 3.2f), Offset(12.2f, 0.2f), strokeWidth = 1.05f, cap = StrokeCap.Round)
                                drawLine(Color(0xFFFBBF24), Offset(14.2f, 3.2f), Offset(15.6f, 0.6f), strokeWidth = 1.05f, cap = StrokeCap.Round)
                                drawLine(Color(0xFFE0F2FE), Offset(3.5f, 9.2f), Offset(1f, 13.2f), strokeWidth = 1.4f, cap = StrokeCap.Round)
                                drawLine(Color(0xFFE0F2FE), Offset(10f, 9.2f), Offset(13f, 12.5f), strokeWidth = 1.4f, cap = StrokeCap.Round)
                            }
                        }
                        drawDeer(40f, 4f, false)
                        drawDeer(61f, 2f, true)
                    }
                }

                // "CINEVIET" typography
                val measured = textMeasurer.measure(
                    text = wordmark,
                    style = TextStyle(
                        fontSize = 35.sp,
                        fontWeight = FontWeight.Black,
                        letterSpacing = 1.4.sp
                    )
                )
                drawText(textLayoutResult = measured, topLeft = Offset(6f, 24f))

                // Snow caps & icicles across C I N E V I E T
                val snowCaps = listOf(
                    Path().apply { moveTo(7.5f, 34f); quadraticTo(17f, 28.5f, 30f, 32.5f); quadraticTo(31.5f, 35.5f, 28f, 36.5f); quadraticTo(18f, 33.8f, 10f, 37.2f); quadraticTo(6.5f, 36f, 7.5f, 34f); close() },
                    Path().apply { moveTo(34.5f, 33f); quadraticTo(39f, 29.8f, 43.5f, 33f); quadraticTo(43.5f, 36f, 39f, 36f); quadraticTo(34.5f, 36f, 34.5f, 33f); close() },
                    Path().apply { moveTo(48f, 33f); quadraticTo(53f, 29.5f, 58f, 32.5f); lineTo(64f, 32.5f); quadraticTo(68f, 29.5f, 72f, 33f); quadraticTo(72f, 36f, 67f, 36f); lineTo(51f, 36f); quadraticTo(47f, 35.5f, 48f, 33f); close() },
                    Path().apply { moveTo(76.5f, 33f); quadraticTo(88f, 29.2f, 99f, 33f); quadraticTo(99.5f, 36f, 95f, 36f); quadraticTo(86f, 34.2f, 78f, 36f); quadraticTo(75.5f, 35.5f, 76.5f, 33f); close() },
                    Path().apply { moveTo(96f, 36f); quadraticTo(97.4f, 40f, 96f, 43f); quadraticTo(94.6f, 40f, 96f, 36f); close() },
                    Path().apply { moveTo(104f, 33f); quadraticTo(109.5f, 29.8f, 115f, 33f); quadraticTo(114.5f, 36f, 109.5f, 36f); quadraticTo(104.5f, 36f, 104f, 33f); close() },
                    Path().apply { moveTo(124f, 33f); quadraticTo(129f, 29.8f, 134f, 33f); quadraticTo(133.5f, 36f, 129f, 36f); quadraticTo(124.5f, 36f, 124f, 33f); close() },
                    Path().apply { moveTo(138f, 33f); quadraticTo(142.5f, 29.8f, 147f, 33f); quadraticTo(147f, 36f, 142.5f, 36f); quadraticTo(138f, 36f, 138f, 33f); close() },
                    Path().apply { moveTo(145.5f, 33f); quadraticTo(156f, 29.2f, 166.5f, 33f); quadraticTo(167f, 36f, 163f, 36f); quadraticTo(155f, 34.2f, 147f, 36f); quadraticTo(144.5f, 35.5f, 145.5f, 33f); close() },
                    Path().apply { moveTo(149f, 36f); quadraticTo(150f, 38.8f, 149f, 41f); quadraticTo(148f, 38.8f, 149f, 36f); close() },
                    Path().apply { moveTo(169.5f, 33f); quadraticTo(180f, 29.6f, 190.5f, 33f); quadraticTo(190.8f, 35.6f, 188f, 35.6f); quadraticTo(180f, 34.2f, 171f, 35.6f); quadraticTo(168.8f, 35.2f, 169.5f, 33f); close() }
                )
                snowCaps.forEach { drawPath(it, snowBrush) }

                // Snowman at the end
                translate(left = 193f, top = 22f) {
                    drawLine(Color(0xFFCBD5E1), Offset(8f, 25f), Offset(1.5f, 19.5f), strokeWidth = 1.4f, cap = StrokeCap.Round)
                    drawLine(Color(0xFFCBD5E1), Offset(1.5f, 19.5f), Offset(-0.5f, 17f), strokeWidth = 1.4f, cap = StrokeCap.Round)
                    drawLine(Color(0xFFCBD5E1), Offset(1.5f, 19.5f), Offset(3.8f, 16.8f), strokeWidth = 1.4f, cap = StrokeCap.Round)

                    drawLine(Color(0xFFCBD5E1), Offset(23f, 25f), Offset(29.5f, 19.5f), strokeWidth = 1.4f, cap = StrokeCap.Round)
                    drawLine(Color(0xFFCBD5E1), Offset(29.5f, 19.5f), Offset(31.5f, 17f), strokeWidth = 1.4f, cap = StrokeCap.Round)
                    drawLine(Color(0xFFCBD5E1), Offset(29.5f, 19.5f), Offset(27.2f, 16.8f), strokeWidth = 1.4f, cap = StrokeCap.Round)

                    drawCircle(Color.White, radius = 10f, center = Offset(15.5f, 28.5f))
                    drawCircle(Color(0xFF0F172A), radius = 1.3f, center = Offset(15.5f, 26f))
                    drawCircle(Color(0xFF0F172A), radius = 1.3f, center = Offset(15.5f, 31f))

                    drawCircle(Color.White, radius = 7.2f, center = Offset(15.5f, 14.5f))
                    drawCircle(Color(0xE6FCA5A5), radius = 1.4f, center = Offset(11.6f, 16f))
                    drawCircle(Color(0xE6FCA5A5), radius = 1.4f, center = Offset(19.4f, 16f))

                    drawRoundRect(Color(0xFFE50914), topLeft = Offset(9f, 19f), size = Size(13f, 3.8f), cornerRadius = CornerRadius(1.9f, 1.9f))
                    drawRect(Color(0xFFFBBF24), topLeft = Offset(11.8f, 19f), size = Size(2.4f, 3.8f))
                    drawRect(Color(0xFFFBBF24), topLeft = Offset(16.8f, 19f), size = Size(2.4f, 3.8f))
                    val scarfTail = Path().apply {
                        moveTo(17.5f, 22.2f); lineTo(22f, 29f); lineTo(18f, 30f); lineTo(15.5f, 22.5f); close()
                    }
                    drawPath(scarfTail, Color(0xFFE50914))

                    drawCircle(Color(0xFF0F172A), radius = 1.15f, center = Offset(13.2f, 13.4f))
                    drawCircle(Color(0xFF0F172A), radius = 1.15f, center = Offset(17.8f, 13.4f))
                    val carrot = Path().apply {
                        moveTo(15.5f, 14.6f); lineTo(22.8f, 15.6f); lineTo(15.5f, 16.8f); close()
                    }
                    drawPath(carrot, Color(0xFFF97316))

                    val smHat = Path().apply {
                        moveTo(9f, 9.5f); quadraticTo(15.5f, 1.5f, 22f, 9.5f); close()
                    }
                    drawPath(smHat, Color(0xFFE50914))
                    drawRoundRect(Color.White, topLeft = Offset(8.5f, 8.5f), size = Size(14f, 2.6f), cornerRadius = CornerRadius(1.3f, 1.3f))
                    drawCircle(Color.White, radius = 2.0f, center = Offset(22.2f, 5.2f))
                }
            }
        }
    }
}
