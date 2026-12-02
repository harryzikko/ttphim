package live.cineviet.tv.ui.screens.main

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.outlined.Bolt
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Tv
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Icon
import androidx.tv.material3.Text
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.ui.layout.ContentScale
import coil.compose.SubcomposeAsyncImage
import kotlinx.coroutines.launch
import live.cineviet.tv.BuildConfig
import live.cineviet.tv.data.local.TvSessionManager
import live.cineviet.tv.data.models.AppUpdateData
import live.cineviet.tv.data.models.MovieItem
import live.cineviet.tv.data.models.WatchHistoryItem
import live.cineviet.tv.data.repository.MovieRepository
import live.cineviet.tv.data.updater.TvUpdateManager
import live.cineviet.tv.ui.components.TvLoadingSpinner
import live.cineviet.tv.ui.components.TvMovieCard
import live.cineviet.tv.ui.components.TvUpdateDialog
import live.cineviet.tv.ui.navigation.TvScreen
import live.cineviet.tv.ui.screens.auth.TvLoginScreen
import live.cineviet.tv.ui.screens.home.TvHomeScreen
import live.cineviet.tv.ui.screens.home.TvContinueWatchingCard
import live.cineviet.tv.ui.screens.search.TvSearchScreen
import live.cineviet.tv.ui.screens.shorts.TvShortScreen
import live.cineviet.tv.ui.theme.*

enum class TvNavTab(val title: String, val selectedIcon: ImageVector, val unselectedIcon: ImageVector) {
    HOME("Trang chủ", Icons.Filled.Home, Icons.Outlined.Home),
    SERIES("Phim bộ", Icons.Filled.Tv, Icons.Outlined.Tv),
    SINGLES("Phim lẻ", Icons.Filled.Movie, Icons.Outlined.Movie),
    SHORTS("Short Phim", Icons.Filled.Bolt, Icons.Outlined.Bolt),
    SEARCH("Tìm kiếm", Icons.Filled.Search, Icons.Outlined.Search),
    ACCOUNT("Tài khoản", Icons.Filled.Person, Icons.Outlined.Person)
}

@Composable
fun TvMainScreen(
    sessionManager: TvSessionManager,
    onNavigateToDetail: (String) -> Unit,
    onNavigateToShortDetail: (String, Boolean) -> Unit,
    onNavigateToPlayer: (String, String?, Long) -> Unit,
    modifier: Modifier = Modifier
) {
    var selectedTab by remember { mutableStateOf(TvNavTab.HOME) }
    var isDrawerFocused by remember { mutableStateOf(false) }
    var pendingUpdate by remember { mutableStateOf<AppUpdateData?>(null) }

    LaunchedEffect(Unit) {
        live.cineviet.tv.data.repository.TvAuthRepository(sessionManager).refreshSessionIfLoggedIn()
        val check = TvUpdateManager.checkUpdate()
        check.onSuccess { update ->
            if (update != null) {
                pendingUpdate = update
            }
        }
    }

    val drawerWidth by animateDpAsState(
        targetValue = if (isDrawerFocused) 220.dp else 76.dp,
        label = "drawerWidth"
    )

    Box(modifier = modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .background(TvBackground)
        ) {
        // Collapsible / Expandable TV Sidebar Drawer
        Box(
            modifier = Modifier
                .width(drawerWidth)
                .fillMaxHeight()
                .background(
                    Brush.verticalGradient(
                        listOf(TvSurface.copy(alpha = 0.98f), TvSurfaceLow.copy(alpha = 0.94f))
                    )
                )
                .border(width = 1.dp, color = TvFrostBorder)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.dp)
                    .align(Alignment.TopCenter)
                    .background(HolidayLightBarGradient)
            )
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(vertical = 24.dp, horizontal = 12.dp),
                horizontalAlignment = if (isDrawerFocused) Alignment.Start else Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                // Top Logo / Brand
                Column(
                    horizontalAlignment = if (isDrawerFocused) Alignment.Start else Alignment.CenterHorizontally,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    if (isDrawerFocused) {
                        // Expanded: Festive "CineViet" brand with Champagne Gold seasonal dot
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(start = 12.dp, bottom = 28.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .padding(end = 6.dp)
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(TvGold)
                            )
                            Text(
                                text = "Cine",
                                color = TvOnSurface,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Black
                            )
                            Text(
                                text = "Viet",
                                color = CineVietRed,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Black
                            )
                        }
                    } else {
                        // Collapsed: Red "C" Favicon Badge
                        Box(
                            modifier = Modifier
                                .padding(bottom = 28.dp)
                                .size(38.dp)
                                .background(CineVietRed, RoundedCornerShape(10.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "C",
                                color = Color.White,
                                fontSize = 22.sp,
                                fontWeight = FontWeight.Black
                            )
                        }
                    }

                    // Navigation Items
                    TvNavTab.values().forEach { tab ->
                        val isSelected = selectedTab == tab
                        val interactionSource = remember { MutableInteractionSource() }
                        val isItemFocused by interactionSource.collectIsFocusedAsState()

                        LaunchedEffect(isItemFocused) {
                            if (isItemFocused) {
                                isDrawerFocused = true
                            }
                        }

                        val bgColor by animateColorAsState(
                            targetValue = when {
                                isItemFocused -> CineVietRed
                                isSelected -> TvSurfaceHigh
                                else -> Color.Transparent
                            },
                            label = "navBg"
                        )

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(bgColor)
                                .border(
                                    width = if (isItemFocused) 1.5.dp else 0.dp,
                                    color = if (isItemFocused) TvGold else Color.Transparent,
                                    shape = RoundedCornerShape(12.dp)
                                )
                                .focusable(interactionSource = interactionSource)
                                .clickable(interactionSource = interactionSource, indication = null) {
                                    selectedTab = tab
                                }
                                .onFocusChanged { focusState ->
                                    if (focusState.isFocused) {
                                        selectedTab = tab
                                    }
                                }
                                .padding(horizontal = 12.dp)
                        ) {
                            Icon(
                                imageVector = if (isSelected || isItemFocused) tab.selectedIcon else tab.unselectedIcon,
                                contentDescription = tab.title,
                                tint = if (isItemFocused || isSelected) Color.White else TvOnSurfaceVariant,
                                modifier = Modifier.size(24.dp)
                            )

                            if (isDrawerFocused) {
                                Spacer(modifier = Modifier.width(14.dp))
                                Text(
                                    text = tab.title,
                                    color = if (isItemFocused || isSelected) Color.White else TvOnSurfaceVariant,
                                    fontSize = 14.sp,
                                    fontWeight = if (isSelected || isItemFocused) FontWeight.Bold else FontWeight.Medium,
                                    maxLines = 1
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(10.dp))
                    }
                }

                // Bottom Status / User Avatar or Status Pill
                if (isDrawerFocused) {
                    val user = sessionManager.getUser()
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(TvSurfaceHighest, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            if (!user?.displayAvatar.isNullOrBlank()) {
                                SubcomposeAsyncImage(
                                    model = user!!.displayAvatar,
                                    contentDescription = user.name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize().clip(CircleShape),
                                    loading = {
                                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                            Text(
                                                text = (user.name?.firstOrNull() ?: 'U').toString().uppercase(),
                                                color = Color.White,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    },
                                    error = {
                                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                            Text(
                                                text = (user.name?.firstOrNull() ?: 'U').toString().uppercase(),
                                                color = Color.White,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                )
                            } else {
                                Text(
                                    text = (user?.name?.firstOrNull() ?: 'K').toString().uppercase(),
                                    color = Color.White,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = user?.name ?: "Khách",
                            color = TvOnSurfaceVariant,
                            fontSize = 12.sp,
                            maxLines = 1
                        )
                    }
                }
            }
        }

        // Active Content Area
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .onFocusChanged { state ->
                    if (state.hasFocus) {
                        isDrawerFocused = false
                    }
                }
        ) {
            when (selectedTab) {
                TvNavTab.HOME -> {
                    TvHomeScreen(
                        categoryFilter = null,
                        sessionManager = sessionManager,
                        onMovieClick = onNavigateToDetail,
                        onPlayClick = { slug, ep, pos -> onNavigateToPlayer(slug, ep, pos) },
                        onNavigateToShortDetail = onNavigateToShortDetail
                    )
                }
                TvNavTab.SERIES -> {
                    TvHomeScreen(
                        categoryFilter = "series",
                        sessionManager = sessionManager,
                        onMovieClick = onNavigateToDetail,
                        onPlayClick = { slug, ep, pos -> onNavigateToPlayer(slug, ep, pos) },
                        onNavigateToShortDetail = onNavigateToShortDetail
                    )
                }
                TvNavTab.SINGLES -> {
                    TvHomeScreen(
                        categoryFilter = "singles",
                        sessionManager = sessionManager,
                        onMovieClick = onNavigateToDetail,
                        onPlayClick = { slug, ep, pos -> onNavigateToPlayer(slug, ep, pos) },
                        onNavigateToShortDetail = onNavigateToShortDetail
                    )
                }
                TvNavTab.SHORTS -> {
                    TvShortScreen(
                        onShortClick = { slug -> onNavigateToShortDetail(slug, false) }
                    )
                }
                TvNavTab.SEARCH -> {
                    TvSearchScreen(
                        onMovieClick = onNavigateToDetail,
                        onShortClick = { slug -> onNavigateToShortDetail(slug, false) }
                    )
                }
                TvNavTab.ACCOUNT -> {
                    if (sessionManager.isLoggedIn()) {
                        TvAccountInfoScreen(
                            sessionManager = sessionManager,
                            onNavigateToDetail = onNavigateToDetail,
                            onNavigateToShortDetail = onNavigateToShortDetail,
                            onNavigateToPlayer = onNavigateToPlayer,
                            onLoggedOut = { selectedTab = TvNavTab.HOME },
                            onShowUpdate = { pendingUpdate = it }
                        )
                    } else {
                        TvLoginScreen(
                            sessionManager = sessionManager,
                            onLoginSuccess = { selectedTab = TvNavTab.HOME },
                            onSkip = { selectedTab = TvNavTab.HOME }
                        )
                    }
                }
            }
        }
    }

    if (pendingUpdate != null) {
        TvUpdateDialog(
            updateData = pendingUpdate!!,
            onDismiss = { pendingUpdate = null }
        )
    }
}
}

@Composable
fun TvAccountInfoScreen(
    sessionManager: TvSessionManager,
    onNavigateToDetail: (String) -> Unit,
    onNavigateToShortDetail: ((String, Boolean) -> Unit)? = null,
    onNavigateToPlayer: ((String, String?, Long) -> Unit)? = null,
    onLoggedOut: () -> Unit,
    onShowUpdate: (AppUpdateData) -> Unit
) {
    val user = sessionManager.getUser()
    val repository = remember { MovieRepository() }
    var watchlist by remember { mutableStateOf<List<MovieItem>>(emptyList()) }
    var continueWatching by remember { mutableStateOf<List<WatchHistoryItem>>(emptyList()) }
    var history by remember { mutableStateOf<List<WatchHistoryItem>>(emptyList()) }
    var isLoadingLibrary by remember { mutableStateOf(true) }

    val logoutSource = remember { MutableInteractionSource() }
    val isLogoutFocused by logoutSource.collectIsFocusedAsState()

    LaunchedEffect(Unit) {
        val result = repository.getUserLibrary()
        result.onSuccess { lib ->
            watchlist = lib.watchlist
            continueWatching = lib.continueWatching
            history = lib.history
        }
        isLoadingLibrary = false
    }

    val handleHistoryClick: (WatchHistoryItem) -> Unit = { item ->
        val slug = item.movieSlug
        val isShort = item.isShortDrama
        val isFull = item.isFull ||
            item.serverName?.contains("full", ignoreCase = true) == true ||
            item.episodeSlug?.contains("full", ignoreCase = true) == true
        if (isShort && onNavigateToShortDetail != null) {
            val cleanSlug = slug.removePrefix("shortflix:")
            onNavigateToShortDetail(cleanSlug, isFull)
        } else if (onNavigateToPlayer != null) {
            val ep = item.episodeSlug?.takeIf { it.isNotBlank() }
            onNavigateToPlayer(slug, ep, item.currentTimeMs)
        } else {
            onNavigateToDetail(slug)
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 48.dp, vertical = 32.dp),
        verticalArrangement = Arrangement.spacedBy(32.dp)
    ) {
        // 1. User Profile Header
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(24.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Box(
                    modifier = Modifier
                        .size(80.dp)
                        .clip(CircleShape)
                        .background(CineVietRed, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    if (!user?.displayAvatar.isNullOrBlank()) {
                        SubcomposeAsyncImage(
                            model = user!!.displayAvatar,
                            contentDescription = user.name,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize().clip(CircleShape),
                            loading = {
                                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                    Text(
                                        text = (user.name?.firstOrNull() ?: 'U').toString().uppercase(),
                                        color = Color.White,
                                        fontSize = 32.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            },
                            error = {
                                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                    Text(
                                        text = (user.name?.firstOrNull() ?: 'U').toString().uppercase(),
                                        color = Color.White,
                                        fontSize = 32.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        )
                    } else {
                        Text(
                            text = (user?.name?.firstOrNull() ?: 'U').toString().uppercase(),
                            color = Color.White,
                            fontSize = 32.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = user?.name ?: "Khán giả CineViet",
                        color = Color.White,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold
                    )
                    if (!user?.email.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = user.email!!,
                            color = TvOnSurfaceVariant,
                            fontSize = 14.sp
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isLogoutFocused) CineVietRed else TvSurfaceHigh)
                        .border(2.dp, if (isLogoutFocused) Color.White else Color.Transparent, RoundedCornerShape(12.dp))
                        .focusable(interactionSource = logoutSource)
                        .clickable(interactionSource = logoutSource, indication = null) {
                            sessionManager.logout()
                            onLoggedOut()
                        }
                        .padding(horizontal = 24.dp, vertical = 12.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Đăng xuất tài khoản",
                        color = Color.White,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        // 2. App Info & In-App Update Section
        item {
            var isCheckingUpdate by remember { mutableStateOf(false) }
            var updateStatusMsg by remember { mutableStateOf<String?>(null) }
            val updateBtnSource = remember { MutableInteractionSource() }
            val isUpdateBtnFocused by updateBtnSource.collectIsFocusedAsState()
            val scope = rememberCoroutineScope()

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(TvSurface)
                    .border(1.dp, TvSurfaceHigh, RoundedCornerShape(16.dp))
                    .padding(20.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = "CineViet Android TV",
                        color = Color.White,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Phiên bản hiện tại: v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})",
                        color = TvOnSurfaceVariant,
                        fontSize = 13.sp
                    )
                    if (updateStatusMsg != null) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = updateStatusMsg!!,
                            color = CineVietRed,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (isUpdateBtnFocused) CineVietRed else TvSurfaceHigh)
                        .border(1.5.dp, if (isUpdateBtnFocused) Color.White else Color.Transparent, RoundedCornerShape(10.dp))
                        .focusable(interactionSource = updateBtnSource)
                        .clickable(interactionSource = updateBtnSource, indication = null) {
                            if (!isCheckingUpdate) {
                                isCheckingUpdate = true
                                updateStatusMsg = "Đang kiểm tra bản cập nhật..."
                                scope.launch {
                                    val check = TvUpdateManager.checkUpdate()
                                    isCheckingUpdate = false
                                    check.onSuccess { update ->
                                        if (update != null) {
                                            updateStatusMsg = null
                                            onShowUpdate(update)
                                        } else {
                                            updateStatusMsg = "Ứng dụng đang ở phiên bản mới nhất (v${BuildConfig.VERSION_NAME})"
                                        }
                                    }.onFailure { err ->
                                        updateStatusMsg = "Lỗi kiểm tra cập nhật: ${err.message}"
                                    }
                                }
                            }
                        }
                        .padding(horizontal = 20.dp, vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (isCheckingUpdate) "Đang kiểm tra..." else "Kiểm tra bản cập nhật",
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        // 3. Continue Watching Section
        if (continueWatching.isNotEmpty()) {
            item {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "Tiếp Tục Xem (${continueWatching.size} phim/tập)",
                        color = Color.White,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Spacer(modifier = Modifier.height(16.dp))

                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        contentPadding = PaddingValues(vertical = 8.dp)
                    ) {
                        items(continueWatching) { item ->
                            TvContinueWatchingCard(
                                item = item,
                                onClick = { handleHistoryClick(item) }
                            )
                        }
                    }
                }
            }
        }

        // 4. Favorites Section (Watchlist)
        item {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = "Danh Sách Yêu Thích (${watchlist.size} phim)",
                    color = Color.White,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )

                Spacer(modifier = Modifier.height(16.dp))

                if (isLoadingLibrary) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(140.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        TvLoadingSpinner()
                    }
                } else if (watchlist.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 24.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Chưa có phim nào trong danh sách yêu thích.\nHãy nhấn biểu tượng trái tim ở trang chi tiết phim để lưu vào đây!",
                            color = TvOnSurfaceVariant,
                            fontSize = 14.sp,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                            lineHeight = 22.sp
                        )
                    }
                } else {
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        contentPadding = PaddingValues(vertical = 8.dp)
                    ) {
                        items(watchlist) { movie ->
                            TvMovieCard(
                                movie = movie,
                                onClick = { onNavigateToDetail(movie.effectiveSlug) }
                            )
                        }
                    }
                }
            }
        }

        // 5. Watch History Section
        if (history.isNotEmpty()) {
            item {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "Lịch Sử Xem Phim (${history.size} phim/tập)",
                        color = Color.White,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Spacer(modifier = Modifier.height(16.dp))

                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        contentPadding = PaddingValues(vertical = 8.dp)
                    ) {
                        items(history) { item ->
                            TvContinueWatchingCard(
                                item = item,
                                onClick = { handleHistoryClick(item) }
                            )
                        }
                    }
                }
            }
        }
    }
}
