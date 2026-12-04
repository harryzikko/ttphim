(function () {
  'use strict';

  var SKIP_SNOW_PREFIXES = ['/admin', '/operations', '/ads-gate'];

  function createFestiveLogoMarkup(idx) {
    var s = '_' + idx;
    return (
      '<span style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;">CineViet</span>' +
      '<svg class="cv-festive-logo-svg" viewBox="0 0 238 72" role="img" aria-label="CINEVIET">' +
        '<defs>' +
          '<linearGradient id="cvSilver' + s + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#FFFFFF"/>' +
            '<stop offset="70%" stop-color="#E2E8F0"/>' +
            '<stop offset="100%" stop-color="#94A3B8"/>' +
          '</linearGradient>' +
          '<linearGradient id="cvCrimson' + s + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#FF4757"/>' +
            '<stop offset="48%" stop-color="#E50914"/>' +
            '<stop offset="100%" stop-color="#991B1B"/>' +
          '</linearGradient>' +
          '<linearGradient id="cvSnow' + s + '" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#FFFFFF"/>' +
            '<stop offset="60%" stop-color="#E0F2FE"/>' +
            '<stop offset="100%" stop-color="#7DD3FC"/>' +
          '</linearGradient>' +
          '<linearGradient id="cvTrail' + s + '" x1="0%" y1="100%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#38BDF8" stop-opacity="0"/>' +
            '<stop offset="40%" stop-color="#E0F2FE" stop-opacity="0.6"/>' +
            '<stop offset="100%" stop-color="#FBBF24" stop-opacity="1"/>' +
          '</linearGradient>' +
          '<filter id="cvGlowR' + s + '" x="-15%" y="-15%" width="130%" height="130%">' +
            '<feDropShadow dx="0" dy="1" stdDeviation="2.6" flood-color="#E50914" flood-opacity="0.6"/>' +
          '</filter>' +
          '<filter id="cvGlowG' + s + '" x="-30%" y="-30%" width="160%" height="160%">' +
            '<feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#FBBF24" flood-opacity="0.85"/>' +
          '</filter>' +
        '</defs>' +
        '<path d="M 192 5 A 8 8 0 1 0 202 17 A 6.5 6.5 0 1 1 192 5 Z" fill="#FBBF24" opacity="0.45"/>' +
        '<path d="M 10 26 Q 62 27, 108 16" fill="none" stroke="url(#cvTrail' + s + ')" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"/>' +
        '<path d="M 38 22 L 39.2 24.5 L 41.8 25.5 L 39.2 26.5 L 38 29 L 36.8 26.5 L 34.2 25.5 L 36.8 24.5 Z" fill="#E0F2FE"/>' +
        '<path d="M 74 19 L 75.5 22 L 78.5 23.2 L 75.5 24.4 L 74 27.4 L 72.5 24.4 L 69.5 23.2 L 72.5 22 Z" fill="#FBBF24" filter="url(#cvGlowG' + s + ')"/>' +
        '<circle cx="24" cy="25" r="1.2" fill="#BAE6FD" opacity="0.8"/>' +
        '<circle cx="56" cy="24" r="1.4" fill="#FFFFFF" opacity="0.9"/>' +
        '<circle cx="95" cy="18" r="1.6" fill="#FBBF24"/>' +
        '<g transform="translate(104, 1) rotate(-5)">' +
          '<path d="M 3 19 L 29 19 Q 35 19 36 14 Q 36.5 11.8 34.2 12.4" fill="none" stroke="#FBBF24" stroke-width="2.1" stroke-linecap="round" filter="url(#cvGlowG' + s + ')"/>' +
          '<path d="M 9 19 L 9 14.5 M 23 19 L 23 14.5" stroke="#FBBF24" stroke-width="1.5"/>' +
          '<circle cx="10" cy="11.5" r="3.6" fill="#B91C1C" stroke="#FBBF24" stroke-width="0.8"/>' +
          '<path d="M 4 10.5 Q 5 15.5 11 15.5 L 26.5 15.5 Q 31 15.5 30 9.5 L 24.5 9.5 Q 21.5 12.2 16 12.2 L 9 12.2 Q 6 12.2 4 10.5 Z" fill="#E50914" stroke="#FBBF24" stroke-width="1"/>' +
          '<path d="M 13.5 12.2 Q 17 7.5 21 12.2 Z" fill="#E50914"/>' +
          '<circle cx="17.2" cy="6.8" r="2.8" fill="#FFFFFF"/>' +
          '<path d="M 14.2 6.2 Q 17.2 1.5 20.6 5.8 Z" fill="#E50914"/>' +
          '<circle cx="21" cy="4.8" r="1.3" fill="#FFFFFF"/>' +
          '<path d="M 20 10 L 23.2 7.2" stroke="#E50914" stroke-width="1.7" stroke-linecap="round"/>' +
          '<path d="M 29 11.5 L 74 8" fill="none" stroke="#FBBF24" stroke-width="1" opacity="0.95"/>' +
          '<g transform="translate(40, 4)">' +
            '<ellipse cx="7.5" cy="7.8" rx="4.8" ry="2.3" fill="#F8FAFC"/>' +
            '<path d="M 11 6.8 L 13.8 3.2 L 16.2 3.8 L 14.2 5.6 Z" fill="#F8FAFC"/>' +
            '<path d="M 13 3.2 L 12.2 0.2 M 14.2 3.2 L 15.6 0.6" stroke="#FBBF24" stroke-width="1.05" stroke-linecap="round"/>' +
            '<path d="M 3.5 9.2 L 1 13.2 M 10 9.2 L 13 12.5" stroke="#E0F2FE" stroke-width="1.4" stroke-linecap="round"/>' +
          '</g>' +
          '<g transform="translate(61, 2)">' +
            '<ellipse cx="7.5" cy="7.8" rx="4.8" ry="2.3" fill="#F8FAFC"/>' +
            '<path d="M 11 6.8 L 13.8 3.2 L 16.2 3.8 L 14.2 5.6 Z" fill="#F8FAFC"/>' +
            '<circle cx="16.5" cy="4.0" r="1.4" fill="#E50914" filter="url(#cvGlowR' + s + ')"/>' +
            '<path d="M 13 3.2 L 12.2 0.2 M 14.2 3.2 L 15.6 0.6" stroke="#FBBF24" stroke-width="1.05" stroke-linecap="round"/>' +
            '<path d="M 3.5 9.2 L 1 13.2 M 10 9.2 L 13 12.5" stroke="#E0F2FE" stroke-width="1.4" stroke-linecap="round"/>' +
          '</g>' +
        '</g>' +
        '<text x="6" y="59" font-family="Montserrat, sans-serif" font-weight="900" font-size="35" letter-spacing="1.4" fill="url(#cvSilver' + s + ')">CINE<tspan fill="url(#cvCrimson' + s + ')" filter="url(#cvGlowR' + s + ')">VIET</tspan></text>' +
        '<g fill="url(#cvSnow' + s + ')">' +
          '<path d="M 7.5 34 Q 17 28.5 30 32.5 Q 31.5 35.5 28 36.5 Q 18 33.8 10 37.2 Q 6.5 36 7.5 34 Z"/>' +
          '<path d="M 34.5 33 Q 39 29.8 43.5 33 Q 43.5 36 39 36 Q 34.5 36 34.5 33 Z"/>' +
          '<path d="M 48 33 Q 53 29.5 58 32.5 L 64 32.5 Q 68 29.5 72 33 Q 72 36 67 36 L 51 36 Q 47 35.5 48 33 Z"/>' +
          '<path d="M 76.5 33 Q 88 29.2 99 33 Q 99.5 36 95 36 Q 86 34.2 78 36 Q 75.5 35.5 76.5 33 Z"/>' +
          '<path d="M 96 36 Q 97.4 40 96 43 Q 94.6 40 96 36 Z"/>' +
          '<path d="M 104 33 Q 109.5 29.8 115 33 Q 114.5 36 109.5 36 Q 104.5 36 104 33 Z"/>' +
          '<path d="M 124 33 Q 129 29.8 134 33 Q 133.5 36 129 36 Q 124.5 36 124 33 Z"/>' +
          '<path d="M 138 33 Q 142.5 29.8 147 33 Q 147 36 142.5 36 Q 138 36 138 33 Z"/>' +
          '<path d="M 145.5 33 Q 156 29.2 166.5 33 Q 167 36 163 36 Q 155 34.2 147 36 Q 144.5 35.5 145.5 33 Z"/>' +
          '<path d="M 149 36 Q 150 38.8 149 41 Q 148 38.8 149 36 Z"/>' +
          '<path d="M 169.5 33 Q 180 29.6 190.5 33 Q 190.8 35.6 188 35.6 Q 180 34.2 171 35.6 Q 168.8 35.2 169.5 33 Z"/>' +
        '</g>' +
        '<g transform="translate(193, 22)">' +
          '<path d="M 8 25 L 1.5 19.5 M 1.5 19.5 L -0.5 17 M 1.5 19.5 L 3.8 16.8" stroke="#CBD5E1" stroke-width="1.4" stroke-linecap="round"/>' +
          '<path d="M 23 25 L 29.5 19.5 M 29.5 19.5 L 31.5 17 M 29.5 19.5 L 27.2 16.8" stroke="#CBD5E1" stroke-width="1.4" stroke-linecap="round"/>' +
          '<circle cx="15.5" cy="28.5" r="10" fill="#FFFFFF"/>' +
          '<path d="M 22 21 A 10 10 0 0 1 15.5 38.5 A 7 10 0 0 0 22 21 Z" fill="#BAE6FD" opacity="0.8"/>' +
          '<circle cx="15.5" cy="26" r="1.3" fill="#0F172A"/>' +
          '<circle cx="15.5" cy="31" r="1.3" fill="#0F172A"/>' +
          '<circle cx="15.5" cy="14.5" r="7.2" fill="#FFFFFF"/>' +
          '<path d="M 20.5 9.2 A 7.2 7.2 0 0 1 15.5 21.7 A 5 7.2 0 0 0 20.5 9.2 Z" fill="#BAE6FD" opacity="0.7"/>' +
          '<circle cx="11.6" cy="16" r="1.4" fill="#FCA5A5" opacity="0.9"/>' +
          '<circle cx="19.4" cy="16" r="1.4" fill="#FCA5A5" opacity="0.9"/>' +
          '<rect x="9" y="19" width="13" height="3.8" rx="1.9" fill="#E50914"/>' +
          '<rect x="11.8" y="19" width="2.4" height="3.8" fill="#FBBF24"/>' +
          '<rect x="16.8" y="19" width="2.4" height="3.8" fill="#FBBF24"/>' +
          '<path d="M 17.5 22.2 L 22 29 L 18 30 L 15.5 22.5 Z" fill="#E50914"/>' +
          '<circle cx="13.2" cy="13.4" r="1.15" fill="#0F172A"/>' +
          '<circle cx="17.8" cy="13.4" r="1.15" fill="#0F172A"/>' +
          '<polygon points="15.5,14.6 22.8,15.6 15.5,16.8" fill="#F97316"/>' +
          '<path d="M 9 9.5 Q 15.5 1.5 22 9.5 Z" fill="#E50914"/>' +
          '<rect x="8.5" y="8.5" width="14" height="2.6" rx="1.3" fill="#FFFFFF"/>' +
          '<circle cx="22.2" cy="5.2" r="2.0" fill="#FFFFFF"/>' +
        '</g>' +
      '</svg>'
    );
  }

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

  function mountFestiveLogo() {
    var path = (window.location && window.location.pathname) || '';
    if (SKIP_SNOW_PREFIXES.some(function (prefix) { return path.indexOf(prefix) === 0; })) {
      return;
    }
    var idx = 0;
    var explicitSlots = document.querySelectorAll('[data-cv-festive-slot]');
    explicitSlots.forEach(function (slot) {
      if (!slot || slot.querySelector('.cv-festive-logo-svg')) return;
      slot.classList.add('cv-brand-festive');
      slot.innerHTML = createFestiveLogoMarkup(idx++);
    });

    var brandLinks = document.querySelectorAll(
      'header a, .site-header a, .mobile-app-header a, .cv-info-header a, a[href="/"], a[href="/mobile"], a[href="/mobile/"], a[href="/tv"], a[href="/tv/"]'
    );
    brandLinks.forEach(function (link) {
      if (!link || link.querySelector('.cv-festive-logo-svg')) return;
      if (link.closest('footer, #admin-sidebar')) return;
      var normalized = (link.textContent || '').replace(/\s+/g, '').trim().toLowerCase();
      if (normalized !== 'cineviet') return;
      if (!link.closest('header, aside, nav, .site-header, .mobile-app-header, .cv-info-header, #auth-header, #tv-brand')) {
        return;
      }
      link.classList.add('cv-brand-festive');
      link.innerHTML = createFestiveLogoMarkup(idx++);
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
    script.src = '/js/community-features.js?v=1.0.5';
    document.body.appendChild(script);
  }

  function initWinterHoliday() {
    if (document.body) {
      document.body.classList.add('cv-winter-holiday');
    }
    mountStringLights();
    mountFestiveLogo();
    mountSnowfall();
    mountCommunityFeatures();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWinterHoliday);
  } else {
    initWinterHoliday();
  }
})();
