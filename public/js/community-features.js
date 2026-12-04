(function () {
  'use strict';

  var SKIP_PREFIXES = ['/admin', '/operations', '/ads-gate', '/tv'];
  var CSS_URL = '/css/community-features.css?v=1.0.0';
  var CHAT_POLL_MS = 8000;
  var HEARTBEAT_MS = 45000;
  var viewerKeyStorageKey = 'cv_community_viewer_id';

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function safeUrl(value) {
    try {
      var u = new URL(value, window.location.origin);
      return /^https?:$/.test(u.protocol) || u.pathname.startsWith('/') ? u.href : '/favicon.svg';
    } catch (_) {
      return '/favicon.svg';
    }
  }

  function getStoredUser() {
    try {
      var raw = localStorage.getItem('kk_user');
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function getViewerId() {
    try {
      var existing = sessionStorage.getItem(viewerKeyStorageKey);
      if (existing) return existing;
      var generated = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem(viewerKeyStorageKey, generated);
      return generated;
    } catch (_) {
      return 'v_anon';
    }
  }

  function ensureStylesheet() {
    if (document.querySelector('link[href*="/css/community-features.css"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS_URL;
    document.head.appendChild(link);
  }

  function getNowWatchingPayload() {
    var path = window.location.pathname || '';
    if (!path.startsWith('/xem-phim/')) return null;
    var parts = path.split('/').filter(Boolean);
    var slug = parts[1] || '';
    var titleEl = document.getElementById('watch-movie-title') || document.getElementById('m-info-title') || document.querySelector('h1');
    var name = titleEl ? titleEl.textContent.trim() : slug.replace(/-/g, ' ');
    if (!slug) return null;
    return { slug: slug, name: name.slice(0, 80) };
  }

  function isMobileShell() {
    var path = window.location.pathname || '';
    return path.startsWith('/mobile') || window.innerWidth < 768;
  }

  // --------------------------------------------------------------------------
  // 1. Curated Topics ("Bạn đang quan tâm gì?") + Community Hub on Homepage
  // --------------------------------------------------------------------------
  var CURATED_TOPICS = [
    {
      badge: '❄ Mùa Lễ Hội',
      title: 'Phim Giáng Sinh & Gia Đình',
      cta: 'Ấm áp đêm đông →',
      href: '/kham-pha?keyword=Gi%C3%A1ng%20Sinh',
      gradient: 'linear-gradient(135deg, #065F46 0%, #0F172A 100%)'
    },
    {
      badge: '🇰🇷 K-Drama',
      title: 'Tình Cảm Chữa Lành',
      cta: 'Khám phá ngay →',
      href: '/kham-pha?country=han-quoc&category=tinh-cam',
      gradient: 'linear-gradient(135deg, #9D174D 0%, #1E1B4B 100%)'
    },
    {
      badge: '🇨🇳 Cổ Trang',
      title: 'Kiếm Hiệp & Tiên Hiệp',
      cta: 'Cày trọn bộ →',
      href: '/kham-pha?country=trung-quoc&category=co-trang',
      gradient: 'linear-gradient(135deg, #B45309 0%, #1F1209 100%)'
    },
    {
      badge: '🔥 Anime Hot',
      title: 'Hoạt Hình & Shonen',
      cta: 'Xem Vietsub 4K →',
      href: '/kham-pha?type=hoat-hinh',
      gradient: 'linear-gradient(135deg, #0369A1 0%, #090D16 100%)'
    },
    {
      badge: '🎬 Chiếu Rạp',
      title: 'Hành Động Bom Tấn',
      cta: 'Bùng nổ âm thanh →',
      href: '/kham-pha?category=hanh-dong',
      gradient: 'linear-gradient(135deg, #991B1B 0%, #090D16 100%)'
    },
    {
      badge: '🫂 Xem Chung',
      title: 'Sảnh Phòng Xem Online',
      cta: 'Vào phòng ngay →',
      href: '/xem-chung',
      gradient: 'linear-gradient(135deg, #1D4ED8 0%, #0F172A 100%)'
    }
  ];

  function renderCuratedTopics(anchorEl, mobilePrefix) {
    if (!anchorEl || document.getElementById('cv-topics-section')) return;
    var sec = document.createElement('section');
    sec.id = 'cv-topics-section';
    sec.className = mobilePrefix ? 'cv-topics-section mb-6' : 'cv-topics-section';

    var cardsHtml = CURATED_TOPICS.map(function (item) {
      var targetHref = mobilePrefix && item.href.startsWith('/kham-pha') ? '/mobile' + item.href : item.href;
      return (
        '<a class="cv-topic-card" href="' + esc(targetHref) + '" style="background:' + item.gradient + '">' +
          '<div>' +
            '<span class="cv-topic-badge">' + esc(item.badge) + '</span>' +
            '<div class="cv-topic-name">' + esc(item.title) + '</div>' +
          '</div>' +
          '<span class="cv-topic-cta">' + esc(item.cta) + '</span>' +
        '</a>'
      );
    }).join('');

    sec.innerHTML =
      '<div class="cv-topics-header">' +
        '<h2 class="cv-topics-title"><span>✨</span><span>Bạn đang quan tâm gì?</span></h2>' +
        '<a href="' + (mobilePrefix ? '/mobile/kham-pha' : '/kham-pha') + '" style="font-size:12px;color:#38BDF8;font-weight:700;text-decoration:none;">Khám phá tất cả →</a>' +
      '</div>' +
      '<div class="cv-topics-grid">' + cardsHtml + '</div>';

    anchorEl.parentNode.insertBefore(sec, anchorEl);
  }

  function renderCommunityHubContainer(anchorEl, mobilePrefix) {
    if (!anchorEl || document.getElementById('cv-community-hub')) return;
    var hub = document.createElement('section');
    hub.id = 'cv-community-hub';
    hub.className = mobilePrefix ? 'cv-community-hub mb-6' : 'cv-community-hub';
    hub.innerHTML =
      '<div class="cv-hub-head">' +
        '<h2><span>💬</span><span>Cộng Đồng & Top Bình Luận</span></h2>' +
        '<div class="cv-hub-actions">' +
          '<span class="cv-hub-stat" id="cv-hub-online-stat">🟢 Đang tải trạng thái...</span>' +
          '<a class="cv-hub-lobby-cta" href="/xem-chung"><span>🎥</span><span>Mở Sảnh Xem Chung</span></a>' +
        '</div>' +
      '</div>' +
      '<div id="cv-hub-comments-rail" class="cv-hub-comments-rail">' +
        '<div style="grid-column:1/-1;color:#94A3B8;font-size:13px;">Đang tải bình luận nổi bật...</div>' +
      '</div>' +
      '<div class="cv-hub-columns" id="cv-hub-columns"></div>';

    anchorEl.parentNode.insertBefore(hub, anchorEl);
    hydrateCommunityHub(mobilePrefix);
  }

  async function hydrateCommunityHub(mobilePrefix) {
    try {
      var res = await fetch('/api/community/highlights');
      var json = await res.json();
      if (!json?.status || !json.data) return;
      var d = json.data;
      var detailPrefix = mobilePrefix ? '/mobile/chi-tiet.html?slug=' : '/phim/';
      var khamPhaPrefix = mobilePrefix ? '/mobile/kham-pha' : '/kham-pha';

      var statEl = document.getElementById('cv-hub-online-stat');
      if (statEl) {
        statEl.textContent = '🟢 ' + (d.onlineCount || 1) + ' đang xem • ' + (d.activeRoomsCount || 0) + ' phòng Xem Chung';
      }

      var commentsRail = document.getElementById('cv-hub-comments-rail');
      if (commentsRail) {
        var topComments = Array.isArray(d.topComments) ? d.topComments : [];
        if (!topComments.length) {
          commentsRail.innerHTML =
            '<div style="grid-column:1/-1;color:#94A3B8;font-size:13px;">Chưa có bình luận mới. Hãy để lại cảm nhận đầu tiên trên trang phim bạn yêu thích!</div>';
        } else {
          commentsRail.innerHTML = topComments.slice(0, 4).map(function (c) {
            var link = mobilePrefix ? '/mobile/chi-tiet.html?slug=' + encodeURIComponent(c.movie_slug) : '/phim/' + encodeURIComponent(c.movie_slug);
            return (
              '<a class="cv-hub-comment-card" href="' + esc(link) + '">' +
                '<div>' +
                  '<div class="cv-hub-comment-user">' +
                    '<img src="' + esc(safeUrl(c.user_avatar || '/images/avatar-default.svg')) + '" alt="">' +
                    '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(c.user_name) + '</span>' +
                  '</div>' +
                  '<p class="cv-hub-comment-text" style="margin-top:8px;">“' + esc(c.content) + '”</p>' +
                '</div>' +
                '<div class="cv-hub-comment-footer">' +
                  '<span class="cv-hub-comment-movie">🎬 ' + esc(c.movie_name) + '</span>' +
                  '<span>❤️ ' + Number(c.likes || 0) + '</span>' +
                '</div>' +
              '</a>'
            );
          }).join('');
        }
      }

      var cols = document.getElementById('cv-hub-columns');
      if (cols) {
        var favSource = (Array.isArray(d.mostFavorited) && d.mostFavorited.length) ? d.mostFavorited : (d.topTrending || []);
        var trendingSource = d.topTrending || [];
        var genresSource = d.hotGenres || [];

        var renderMovieRows = function (items, suffixFormatter) {
          if (!items.length) return '<div style="font-size:12px;color:#94A3B8;">Chưa có dữ liệu.</div>';
          return items.slice(0, 5).map(function (m, idx) {
            var href = mobilePrefix ? '/mobile/chi-tiet.html?slug=' + encodeURIComponent(m.slug) : detailPrefix + encodeURIComponent(m.slug);
            var poster = m.poster_url || '/favicon.svg';
            return (
              '<a class="cv-hub-row" href="' + esc(href) + '">' +
                '<span class="cv-hub-rank">' + (idx + 1) + '</span>' +
                '<img class="cv-hub-thumb" src="' + esc(safeUrl(poster)) + '" alt="" loading="lazy">' +
                '<div class="cv-hub-row-info">' +
                  '<div class="cv-hub-row-title">' + esc(m.name) + '</div>' +
                  '<div class="cv-hub-row-sub">' + esc(suffixFormatter(m)) + '</div>' +
                '</div>' +
              '</a>'
            );
          }).join('');
        };

        cols.innerHTML =
          '<div class="cv-hub-panel">' +
            '<h3><span>⚡</span><span>Đang Thịnh Hành</span></h3>' +
            '<div class="cv-hub-list">' +
              renderMovieRows(trendingSource, function (m) {
                return [m.episode_current, m.year].filter(Boolean).join(' • ') || 'Full HD';
              }) +
            '</div>' +
          '</div>' +
          '<div class="cv-hub-panel">' +
            '<h3><span>❤️</span><span>Yêu Thích Cộng Đồng</span></h3>' +
            '<div class="cv-hub-list">' +
              renderMovieRows(favSource, function (m) {
                return m.count ? (m.count + ' lượt lưu vào tủ') : (m.episode_current || 'Đề xuất');
              }) +
            '</div>' +
          '</div>' +
          '<div class="cv-hub-panel">' +
            '<h3><span>🏷️</span><span>Thể Loại Hot</span></h3>' +
            '<div class="cv-hub-genre-tags">' +
              genresSource.map(function (g) {
                return (
                  '<a class="cv-hub-genre-tag" href="' + esc(khamPhaPrefix + '?category=' + encodeURIComponent(g.slug)) + '">' +
                    '<span>' + esc(g.name) + '</span>' +
                  '</a>'
                );
              }).join('') +
            '</div>' +
          '</div>';
      }
    } catch (_) {}
  }

  function mountHomeCommunityWidgets() {
    var path = window.location.pathname || '/';
    var isDesktopHome = path === '/' || path === '/index.html';
    var isMobileHome = path === '/mobile' || path === '/mobile/' || path === '/mobile/index.html';
    if (!isDesktopHome && !isMobileHome) return;

    if (isDesktopHome) {
      var continueSec = document.getElementById('section-continue-watching') || document.getElementById('section-chieu-rap');
      if (continueSec) renderCuratedTopics(continueSec, false);
      var promoSec = document.getElementById('home-cinema-promo');
      if (promoSec) renderCommunityHubContainer(promoSec, false);
    } else if (isMobileHome) {
      var mContinue = document.getElementById('m-section-continue');
      if (mContinue) renderCuratedTopics(mContinue, true);
      var mMainSections = document.querySelectorAll('main > section');
      var mPromo = mMainSections.length ? mMainSections[mMainSections.length - 1] : null;
      if (mPromo) renderCommunityHubContainer(mPromo, true);
    }
  }

  // --------------------------------------------------------------------------
  // 2. Floating Global Community Chat
  // --------------------------------------------------------------------------
  function mountFloatingChat() {
    var path = window.location.pathname || '/';
    if (SKIP_PREFIXES.some(function (prefix) { return path.indexOf(prefix) === 0; })) return;
    if (document.getElementById('cv-community-chat-root')) return;

    var root = document.createElement('div');
    root.id = 'cv-community-chat-root';
    root.innerHTML =
      '<div class="cv-chat-drawer" id="cv-chat-drawer" aria-hidden="true">' +
        '<div class="cv-chat-header">' +
          '<div class="cv-chat-header-info">' +
            '<h3><span>❄️</span><span>Phòng Chat CineViet</span></h3>' +
            '<div class="cv-chat-header-meta">' +
              '<span id="cv-chat-online-label">🟢 1 đang online</span>' +
              '<span id="cv-chat-rooms-label">• 0 phòng Xem Chung</span>' +
            '</div>' +
          '</div>' +
          '<div class="cv-chat-header-actions">' +
            '<a class="cv-chat-lobby-btn" href="/xem-chung">🎥 Xem Chung</a>' +
            '<button class="cv-chat-close-btn" id="cv-chat-close" type="button" aria-label="Đóng chat cộng đồng">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="cv-chat-messages" id="cv-chat-messages">' +
          '<div class="cv-chat-empty">Chào mừng bạn đến phòng chat CineViet! Hãy chia sẻ bộ phim bạn đang xem.</div>' +
        '</div>' +
        '<div class="cv-chat-compose" id="cv-chat-compose"></div>' +
      '</div>' +
      '<button class="cv-chat-fab" id="cv-chat-fab" type="button" aria-label="Mở chat cộng đồng CineViet">' +
        '<span class="cv-chat-fab-dot" aria-hidden="true"></span>' +
        '<span class="cv-chat-fab-text">' +
          '<span class="cv-chat-fab-title">Cộng đồng CineViet</span>' +
          '<span class="cv-chat-fab-sub" id="cv-fab-status">Đang kết nối...</span>' +
        '</span>' +
      '</button>';

    document.body.appendChild(root);

    var fab = document.getElementById('cv-chat-fab');
    var drawer = document.getElementById('cv-chat-drawer');
    var closeBtn = document.getElementById('cv-chat-close');
    var msgBox = document.getElementById('cv-chat-messages');
    var composeBox = document.getElementById('cv-chat-compose');
    var fabStatus = document.getElementById('cv-fab-status');
    var onlineLabel = document.getElementById('cv-chat-online-label');
    var roomsLabel = document.getElementById('cv-chat-rooms-label');
    var isOpen = false;
    var lastMessageCount = -1;

    function renderComposer() {
      var user = getStoredUser();
      if (!user) {
        var loginUrl = '/auth?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
        composeBox.innerHTML =
          '<div class="cv-chat-guest-bar">' +
            '<span>Đăng nhập để trò chuyện cùng mọi người</span>' +
            '<a href="' + esc(loginUrl) + '">Đăng nhập</a>' +
          '</div>';
        return;
      }
      composeBox.innerHTML =
        '<form class="cv-chat-form" id="cv-chat-form">' +
          '<input class="cv-chat-input" id="cv-chat-input" type="text" maxlength="280" placeholder="Nhắn gì đó cùng cộng đồng..." autocomplete="off">' +
          '<button class="cv-chat-send" id="cv-chat-send" type="submit">Gửi</button>' +
        '</form>';
      var form = document.getElementById('cv-chat-form');
      var input = document.getElementById('cv-chat-input');
      var sendBtn = document.getElementById('cv-chat-send');
      form?.addEventListener('submit', async function (e) {
        e.preventDefault();
        var text = (input?.value || '').trim();
        if (!text || sendBtn.disabled) return;
        sendBtn.disabled = true;
        try {
          var res = await fetch('/api/community/chat', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: text,
              nowWatching: getNowWatchingPayload()
            })
          });
          var data = await res.json();
          if (res.ok && data.status) {
            input.value = '';
            await fetchChat();
          } else {
            window.showToast?.(data.message || 'Không thể gửi tin nhắn', 'error');
            if (res.status === 401) renderComposer();
          }
        } catch (_) {
          window.showToast?.('Lỗi kết nối chat cộng đồng', 'error');
        } finally {
          sendBtn.disabled = false;
        }
      });
    }

    function renderMessages(messages) {
      if (!Array.isArray(messages) || !messages.length) {
        msgBox.innerHTML = '<div class="cv-chat-empty">Chưa có tin nhắn nào. Mở đầu câu chuyện cùng cộng đồng CineViet nhé!</div>';
        return;
      }
      var shouldStick = msgBox.scrollTop + msgBox.clientHeight >= msgBox.scrollHeight - 40 || lastMessageCount !== messages.length;
      lastMessageCount = messages.length;
      msgBox.innerHTML = messages.map(function (m) {
        var watchBadge = m.nowWatching && m.nowWatching.slug
          ? '<a class="cv-chat-watching" href="/phim/' + esc(encodeURIComponent(m.nowWatching.slug)) + '">▶ Đang xem: ' + esc(m.nowWatching.name) + '</a>'
          : '';
        return (
          '<div class="cv-chat-item">' +
            '<img class="cv-chat-avatar" src="' + esc(safeUrl(m.userAvatar || '/images/avatar-default.svg')) + '" alt="">' +
            '<div class="cv-chat-body">' +
              '<div class="cv-chat-meta">' +
                '<span class="cv-chat-author">' + esc(m.userName) + (m.isVip ? '<span class="cv-chat-vip">VIP</span>' : '') + '</span>' +
                '<span class="cv-chat-time">' + esc(m.time || '') + '</span>' +
              '</div>' +
              '<p class="cv-chat-text">' + esc(m.text) + '</p>' +
              watchBadge +
            '</div>' +
          '</div>'
        );
      }).join('');
      if (shouldStick) msgBox.scrollTop = msgBox.scrollHeight;
    }

    function updateCounters(onlineCount, activeRoomsCount) {
      var o = Math.max(1, Number(onlineCount || 1));
      var r = Math.max(0, Number(activeRoomsCount || 0));
      if (fabStatus) fabStatus.textContent = o + ' online • ' + r + ' phòng xem chung';
      if (onlineLabel) onlineLabel.textContent = '🟢 ' + o + ' đang online';
      if (roomsLabel) roomsLabel.textContent = '• ' + r + ' phòng Xem Chung';
    }

    async function fetchChat() {
      try {
        var res = await fetch('/api/community/chat', { credentials: 'include' });
        var data = await res.json();
        if (!data?.status) return;
        updateCounters(data.onlineCount, data.activeRoomsCount);
        if (isOpen) renderMessages(data.messages || []);
      } catch (_) {}
    }

    async function sendHeartbeat() {
      try {
        var watching = getNowWatchingPayload();
        var res = await fetch('/api/community/heartbeat', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Viewer-Id': getViewerId()
          },
          body: JSON.stringify(watching ? { movieSlug: watching.slug, movieName: watching.name } : {})
        });
        var data = await res.json();
        if (data?.status) updateCounters(data.onlineCount, data.activeRoomsCount);
      } catch (_) {}
    }

    fab?.addEventListener('click', function () {
      isOpen = !isOpen;
      drawer.classList.toggle('is-open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
      if (isOpen) {
        renderComposer();
        fetchChat();
      }
    });

    closeBtn?.addEventListener('click', function () {
      isOpen = false;
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
    });

    sendHeartbeat();
    setInterval(sendHeartbeat, HEARTBEAT_MS);
    setInterval(function () {
      if (isOpen) fetchChat();
    }, CHAT_POLL_MS);
  }

  // --------------------------------------------------------------------------
  // 3. Moment Screenshot Capture on Watch Page
  // --------------------------------------------------------------------------
  function captureWatchMoment() {
    var video = document.getElementById('TTPhim-player') || document.getElementById('m-player-video') || document.querySelector('#player-viewport video');
    var iframe = document.getElementById('embed-player') || document.getElementById('m-embed-player') || document.querySelector('#player-viewport iframe:not(.hidden)');
    if ((!video || video.classList.contains('hidden')) && iframe && !iframe.classList.contains('hidden')) {
      window.showToast?.('Nguồn phát nhúng ngoài không hỗ trợ chụp khung hình. Hãy chuyển sang nguồn trực tiếp để chụp!', 'warning');
      return;
    }
    if (!video || !video.videoWidth || !video.videoHeight) {
      window.showToast?.('Video chưa sẵn sàng để chụp khoảnh khắc.', 'warning');
      return;
    }
    try {
      var canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Subtle CineViet watermark
      var fontSize = Math.max(18, Math.round(canvas.width * 0.022));
      ctx.font = '800 ' + fontSize + 'px Montserrat, Arial, sans-serif';
      var pad = Math.max(16, Math.round(canvas.width * 0.02));
      var label = 'CINEVIET.LIVE';
      ctx.fillStyle = 'rgba(9, 13, 22, 0.55)';
      var textWidth = ctx.measureText(label).width;
      ctx.fillRect(canvas.width - textWidth - pad - 18, canvas.height - fontSize - pad - 10, textWidth + 24, fontSize + 16);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.fillText(label, canvas.width - textWidth - pad - 6, canvas.height - pad - 6);

      var dataUrl = canvas.toDataURL('image/png');
      var link = document.createElement('a');
      var sec = Math.floor(video.currentTime || 0);
      var slugMatch = (window.location.pathname || '').split('/')[2] || 'phim';
      link.download = 'cineviet-' + slugMatch.replace(/[^a-z0-9_-]/gi, '') + '-' + sec + 's.png';
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.showToast?.('📸 Đã lưu ảnh khoảnh khắc!', 'success');
    } catch (_) {
      window.showToast?.('Trình duyệt chặn xuất ảnh do CORS từ nguồn video hiện tại.', 'warning');
    }
  }

  function wireWatchScreenshotButton() {
    var desktopBtn = document.getElementById('btn-screenshot-ep');
    if (desktopBtn && !desktopBtn.dataset.cvWired) {
      desktopBtn.dataset.cvWired = '1';
      desktopBtn.addEventListener('click', captureWatchMoment);
    }
    var mobileBtn = document.getElementById('m-btn-screenshot-ep');
    if (mobileBtn && !mobileBtn.dataset.cvWired) {
      mobileBtn.dataset.cvWired = '1';
      mobileBtn.addEventListener('click', captureWatchMoment);
    }
  }

  // --------------------------------------------------------------------------
  // 4. Quick Comment Chips (Watch Desktop, Watch Mobile, Detail)
  // --------------------------------------------------------------------------
  var QUICK_COMMENTS = [
    '🔥 Siêu phẩm 10/10!',
    '🍿 Cuốn từ tập đầu',
    '😭 Cảm động rơi nước mắt',
    '🎄 Hợp không khí Giáng Sinh',
    '🎬 Kịch bản quá đỉnh!'
  ];

  function mountQuickCommentChips() {
    var targets = ['watch-comment-input', 'detail-comment-textarea', 'm-comment-input'];
    targets.forEach(function (id) {
      var textarea = document.getElementById(id);
      if (!textarea || textarea.dataset.cvChipsMounted) return;
      textarea.dataset.cvChipsMounted = '1';

      var bar = document.createElement('div');
      bar.className = 'cv-quick-chips';
      QUICK_COMMENTS.forEach(function (phrase) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cv-quick-chip';
        btn.textContent = phrase;
        btn.addEventListener('click', function () {
          var current = textarea.value.trim();
          textarea.value = current ? (current + ' ' + phrase) : phrase;
          textarea.focus();
          textarea.dispatchEvent(new Event('input', { bubbles: true }));
        });
        bar.appendChild(btn);
      });
      textarea.parentNode.insertBefore(bar, textarea);
    });
  }

  function initCommunityFeatures() {
    ensureStylesheet();
    mountHomeCommunityWidgets();
    mountFloatingChat();
    wireWatchScreenshotButton();
    mountQuickCommentChips();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCommunityFeatures);
  } else {
    initCommunityFeatures();
  }

  window.CineVietCommunity = {
    captureWatchMoment: captureWatchMoment,
    mountQuickCommentChips: mountQuickCommentChips
  };
})();
