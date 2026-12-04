(function () {
  'use strict';

  var SKIP_SNOW_PREFIXES = ['/admin', '/operations', '/ads-gate'];
  var SANTA_HAT_SVG =
    '<svg class="cv-santa-hat" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M4 15C5 8.5 10.5 5 16 7.5C18.5 8.6 19.5 11.2 19.5 13.5L6.5 16L4 15Z" fill="#E50914"/>' +
      '<ellipse cx="11.5" cy="15.5" rx="8" ry="2.2" fill="#F8FAFC"/>' +
      '<circle cx="19.5" cy="13.5" r="2.2" fill="#F8FAFC"/>' +
    '</svg>';

  function shouldSkipSnow() {
    var path = (window.location && window.location.pathname) || '';
    if (SKIP_SNOW_PREFIXES.some(function (prefix) { return path.indexOf(prefix) === 0; })) {
      return true;
    }
    if (document.body && document.body.classList.contains('editorial-admin')) {
      return true;
    }
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function mountStringLights() {
    var headers = document.querySelectorAll('header.fixed, .site-header, .mobile-app-header');
    headers.forEach(function (header) {
      if (!header || header.querySelector('.cv-string-light-bar')) return;
      var computed = window.getComputedStyle ? window.getComputedStyle(header) : null;
      if (computed && computed.position === 'static') {
        header.style.position = 'relative';
      }
      var bar = document.createElement('div');
      bar.className = 'cv-string-light-bar';
      bar.setAttribute('aria-hidden', 'true');
      header.appendChild(bar);
    });
  }

  function mountSantaHat() {
    var brandLinks = document.querySelectorAll(
      'header a, .site-header a, .mobile-app-header a, .cv-info-header a, a[href="/"], a[href="/mobile/"], a[href="/tv/"]'
    );
    brandLinks.forEach(function (link) {
      if (!link || link.querySelector('.cv-santa-hat')) return;
      var text = (link.textContent || '').trim();
      if (!/cineviet/i.test(text)) return;
      if (!link.closest('header, nav, .mobile-app-header, .cv-info-header, aside, #auth-header, #tv-brand')) {
        return;
      }
      link.classList.add('cv-brand-festive');
      link.insertAdjacentHTML('afterbegin', SANTA_HAT_SVG);
    });
  }

  function mountSnowfall() {
    if (shouldSkipSnow()) return;
    if (!document.body || document.getElementById('cv-winter-snow')) return;

    var isCompact = (window.innerWidth || 1280) < 768 || (window.location.pathname || '').indexOf('/tv') === 0;
    var count = isCompact ? 10 : 20;
    var container = document.createElement('div');
    container.id = 'cv-winter-snow';
    container.setAttribute('aria-hidden', 'true');

    var fragment = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var flake = document.createElement('span');
      flake.className = 'cv-snowflake';
      var size = (2 + ((i * 7) % 5) * 0.55).toFixed(2);
      var left = (3 + ((i * 94) / Math.max(1, count - 1))).toFixed(2);
      var duration = (11.5 + ((i * 3) % 8) * 1.15).toFixed(2);
      var delay = (-1 * (((i * 4.3) % 16))).toFixed(2);
      var drift = (((i % 2 === 0 ? 1 : -1) * (14 + ((i * 5) % 24)))).toFixed(0);
      var opacity = (0.14 + ((i * 3) % 5) * 0.045).toFixed(2);

      flake.style.left = left + '%';
      flake.style.width = size + 'px';
      flake.style.height = size + 'px';
      flake.style.setProperty('--snow-dur', duration + 's');
      flake.style.setProperty('--snow-delay', delay + 's');
      flake.style.setProperty('--snow-drift', drift + 'px');
      flake.style.setProperty('--snow-opacity', opacity);
      fragment.appendChild(flake);
    }

    container.appendChild(fragment);
    document.body.appendChild(container);
  }

  function mountCommunityFeatures() {
    var path = (window.location && window.location.pathname) || '';
    if (SKIP_SNOW_PREFIXES.some(function (prefix) { return path.indexOf(prefix) === 0; })) return;
    if (path.indexOf('/tv') === 0) return;
    if (document.querySelector('script[src*="/js/community-features.js"]')) return;
    var script = document.createElement('script');
    script.defer = true;
    script.src = '/js/community-features.js?v=1.0.1';
    document.body.appendChild(script);
  }

  function initWinterHoliday() {
    if (document.body) {
      document.body.classList.add('cv-winter-holiday');
    }
    mountStringLights();
    mountSantaHat();
    mountSnowfall();
    mountCommunityFeatures();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWinterHoliday);
  } else {
    initWinterHoliday();
  }
})();
