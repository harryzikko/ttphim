(function () {
  'use strict';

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

  function getUser() {
    try {
      var raw = localStorage.getItem('kk_user');
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function toast(msg) {
    if (window.showToast) {
      window.showToast(msg);
      return;
    }
    alert(msg);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var grid = document.getElementById('lobby-rooms-grid');
    var stats = document.getElementById('lobby-live-stats');
    var authLink = document.getElementById('lobby-auth-link');
    var modal = document.getElementById('lobby-create-modal');
    var btnOpenModal = document.getElementById('btn-open-create-room');
    var btnCloseModal = document.getElementById('lobby-modal-close');
    var btnRefresh = document.getElementById('lobby-refresh-btn');
    var quickJoinForm = document.getElementById('lobby-quick-join-form');
    var quickCodeInput = document.getElementById('lobby-join-code');
    var quickPassInput = document.getElementById('lobby-join-passcode');
    var searchInput = document.getElementById('lobby-movie-search');
    var searchBtn = document.getElementById('lobby-movie-search-btn');
    var searchResults = document.getElementById('lobby-search-results');
    var selectedSlug = document.getElementById('lobby-selected-slug');
    var selectedName = document.getElementById('lobby-selected-name');
    var selectedPoster = document.getElementById('lobby-selected-poster');
    var selectedPreview = document.getElementById('lobby-selected-preview');
    var roomNameInput = document.getElementById('lobby-room-name');
    var controlSelect = document.getElementById('lobby-control-mode');
    var passcodeInput = document.getElementById('lobby-room-passcode');
    var submitCreateBtn = document.getElementById('lobby-submit-create');

    var u = getUser();
    if (u && authLink) {
      authLink.textContent = u.name || 'Tài khoản';
      authLink.href = '/tai-khoan';
    }

    async function loadRooms() {
      try {
        var res = await fetch('/api/party/rooms', { credentials: 'include' });
        var json = await res.json();
        var rooms = Array.isArray(json?.data) ? json.data : [];
        var viewersTotal = rooms.reduce(function (acc, r) { return acc + (Number(r.memberCount) || 0); }, 0);
        if (stats) {
          stats.innerHTML = '<span class="cv-chat-meta-dot"></span><span>' + rooms.length + ' phòng đang mở · ' + viewersTotal + ' người xem chung</span>';
        }
        renderRooms(rooms);
      } catch (_) {
        if (grid) {
          grid.innerHTML = '<div class="cv-lobby-empty">Không thể tải danh sách phòng lúc này. Vui lòng thử làm mới trang.</div>';
        }
      }
    }

    function renderRooms(rooms) {
      if (!grid) return;
      if (!rooms.length) {
        grid.innerHTML =
          '<div class="cv-lobby-empty">' +
            '<span class="material-symbols-outlined text-secondary-fixed" style="font-size:40px;margin-bottom:8px;">live_tv</span>' +
            '<h2 style="margin:0 0 8px;font-size:18px;font-weight:800;color:#FFFFFF;">Hiện chưa có phòng công khai nào đang mở</h2>' +
            '<p style="margin:0 0 16px;font-size:13px;color:#94A3B8;">Hãy là người đầu tiên mở rạp đêm nay và mời bạn bè vào xem chung!</p>' +
            '<button type="button" class="px-5 py-2.5 rounded-full bg-primary-container text-on-primary-container font-bold text-sm hover:brightness-110 transition-all cursor-pointer inline-flex items-center gap-1.5" id="lobby-empty-create"><span class="material-symbols-outlined" style="font-size:18px;">add_circle</span><span>Tạo Phòng Xem Ngay</span></button>' +
          '</div>';
        document.getElementById('lobby-empty-create')?.addEventListener('click', openCreateModal);
        return;
      }

      grid.innerHTML = rooms.map(function (r) {
        var epPath = encodeURIComponent(r.episodeSlug || '1');
        var href = '/xem-phim/' + encodeURIComponent(r.movieSlug) + '/' + epPath + '?party=' + encodeURIComponent(r.code);
        var poster = safeUrl(r.moviePoster || '/favicon.svg');
        return (
          '<article class="cv-room-card">' +
            '<div class="cv-room-top">' +
              '<img class="cv-room-poster" src="' + esc(poster) + '" alt="">' +
              '<div class="cv-room-meta">' +
                '<div class="cv-room-badges">' +
                  '<span class="cv-room-live">● LIVE · ' + Number(r.memberCount || 1) + ' người</span>' +
                  '<span class="cv-room-code">' + esc(r.code) + '</span>' +
                  (r.isPrivate ? '<span class="cv-room-code" title="Phòng có mật khẩu">🔒 Riêng tư</span>' : '') +
                '</div>' +
                '<h3 class="cv-room-title">' + esc(r.name) + '</h3>' +
                '<p class="cv-room-sub">Phim: ' + esc(r.movieName) + ' · Tập ' + esc(r.episodeName || '1') + '</p>' +
                '<p class="cv-room-sub" style="margin-top:4px;">Chủ phòng: <strong style="color:#E2E8F0;">' + esc(r.hostName) + '</strong></p>' +
              '</div>' +
            '</div>' +
            '<div class="cv-room-footer">' +
              '<span>' + (r.controlMode === 'free_for_all' ? 'Tự do tua/chọn tập' : 'Chủ phòng điều khiển') + '</span>' +
              '<a class="px-3.5 py-1.5 rounded-full bg-primary-container text-on-primary-container font-bold text-xs hover:brightness-110 transition-all" href="' + esc(href) + '">Vào phòng →</a>' +
            '</div>' +
          '</article>'
        );
      }).join('');
    }

    function openCreateModal() {
      var user = getUser();
      if (!user) {
        toast('Vui lòng đăng nhập để tạo phòng Xem Chung');
        window.location.href = '/auth?redirect=' + encodeURIComponent('/xem-chung');
        return;
      }
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      if (!searchResults.innerHTML.trim()) runMovieSearch('');
    }

    function closeCreateModal() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    }

    async function runMovieSearch(keyword) {
      if (!searchResults) return;
      searchResults.innerHTML = '<div style="font-size:12px;color:#94A3B8;padding:6px;">Đang tìm phim...</div>';
      try {
        var url = keyword
          ? '/api/search?q=' + encodeURIComponent(keyword)
          : '/api/home';
        var res = await fetch(url);
        var json = await res.json();
        var items = [];
        if (keyword && Array.isArray(json?.data)) items = json.data;
        else if (keyword && Array.isArray(json?.data?.items)) items = json.data.items;
        else if (keyword && Array.isArray(json?.items)) items = json.items;
        else if (!keyword && json?.spotlights) items = json.spotlights.slice(0, 8);
        else if (!keyword && json?.latest) items = json.latest.slice(0, 8);

        if (!items.length) {
          searchResults.innerHTML = '<div style="font-size:12px;color:#94A3B8;padding:6px;">Không tìm thấy phim phù hợp.</div>';
          return;
        }
        searchResults.innerHTML = '';
        items.slice(0, 8).forEach(function (m) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cv-lobby-search-item';
          var poster = m.poster_url || m.thumb_url || '/favicon.svg';
          if (poster && !/^https?:/.test(poster) && !poster.startsWith('/')) {
            poster = 'https://phimimg.com/' + poster;
          }
          btn.innerHTML =
            '<img src="' + esc(safeUrl(poster)) + '" style="width:34px;height:46px;border-radius:6px;object-fit:cover;" alt="">' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(m.name) + '</div>' +
              '<div style="font-size:11px;color:#94A3B8;">' + esc([m.year, m.episode_current].filter(Boolean).join(' • ') || m.slug) + '</div>' +
            '</div>';
          btn.addEventListener('click', function () {
            searchResults.querySelectorAll('.cv-lobby-search-item').forEach(function (el) { el.classList.remove('is-selected'); });
            btn.classList.add('is-selected');
            selectedSlug.value = m.slug;
            selectedName.value = m.name || m.slug;
            selectedPoster.value = poster;
            selectedPreview.textContent = '✓ Đã chọn: ' + (m.name || m.slug);
            if (!roomNameInput.value.trim()) {
              roomNameInput.value = 'Xem chung: ' + (m.name || m.slug);
            }
          });
          searchResults.appendChild(btn);
        });
      } catch (_) {
        searchResults.innerHTML = '<div style="font-size:12px;color:#FCA5A5;padding:6px;">Lỗi tải danh sách phim.</div>';
      }
    }

    btnOpenModal?.addEventListener('click', openCreateModal);
    btnCloseModal?.addEventListener('click', closeCreateModal);
    modal?.addEventListener('click', function (e) {
      if (e.target === modal) closeCreateModal();
    });
    btnRefresh?.addEventListener('click', loadRooms);
    searchBtn?.addEventListener('click', function () { runMovieSearch(searchInput.value.trim()); });
    searchInput?.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        runMovieSearch(searchInput.value.trim());
      }
    });

    submitCreateBtn?.addEventListener('click', async function () {
      var user = getUser();
      if (!user) {
        window.location.href = '/auth?redirect=' + encodeURIComponent('/xem-chung');
        return;
      }
      var slug = selectedSlug.value.trim();
      if (!slug) {
        toast('Vui lòng chọn một bộ phim trước khi tạo phòng.');
        return;
      }
      submitCreateBtn.disabled = true;
      try {
        var res = await window.API.createPartyRoom({
          movieSlug: slug,
          movieName: selectedName.value || slug,
          moviePoster: selectedPoster.value || '',
          episodeSlug: '1',
          episodeName: '1',
          roomName: roomNameInput.value.trim() || ('Phòng xem: ' + (selectedName.value || slug)),
          controlMode: controlSelect.value || 'host_only',
          passcode: passcodeInput.value.trim()
        });
        if (res.status && res.data) {
          window.location.href = '/xem-phim/' + encodeURIComponent(slug) + '/1?party=' + encodeURIComponent(res.data.code);
        } else {
          toast(res.message || 'Không thể tạo phòng Xem Chung');
        }
      } catch (_) {
        toast('Lỗi kết nối khi tạo phòng');
      } finally {
        submitCreateBtn.disabled = false;
      }
    });

    quickJoinForm?.addEventListener('submit', async function (e) {
      e.preventDefault();
      var code = (quickCodeInput.value || '').trim().toUpperCase();
      if (!code) {
        toast('Vui lòng nhập mã phòng');
        return;
      }
      var user = getUser();
      if (!user) {
        window.location.href = '/auth?redirect=' + encodeURIComponent('/xem-chung');
        return;
      }
      try {
        var res = await window.API.joinPartyRoom(code, {
          userName: user.name,
          avatar: user.avatar,
          userId: user.id,
          passcode: quickPassInput.value.trim()
        });
        if (res.status && res.data) {
          window.location.href = '/xem-phim/' + encodeURIComponent(res.data.movieSlug) + '/' + encodeURIComponent(res.data.episodeSlug || '1') + '?party=' + encodeURIComponent(res.data.code);
        } else {
          toast(res.message || 'Không thể tham gia phòng này');
        }
      } catch (_) {
        toast('Không tìm thấy phòng hoặc sai mật khẩu');
      }
    });

    loadRooms();
    setInterval(loadRooms, 15000);
  });
})();
