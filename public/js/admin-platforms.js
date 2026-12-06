// CineViet Admin - Real-time Platform Usage Breakdown
(function () {
  'use strict';

  var SVG_BASE = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var PLATFORM_DEFS = [
    {
      id: 'web', label: 'Web', sub: 'Trình duyệt máy tính & điện thoại', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.35)',
      svg: SVG_BASE + '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>'
    },
    {
      id: 'android', label: 'Android', sub: 'Ứng dụng Android Mobile', color: '#34D399', bg: 'rgba(52, 211, 153, 0.14)', border: 'rgba(52, 211, 153, 0.35)',
      svg: SVG_BASE + '<rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>'
    },
    {
      id: 'ios', label: 'iOS', sub: 'Ứng dụng iPhone & iPad', color: '#F472B6', bg: 'rgba(244, 114, 182, 0.14)', border: 'rgba(244, 114, 182, 0.35)',
      svg: SVG_BASE + '<rect x="6" y="2" width="12" height="20" rx="3"/><line x1="10" y1="5" x2="14" y2="5"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>'
    },
    {
      id: 'android_tv', label: 'Android TV', sub: 'Ứng dụng Android TV / TV Box', color: '#A78BFA', bg: 'rgba(167, 139, 250, 0.14)', border: 'rgba(167, 139, 250, 0.35)',
      svg: SVG_BASE + '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/></svg>'
    },
    {
      id: 'webos', label: 'LG webOS', sub: 'Ứng dụng Smart TV LG webOS', color: '#FB7185', bg: 'rgba(251, 113, 133, 0.14)', border: 'rgba(251, 113, 133, 0.35)',
      svg: SVG_BASE + '<rect x="2" y="5" width="20" height="12" rx="2"/><circle cx="12" cy="11" r="2.5"/><path d="M6 21h12"/></svg>'
    },
    {
      id: 'windows', label: 'Windows', sub: 'Ứng dụng Desktop Windows', color: '#60A5FA', bg: 'rgba(96, 165, 250, 0.14)', border: 'rgba(96, 165, 250, 0.35)',
      svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5L10.5 4.4V11.3H3V5.5ZM11.7 4.2L21 2.8V11.3H11.7V4.2ZM3 12.6H10.5V19.6L3 18.5V12.6ZM11.7 12.6H21V21.2L11.7 19.8V12.6Z"/></svg>'
    },
    {
      id: 'macos', label: 'macOS', sub: 'Ứng dụng Desktop macOS', color: '#FBBF24', bg: 'rgba(251, 191, 36, 0.14)', border: 'rgba(251, 191, 36, 0.35)',
      svg: SVG_BASE + '<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/></svg>'
    },
    {
      id: 'linux', label: 'Linux', sub: 'Ứng dụng Desktop Linux', color: '#2DD4BF', bg: 'rgba(45, 212, 191, 0.14)', border: 'rgba(45, 212, 191, 0.35)',
      svg: SVG_BASE + '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>'
    }
  ];

  var WINDOW_LABELS = {
    online5m: 'Online 5 phút qua',
    active15m: 'Đang dùng (15 phút qua)',
    last24h: 'Hoạt động 24 giờ qua'
  };

  var state = {
    windowKey: 'active15m',
    data: null,
    loading: false
  };

  function esc(val) {
    return String(val ?? '').replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function fmt(num) {
    return (Number(num) || 0).toLocaleString('vi-VN');
  }

  function renderWidgetInto(container) {
    if (!container) return;
    var summary = state.data;
    if (!summary || !summary.windows) {
      container.innerHTML =
        '<div class="flex items-center justify-between gap-2">' +
          '<h3 class="font-display font-bold text-lg text-on-surface flex items-center gap-2">' +
            '<span class="material-symbols-outlined text-primary">devices</span> Người Đang Sử Dụng Theo Nền Tảng' +
          '</h3>' +
          '<span class="text-xs text-on-surface-variant">Đang tải...</span>' +
        '</div>';
      return;
    }

    var wKey = state.windowKey;
    var counts = summary.windows[wKey] || {};
    var totalAll = Number(summary.totals?.[wKey]) || 0;
    var legacyCount = Number(summary.legacyMobile?.[wKey]) || 0;
    var updatedLabel = '--';
    try {
      if (summary.updatedAt) {
        updatedLabel = new Date(summary.updatedAt).toLocaleTimeString('vi-VN', { hour12: false });
      }
    } catch (_) {}

    var cardsHtml = PLATFORM_DEFS.map(function (p) {
      var val = Number(counts[p.id]) || 0;
      var c5m = Number(summary.windows.online5m?.[p.id]) || 0;
      var c24h = Number(summary.windows.last24h?.[p.id]) || 0;
      var pct = totalAll > 0 ? Math.round((val / totalAll) * 100) : 0;
      var barWidth = val > 0 ? Math.max(6, pct) : 0;
      return (
        '<div class="p-4 rounded-xl bg-surface-container-high border border-surface-container-highest/50 flex flex-col justify-between gap-3 transition-all">' +
          '<div class="flex items-start justify-between gap-2">' +
            '<div class="min-w-0">' +
              '<div class="font-display font-bold text-sm text-on-surface flex items-center gap-1.5">' + esc(p.label) + '</div>' +
              '<p class="text-[11px] text-on-surface-variant truncate mt-0.5">' + esc(p.sub) + '</p>' +
            '</div>' +
            '<span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style="background:' + p.bg + ';color:' + p.color + ';border:1px solid ' + p.border + ';">' + p.svg + '</span>' +
          '</div>' +
          '<div>' +
            '<div class="flex items-baseline justify-between gap-2">' +
              '<span class="text-2xl font-black font-display" style="color:' + (val > 0 ? p.color : '#E2E8F0') + ';">' + fmt(val) + '</span>' +
              '<span class="text-xs font-mono font-bold text-on-surface-variant">' + pct + '%</span>' +
            '</div>' +
            '<div class="mt-2 h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">' +
              '<div class="h-1.5 rounded-full transition-all duration-500" style="width:' + barWidth + '%;background:' + p.color + ';"></div>' +
            '</div>' +
            '<div class="mt-2 text-[11px] text-on-surface-variant flex items-center justify-between gap-2">' +
              '<span>5p: <strong class="text-on-surface">' + fmt(c5m) + '</strong></span>' +
              '<span>24h: <strong class="text-on-surface">' + fmt(c24h) + '</strong></span>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var windowBtns = ['online5m', 'active15m', 'last24h'].map(function (key) {
      var active = key === wKey;
      var cls = active
        ? 'bg-primary text-white border-primary font-bold'
        : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant border-surface-container-highest/60 font-semibold';
      var shortText = key === 'online5m' ? '5 phút' : (key === 'active15m' ? '15 phút' : '24 giờ');
      return '<button type="button" data-platform-window="' + key + '" class="px-3 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ' + cls + '">' + shortText + '</button>';
    }).join('');

    var legacyNotice = legacyCount > 0
      ? '<p class="text-xs text-amber-400/90 flex items-center gap-1.5 pt-1">' +
          '<span class="material-symbols-outlined text-[15px]">info</span>' +
          '<span>+ ' + fmt(legacyCount) + ' thiết bị App Mobile phiên bản cũ (chưa tách Android / iOS) đang tính vào tổng hệ thống.</span>' +
        '</p>'
      : '';

    container.innerHTML =
      '<div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">' +
        '<div>' +
          '<div class="flex flex-wrap items-center gap-2.5">' +
            '<h3 class="font-display font-bold text-lg text-on-surface flex items-center gap-2">' +
              '<span class="material-symbols-outlined text-primary">devices</span> Người Đang Sử Dụng Theo Nền Tảng' +
            '</h3>' +
            '<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">' +
              fmt(totalAll) + ' đang dùng (' + esc(WINDOW_LABELS[wKey] || wKey) + ')' +
            '</span>' +
          '</div>' +
          '<p class="text-xs text-on-surface-variant mt-1">Thống kê thiết bị truy cập thực tế qua Web, Android, iOS, Android TV, LG webOS, Windows, macOS và Linux • Cập nhật ' + esc(updatedLabel) + '</p>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2">' +
          windowBtns +
          '<button type="button" data-platform-refresh="1" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest border border-surface-container-highest/60 text-xs font-semibold text-on-surface transition-all cursor-pointer">' +
            '<span class="material-symbols-outlined text-[15px]">refresh</span> Làm mới' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">' + cardsHtml + '</div>' +
      legacyNotice;
  }

  function renderAll() {
    renderWidgetInto(document.getElementById('dashboard-platform-usage-section'));
    renderWidgetInto(document.getElementById('analytics-platform-usage-section'));
  }

  async function refreshPlatformUsage() {
    if (state.loading) return;
    state.loading = true;
    try {
      var res = await fetch('/api/admin/platform-usage', {
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });
      if (!res.ok) return;
      var payload = await res.json();
      if (payload && payload.status && payload.data) {
        state.data = payload.data;
        renderAll();
      }
    } catch (_) {
    } finally {
      state.loading = false;
    }
  }

  document.addEventListener('click', function (e) {
    var winBtn = e.target.closest && e.target.closest('[data-platform-window]');
    if (winBtn) {
      var nextKey = winBtn.getAttribute('data-platform-window');
      if (nextKey && WINDOW_LABELS[nextKey]) {
        state.windowKey = nextKey;
        renderAll();
      }
      return;
    }
    var refBtn = e.target.closest && e.target.closest('[data-platform-refresh]');
    if (refBtn) {
      refreshPlatformUsage();
    }
  });

  function init() {
    renderAll();
    refreshPlatformUsage();
    document.getElementById('btn-quick-refresh')?.addEventListener('click', refreshPlatformUsage);
    document.getElementById('btn-refresh-analytics')?.addEventListener('click', refreshPlatformUsage);
    setInterval(function () {
      var overview = document.getElementById('tab-overview');
      var ana = document.getElementById('tab-analytics');
      var visible = (overview && !overview.classList.contains('hidden')) || (ana && !ana.classList.contains('hidden'));
      if (visible) refreshPlatformUsage();
    }, 20000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.refreshAdminPlatformUsage = refreshPlatformUsage;
})();
