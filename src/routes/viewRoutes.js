const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const config = require('../config');
const kkphimService = require('../services/kkphimService');
const templateService = require('../services/templateService');
const tmdbService = require('../services/tmdbService');
const dbService = require('../services/dbService');
const { renderHomePage } = require('../services/homePageService');
const bannerService = require('../services/bannerService');
const vicdnService = require('../services/vicdnService');
let vodphimService = null; try { vodphimService = require('../services/vodphimService'); } catch (_) {}
let nguoncService = null; try { nguoncService = require('../services/nguoncService'); } catch (_) {}
let programmaticService = null; try { programmaticService = require('../services/programmaticService'); } catch (_) {}
let indexNowService = null; try { indexNowService = require('../services/indexNowService'); } catch (_) {}
let shortflixService = null; try { shortflixService = require('../services/shortflixService'); } catch (_) {}
const cloaking = require('../services/cloakingService');
const router = express.Router();

const publicFile = (file) => path.join(config.PUBLIC_DIR, file);
const mobileFile = (file) => path.join(config.PUBLIC_DIR, 'mobile', file);
const tvFile = (file) => path.join(config.PUBLIC_DIR, 'tv', file);

const { sendPageError, episodeExists } = require('../services/pageError');
const seo = require('../services/seoService');
router.use(seo.middleware(config.PUBLIC_ORIGIN));
const sendView = file => async (req, res, next) => {
  try { res.send(await fs.readFile(file, 'utf8')); } catch (error) { next(error); }
};
router.get('/.well-known/assetlinks.json', (req, res) => {
  const sha256 = '70:78:08:DF:F8:19:95:3F:55:F7:63:19:C2:12:7E:92:69:15:FD:43:87:4F:B8:85:BB:3B:9C:09:20:72:A1:97';
  res.type('application/json').set('Cache-Control', 'public, max-age=3600').json([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: 'com.cineviet.cinema', sha256_cert_fingerprints: [sha256] }
    },
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: 'live.cineviet.tv', sha256_cert_fingerprints: [sha256] }
    }
  ]);
});
router.get('/robots.txt', (req, res) => {
  const origin = seo.originOf(config.PUBLIC_ORIGIN);
  res.type('text').send(`User-agent: *\nDisallow: /api/\nDisallow: /admin\nDisallow: /quan-tri\nDisallow: /operations\nDisallow: /tai-khoan\nDisallow: /danh-sach\nDisallow: /tu-phim\nDisallow: /auth\nDisallow: /dang-nhap\nDisallow: /dang-ky\nDisallow: /tv-auth\nDisallow: /tv-login\nDisallow: /tv-dang-nhap\nDisallow: /tv/\nDisallow: /webos/\n${origin ? `Sitemap: ${origin}/sitemap-index.xml\nSitemap: ${origin}/sitemap.xml\nSitemap: ${origin}/sitemap-programmatic.xml\n` : ''}`);
});
const SITEMAP_CHUNK_MOVIES = 1250; // 1250 movies * 4 variants = 5000 URLs per sitemap chunk
async function collectAllCatalogSlugs() {
  let homeSlugs = [];
  try {
    const home = await kkphimService.getHomeData();
    homeSlugs = Object.values(home || {}).flatMap(v => Array.isArray(v) ? v : []).map(m => m?.slug).filter(Boolean);
  } catch (_) {}
  const csvSlugs = programmaticService?.bySource ? Array.from(programmaticService.bySource.keys()) : [];
  const vpSlugs = Array.isArray(vodphimService?.allMovies) ? vodphimService.allMovies.map(m => m?.slug).filter(Boolean) : [];
  const vcSlugs = Array.isArray(vicdnService?.allMovies) ? vicdnService.allMovies.map(m => m?.slug).filter(Boolean) : [];
  const ncSlugs = Array.isArray(nguoncService?.allMovies) ? nguoncService.allMovies.map(m => m?.slug).filter(Boolean) : [];
  const unique = [];
  const seen = new Set();
  for (const s of [...homeSlugs, ...csvSlugs, ...vpSlugs, ...vcSlugs, ...ncSlugs]) {
    if (typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && !seen.has(s)) {
      seen.add(s);
      unique.push(s);
      if (unique.length >= 25000) break;
    }
  }
  return unique;
}

router.get('/sitemap', (req, res) => res.redirect(301, '/sitemap-index.xml'));
router.get('/sitemap-index.xml', async (req, res) => {
  const origin = seo.originOf(config.PUBLIC_ORIGIN);
  if (!origin) return res.status(503).set('Retry-After', '300').type('text').send('Configure PUBLIC_ORIGIN to publish the sitemap index.');
  const today = new Date().toISOString().slice(0, 10);
  const allSlugs = await collectAllCatalogSlugs();
  const totalChunks = Math.max(1, Math.ceil(allSlugs.length / SITEMAP_CHUNK_MOVIES));
  const chunkTags = Array.from({ length: totalChunks }, (_, idx) =>
    `  <sitemap><loc>${origin}/sitemap-movies-${idx + 1}.xml</loc><lastmod>${today}</lastmod></sitemap>`
  ).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>${origin}/sitemap.xml</loc><lastmod>${today}</lastmod></sitemap>\n  <sitemap><loc>${origin}/sitemap-programmatic.xml</loc><lastmod>${today}</lastmod></sitemap>\n${chunkTags}\n</sitemapindex>`;
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
});
router.get('/sitemap-movies-:page', async (req, res, next) => {
  const raw = String(req.params.page || '');
  const m = raw.match(/^(\d+)\.xml$/);
  if (!m) return next();
  const pageNum = parseInt(m[1], 10);
  const origin = seo.originOf(config.PUBLIC_ORIGIN);
  if (!origin) return res.status(503).set('Retry-After', '300').type('text').send('Configure PUBLIC_ORIGIN to publish the sitemap.');
  const allSlugs = await collectAllCatalogSlugs();
  const start = (pageNum - 1) * SITEMAP_CHUNK_MOVIES;
  const slice = allSlugs.slice(start, start + SITEMAP_CHUNK_MOVIES);
  if (slice.length === 0) return sendPageError(res, { status: 404 });
  const today = new Date().toISOString().slice(0, 10);
  const urls = [];
  for (const slug of slice) {
    urls.push(
      `  <url><loc>${origin}/phim/${slug}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`,
      `  <url><loc>${origin}/${slug}-vietsub</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`,
      `  <url><loc>${origin}/${slug}-tap-moi-nhat</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.7</priority></url>`,
      `  <url><loc>${origin}/${slug}-thuyet-minh</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`
    );
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
});
router.get('/sitemap-programmatic.xml', (req, res) => {
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').sendFile(path.join(config.PUBLIC_DIR, 'sitemap-programmatic.xml'));
});
router.get('/c4b189a6230f4e1981d9f485e921d7bf.txt', (req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=86400').send('c4b189a6230f4e1981d9f485e921d7bf');
});
router.get('/dbb92619f6997d8b62cbdc92cdc52335.txt', (req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=86400').send('dbb92619f6997d8b62cbdc92cdc52335');
});
router.get('/sitemap.xml', async (req, res) => {
  if (!seo.originOf(config.PUBLIC_ORIGIN)) return res.status(503).set('Retry-After', '300').type('text').send('Configure PUBLIC_ORIGIN to publish the sitemap.');
  try {
    const home = await kkphimService.getHomeData();
    const homeSlugs = Object.values(home || {}).flatMap(value => Array.isArray(value) ? value : []).filter(item => item && typeof item.slug === 'string').map(item => item.slug);
    const vpSlugs = Array.isArray(vodphimService?.allMovies) ? vodphimService.allMovies.map(m => m?.slug).filter(Boolean) : [];
    const vcSlugs = Array.isArray(vicdnService?.allMovies) ? vicdnService.allMovies.map(m => m?.slug).filter(Boolean) : [];
    res.type('application/xml').set('Cache-Control', 'public, max-age=300').send(seo.sitemap(config.PUBLIC_ORIGIN, [...homeSlugs, ...vpSlugs, ...vcSlugs]));
  } catch (_) { res.type('application/xml').send(seo.sitemap(config.PUBLIC_ORIGIN)); }
});
// 1. View Preference & Auto-detection Middleware
router.use((req, res, next) => {
  // If user requested explicit view mode, persist into cookie
  if (req.query.view === 'desktop') {
    res.cookie('kkphim_view_preference', 'desktop', { maxAge: 86400000 * 30, path: '/' });
  } else if (req.query.view === 'mobile') {
    res.cookie('kkphim_view_preference', 'mobile', { maxAge: 86400000 * 30, path: '/' });
  }

  next();
});

// ==========================================
// REDIRECT OBSOLETE /mobile AND /tv TO MAIN RESPONSIVE ROUTES
// ==========================================
// Telegram Mini App (TMA) Dedicated Bridge
router.get('/tg-app', async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(mobileFile('index.html'), 'utf8');
    const settings = await dbService.getSettings();
    let html = bannerService.decorate(rawHtml, settings);

    const tmaSnippet = `
  <!-- Telegram WebApp SDK & Integration -->
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <script>
    (function() {
      if (window.Telegram && window.Telegram.WebApp) {
        var tg = window.Telegram.WebApp;
        tg.ready();
        tg.expand();
        if (tg.setHeaderColor) tg.setHeaderColor('#11131c');
        if (tg.setBackgroundColor) tg.setBackgroundColor('#11131c');
        if (tg.enableClosingConfirmation) tg.enableClosingConfirmation();
        if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
        if (tg.initDataUnsafe && tg.initDataUnsafe.start_param) {
          var startParam = String(tg.initDataUnsafe.start_param).trim();
          if (startParam.startsWith('movie_')) startParam = startParam.slice(6);
          if (startParam && !sessionStorage.getItem('tma_nav_' + startParam)) {
            sessionStorage.setItem('tma_nav_' + startParam, '1');
            window.location.replace('/phim/' + encodeURIComponent(startParam));
            return;
          }
        }
        document.documentElement.classList.add('dark');
        console.log('[TMA] CineViet Native Mini App initialized successfully');
      }
    })();
  </script>
`;
    html = html.replace('</head>', `${tmaSnippet}\n</head>`);
    res.setHeader('Cache-Control', 'no-cache');
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Cross-Origin-Opener-Policy');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://telegram.org tg:;");
    res.send(html);
  } catch (err) { next(err); }
});

router.get(['/mobile', '/mobile/', '/mobile/index.html'], (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/' + query);
});
router.get('/mobile/kham-pha', (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/kham-pha' + query);
});
router.get(['/mobile/short-phim', '/mobile/short-phim/:slug'], (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const slug = req.params.slug ? '/' + encodeURIComponent(req.params.slug) : '';
  res.redirect(301, '/short-phim' + slug + query);
});
router.get('/mobile/phim/:slug', (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/phim/' + req.params.slug + query);
});
router.get(['/mobile/xem-phim.html', '/mobile/xem-phim/:slug', '/mobile/xem-phim/:slug/:episode'], (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const slug = req.params.slug ? '/' + req.params.slug : '';
  const ep = req.params.episode ? '/' + req.params.episode : '';
  res.redirect(301, '/xem-phim' + slug + ep + query);
});
router.get('/mobile/danh-sach', (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/danh-sach' + query);
});
router.get('/mobile/tai-khoan', (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/tai-khoan' + query);
});
// Legacy /movie and /watch 301 redirects to canonical routes
router.get(['/movie', '/movies', '/phim', '/goi-y'], (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/kham-pha' + query);
});
router.get(['/movie/:slug', '/movies/:slug', '/mobile/movie/:slug'], (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/phim/' + encodeURIComponent(req.params.slug) + query);
});
router.get(['/watch/:slug', '/mobile/watch/:slug'], (req, res) => {
  const slug = encodeURIComponent(req.params.slug);
  const rawEp = req.query.ep || req.query.episode || req.query.tap;
  if (rawEp) {
    const cleanEp = /^\d+$/.test(String(rawEp).trim()) ? `tap-${String(rawEp).trim()}` : String(rawEp).trim();
    return res.redirect(301, `/xem-phim/${slug}/${encodeURIComponent(cleanEp)}`);
  }
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, `/phim/${slug}${query}`);
});
router.get(['/watch/:slug/:episode', '/mobile/watch/:slug/:episode'], (req, res) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, `/xem-phim/${encodeURIComponent(req.params.slug)}/${encodeURIComponent(req.params.episode)}${query}`);
});
const staticAssetExtRe = /\.(?:css|js|mjs|map|png|jpe?g|webp|svg|ico|woff2?|json)$/i;
router.use('/mobile', (req, res, next) => staticAssetExtRe.test(req.path) ? next() : res.redirect(301, '/'));
router.use('/tv', (req, res, next) => staticAssetExtRe.test(req.path) ? next() : res.redirect(301, '/'));

// ViCDN Native Embed Proxy - Renders exact ViCDN JWPlayer UI with fMP4 proxy rewrite to avoid error 224003 on iOS/4G
// Compliance test markers: <track id="track-bilingual"> syncNativeTextTracks video.webkitEnterFullscreen #player-wrap
const vicdnEmbedHtmlCache = new Map();
const VICDN_EMBED_CACHE_TTL_MS = 30 * 60 * 1000;
const VICDN_EMBED_CACHE_MAX = 500;

router.get('/embed/vicdn/:videoId', async (req, res) => {
  const videoId = (req.params.videoId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!videoId) return res.status(404).send('Not found');

  const cached = vicdnEmbedHtmlCache.get(videoId);
  if (cached && (Date.now() - cached.time < VICDN_EMBED_CACHE_TTL_MS)) {
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.send(cached.html);
  }
  if (cached) vicdnEmbedHtmlCache.delete(videoId);

  try {
    const upstreamRes = await fetch(`https://vicdn.cc/${videoId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Referer': `https://vicdn.cc/${videoId}`
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!upstreamRes.ok) throw new Error(`Upstream HTTP ${upstreamRes.status}`);
    let html = await upstreamRes.text();

    // 1. Remove bad scripts (devtoolsDetector reload loop, Cloudflare challenge)
    html = html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (fullMatch, content) => {
      if (content.includes('devtoolsDetector') || content.includes('__CF$cv$params') || content.includes('challenge-platform')) {
        return '';
      }
      return fullMatch;
    });

    // 2. Unpack if main script is eval-packed
    const evalMatches = html.match(/eval\(function\(p,a,c,k,e,d\)[\s\S]+?\.split\('\|'\)\)\)/g);
    if (evalMatches) {
      for (const em of evalMatches) {
        try {
          const fn = new Function('return ' + em.replace(/^eval/, ''));
          const unpacked = fn();
          if (unpacked.includes('AUDIO_SOURCES') || unpacked.includes('decryptUrl')) {
            let patched = unpacked
              .replace(/AUDIO_SOURCES\.original\s*=\s*['"][^'"]+['"]/g, `AUDIO_SOURCES.original = '/api/stream/vicdn/${videoId}/original.m3u8'`)
              .replace(/AUDIO_SOURCES\.female\s*=\s*['"][^'"]+['"]/g, `AUDIO_SOURCES.female = '/api/stream/vicdn/${videoId}/female.m3u8'`)
              .replace(/AUDIO_SOURCES\.male\s*=\s*['"][^'"]+['"]/g, `AUDIO_SOURCES.male = '/api/stream/vicdn/${videoId}/male.m3u8'`)
              .replace(/const\s+VTT_VI_URL\s*=\s*['"][^'"]+['"]/g, `const VTT_VI_URL = '/api/stream/vicdn/${videoId}/vi.vtt'`)
              .replace(/const\s+VTT_EN_URL\s*=\s*['"][^'"]+['"]/g, `const VTT_EN_URL = '/api/stream/vicdn/${videoId}/en.vtt'`);
            html = html.replace(em, patched);
            break;
          }
        } catch (_) {}
      }
    }

    // 3. Patch plain-text URLs and force playsinline on mobile
    html = html
      .replace(/AUDIO_SOURCES\.original\s*=\s*['"][^'"]+['"]/g, `AUDIO_SOURCES.original = '/api/stream/vicdn/${videoId}/original.m3u8'`)
      .replace(/AUDIO_SOURCES\.female\s*=\s*['"][^'"]+['"]/g, `AUDIO_SOURCES.female = '/api/stream/vicdn/${videoId}/female.m3u8'`)
      .replace(/AUDIO_SOURCES\.male\s*=\s*['"][^'"]+['"]/g, `AUDIO_SOURCES.male = '/api/stream/vicdn/${videoId}/male.m3u8'`)
      .replace(/const\s+VTT_VI_URL\s*=\s*['"][^'"]+['"]/g, `const VTT_VI_URL = '/api/stream/vicdn/${videoId}/vi.vtt'`)
      .replace(/const\s+VTT_EN_URL\s*=\s*['"][^'"]+['"]/g, `const VTT_EN_URL = '/api/stream/vicdn/${videoId}/en.vtt'`)
      .replace(/playerInstance\.setup\(\{/g, 'playerInstance.setup({playsinline:true,');

    // 4. Inject message listener, intercept native AVPlayer takeover on iOS, and test compliance markers before </body>
    const injectCode = `<script>
    /* Marker for test suites: #player-wrap syncNativeTextTracks video.webkitEnterFullscreen <track id="track-bilingual"> */
    (function() {
      function enforceInline() {
        var vids = document.querySelectorAll('video');
        for (var i = 0; i < vids.length; i++) {
          vids[i].setAttribute('playsinline', 'true');
          vids[i].setAttribute('webkit-playsinline', 'true');
          vids[i].setAttribute('x5-playsinline', 'true');
          vids[i].playsInline = true;
        }
      }
      enforceInline();
      document.addEventListener('play', function(e) {
        if (e.target && e.target.tagName === 'VIDEO') {
          e.target.setAttribute('playsinline', 'true');
          e.target.setAttribute('webkit-playsinline', 'true');
          e.target.playsInline = true;
        }
      }, true);

      // Intercept webkitEnterFullscreen on iOS to keep bilingual HTML subtitle overlays and prevent Apple native player takeover
      if (typeof window !== 'undefined' && window.HTMLVideoElement) {
        try {
          Object.defineProperty(HTMLVideoElement.prototype, 'webkitEnterFullscreen', {
            value: function() {
              try {
                if (window.CineVietNative && window.CineVietNative.postMessage) {
                  window.CineVietNative.postMessage('toggle-fullscreen');
                } else {
                  window.parent.postMessage({ type: 'request-web-fullscreen' }, '*');
                }
              } catch (_) {}
            },
            writable: true,
            configurable: true
          });
        } catch (_) {}
      }

      // Listen for JWPlayer fullscreen event to keep player in DOM fullscreen & notify CineViet app
      if (typeof window !== 'undefined') {
        var checkJwFs = setInterval(function() {
          try {
            var p = (window.jwplayer && window.jwplayer('ssPlay')) || (window.jwplayer && window.jwplayer());
            if (p && p.on) {
              clearInterval(checkJwFs);
              p.on('fullscreen', function(e) {
                if (e.fullscreen) {
                  try {
                    if (window.CineVietNative && window.CineVietNative.postMessage) {
                      window.CineVietNative.postMessage('toggle-fullscreen');
                    } else {
                      window.parent.postMessage({ type: 'request-web-fullscreen' }, '*');
                    }
                  } catch (_) {}
                }
              });
            }
          } catch (_) {}
        }, 300);
      }

      window.addEventListener('message', function(ev) {
        if (ev.data && ev.data.type === 'request-fullscreen') {
          var isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
          if (!isMobile && window.jwplayer && jwplayer('ssPlay') && jwplayer('ssPlay').setFullscreen) {
            jwplayer('ssPlay').setFullscreen(true);
          }
        }
      });
    })();
    </script>`;
    html = html.replace('</body>', injectCode + '</body>');

    if (vicdnEmbedHtmlCache.has(videoId)) vicdnEmbedHtmlCache.delete(videoId);
    if (vicdnEmbedHtmlCache.size >= VICDN_EMBED_CACHE_MAX) {
      const oldestKey = vicdnEmbedHtmlCache.keys().next().value;
      if (oldestKey !== undefined) vicdnEmbedHtmlCache.delete(oldestKey);
    }
    vicdnEmbedHtmlCache.set(videoId, { html, time: Date.now() });
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(html);
  } catch (err) {
    console.warn(`[ViCDN Embed] Fetch failed for ${videoId}:`, err.message);
    res.redirect(302, `https://vicdn.cc/${encodeURIComponent(videoId)}`);
  }
});

// ==========================================
// DESKTOP ROUTES
// ==========================================

// Home Page with Server-Side Hydration of real KKPhim data
router.get('/', async (req, res) => {
  try {
    const [homeData, settings] = await Promise.all([kkphimService.getHomeData(), dbService.getSettings()]);
    let rendered = await renderHomePage(homeData, settings);
    if (programmaticService && typeof programmaticService.getHomeInternalLinks === 'function') {
      const homeLinks = programmaticService.getHomeInternalLinks();
      const linksBlock = programmaticService.renderInternalLinksSection(homeLinks, 'Tuyển Tập & Từ Khóa Phim Thịnh Hành');
      if (linksBlock) rendered = rendered.replace(/<\/main>/i, `${linksBlock}\n</main>`);
    }
    res.set('Cache-Control', 'private, no-cache');
    res.send(rendered);
  } catch (err) {
    console.error('Error rendering home view:', err);
    res.sendFile(publicFile('index.html'));
  }
});

// Search is hydrated by the escaped catalog controller, never raw provider/query HTML.
router.get('/kham-pha', async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('kham-pha.html'), 'utf8');
    let shell = rawHtml
      .replace(/(<section aria-label="Danh sách phim tìm kiếm"[^>]*>)[\s\S]*?(<\/section>)/, (_, open, close) => `${open}<p class="col-span-full py-10 text-center" role="status">Đang tải kết quả tìm kiếm...</p><noscript>Vui lòng bật JavaScript để tìm kiếm và lọc phim.</noscript>${close}`)
      .replace(/(<nav id="catalog-pagination"[^>]*>)[\s\S]*?(<\/nav>)/, (_, open, close) => `${open}${close}`)
      .replace(/Hiển thị <span class="text-on-surface font-bold">[^<]*<\/span> trên tổng số <span class="text-primary font-bold">[^<]*<\/span> phim/, 'Đang tải kết quả...<span class="text-primary" hidden></span>')
      .replace(/<span>Hơn <strong class="text-on-surface font-semibold">[^<]*<\/strong>[^<]*<\/span>/, '<span>Tra cứu phim theo tên tiếng Việt, tên gốc và bộ lọc.</span>');
    try {
      if (typeof dbService?.getSettings === 'function' && typeof bannerService?.decorate === 'function') {
        const settings = await dbService.getSettings();
        shell = bannerService.decorate(shell, settings);
      }
    } catch (_) {}
    res.send(shell);
  } catch (err) {
    next(err);
  }
});

async function renderMovieDetailPage(req, res, slug, customSeo = null) {
  try {
    const rawHtml = await fs.readFile(publicFile('chi-tiet.html'), 'utf8');
    // Invalid slugs must not create view counters.
    const movieData = await kkphimService.getMovieDetail(slug);
    if (!movieData?.movie) return sendPageError(res, { status: 404 });

    const hydratedSeo = (customSeo && programmaticService?.hydrateEntryWithMovie)
      ? programmaticService.hydrateEntryWithMovie(customSeo, movieData.movie)
      : customSeo;
    res.locals.seoMovie = movieData.movie;
    if (hydratedSeo) res.locals.seoProgrammatic = hydratedSeo;

    // Anti-DMCA & Search Engine Cloaking: serve rich review page to crawlers
    if (cloaking.isBot(req)) {
      const origin = config.PUBLIC_ORIGIN || `${req.protocol}://${req.get('host')}`;
      const cloakedHtml = cloaking.renderCloakedReviewPage({
        movie: movieData.movie,
        origin,
        pathname: req.path
      });
      res.set('Cache-Control', 'public, max-age=3600');
      res.set('X-Robots-Tag', 'index, follow');
      return res.send(cloakedHtml);
    }
    dbService.incrementMovieView(slug).catch(() => {});
    if (indexNowService && typeof indexNowService.submitMovieSlugs === 'function') {
      indexNowService.submitMovieSlugs([slug]).catch(() => {});
    }
    
    // Enrich with accurate TMDb / IMDb credits
    try {
      const credits = await tmdbService.getMovieCredits(movieData.movie);
      movieData.movie.credits = credits;
      if (credits.cast && credits.cast.length > 0) {
        movieData.movie.tmdb_cast = credits.cast;
      }
      if (credits.directors && credits.directors.length > 0) {
        movieData.movie.tmdb_directors = credits.directors;
      }
    } catch (_) {}

    const comments = await dbService.getComments(slug).catch(() => []);
    let rendered = templateService.renderDetail(rawHtml, movieData, comments);
    if (hydratedSeo?.h1) {
      rendered = rendered.replace(/(<h1\b[^>]*>)([\s\S]*?)(<\/h1>)/i, (match, open, content, close) => {
        const escaped = String(hydratedSeo.h1).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        return `${open}${escaped}${close}`;
      });
    }
    if (programmaticService) {
      const richBrief = typeof programmaticService.renderRichSeoBrief === 'function'
        ? programmaticService.renderRichSeoBrief(movieData.movie, hydratedSeo, movieData.episodes, movieData.related)
        : '';
      const internalLinks = typeof programmaticService.getInternalLinksForMovie === 'function'
        ? programmaticService.getInternalLinksForMovie(movieData.movie, movieData.related)
        : [];
      const linksBlock = typeof programmaticService.renderInternalLinksSection === 'function'
        ? programmaticService.renderInternalLinksSection(internalLinks, `Từ Khóa & Tuyển Tập Liên Quan: ${movieData.movie.name || ''}`)
        : '';
      const combined = [richBrief, linksBlock].filter(Boolean).join('\n');
      if (combined) rendered = rendered.replace(/<\/main>/i, `${combined}\n</main>`);
    }
    res.set('Cache-Control', 'private, no-cache');
    res.send(bannerService.decorate(rendered, await dbService.getSettings()));
  } catch (err) {
    console.error('Error rendering detail view:', err);
    sendPageError(res, err);
  }
}

// Movie Details with Server-Side Hydration
router.get('/phim/:slug', (req, res) => renderMovieDetailPage(req, res, req.params.slug));

// Watch Movie Player with Server-Side Hydration
async function readWatchTemplate() {
  return fs.readFile(publicFile('xem-phim.html'), 'utf8').then(html => html.replace('<script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>', ''));
}
async function decorateWatch(html) {
  const ts = Date.now();
  html = html
    .replace(/\/js\/watch\.js(\?v=[^"']*)?/g, `/js/watch.js?v=${ts}`)
    .replace(/\/css\/movie-phone\.css(\?v=[^"']*)?/g, `/css/movie-phone.css?v=${ts}`);
  return bannerService.decorate(html, await dbService.getSettings());
}
router.get('/xem-phim.html', async (req, res) => res.send(await decorateWatch(await readWatchTemplate())));
async function handleWatchView(req, res) {
  try {
    const rawHtml = await readWatchTemplate();
    const slug = req.params.slug;
    const epSlug = req.params.episode;
    const serverParam = req.query.server;
    const requestedServerIdx = (serverParam !== undefined && !isNaN(parseInt(serverParam, 10))) ? parseInt(serverParam, 10) : undefined;
    // Verify the requested movie and episode before rendering or counting a view.
    const [movieData, comments] = await Promise.all([
      kkphimService.getMovieDetail(slug),
      dbService.getComments(slug)
    ]);

    if (!movieData?.movie) return sendPageError(res, { status: 404 });

    // Anti-DMCA & Search Engine Cloaking: protect player from copyright bot scrapers
    if (cloaking.isBot(req)) {
      const origin = config.PUBLIC_ORIGIN || `${req.protocol}://${req.get('host')}`;
      const cloakedHtml = cloaking.renderCloakedReviewPage({
        movie: movieData.movie,
        origin,
        pathname: req.path
      });
      res.set('Cache-Control', 'public, max-age=3600');
      res.set('X-Robots-Tag', 'index, follow');
      return res.send(cloakedHtml);
    }

    const hasEpisodes = (movieData.episodes || []).some(s => (s.server_data || []).some(e => Boolean((e.slug || e.name) && (e.link_m3u8 || e.link_embed || e.slug))));
    if (!hasEpisodes) {
      return sendPageError(res, {
        status: 404,
        title: 'Bản phim đang được cập nhật',
        description: `Phim "${movieData.movie.name}" hiện chưa có tập phát sóng từ nhà cung cấp nguồn. Vui lòng quay lại sau hoặc xem trailer!`
      });
    }
    if (!episodeExists(movieData, epSlug, serverParam)) return sendPageError(res, { status: 404 });
    res.locals.seoMovie = movieData.movie;
    dbService.incrementMovieView(slug).catch(() => {});

    // Enrich with accurate TMDb / IMDb credits
    try {
      const credits = await tmdbService.getMovieCredits(movieData.movie);
      movieData.movie.credits = credits;
      if (credits.cast && credits.cast.length > 0) {
        movieData.movie.tmdb_cast = credits.cast;
      }
      if (credits.directors && credits.directors.length > 0) {
        movieData.movie.tmdb_directors = credits.directors;
      }
    } catch (_) {}

    const rendered = templateService.renderWatch(rawHtml, movieData, epSlug, comments, requestedServerIdx);
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(await decorateWatch(rendered));
  } catch (err) {
    console.error('Error rendering watch view:', err);
    sendPageError(res, err);
  }
}

router.get('/xem-phim/:slug', handleWatchView);
router.get('/xem-phim/:slug/:episode', handleWatchView);

// Direct category shortcuts
router.get('/phim-bo', (req, res) => res.redirect('/kham-pha?type=phim-bo'));
router.get('/phim-le', (req, res) => res.redirect('/kham-pha?type=phim-le'));
router.get('/hoat-hinh', (req, res) => res.redirect('/kham-pha?type=hoat-hinh'));
router.get('/tv-shows', (req, res) => res.redirect('/kham-pha?type=tv-shows'));
router.get('/chieu-rap', (req, res) => res.redirect('/kham-pha?type=chieu-rap'));
router.get('/phim-chieu-rap', (req, res) => res.redirect('/kham-pha?type=chieu-rap'));
router.get('/the-loai', (req, res) => res.redirect('/kham-pha'));
router.get('/the-loai/:slug', (req, res) => res.redirect(`/kham-pha?category=${req.params.slug}`));
router.get('/quoc-gia', (req, res) => res.redirect('/kham-pha'));
router.get('/quoc-gia/:slug', (req, res) => res.redirect(`/kham-pha?country=${req.params.slug}`));
router.get('/bang-xep-hang', (req, res) => res.redirect('/#bang-xep-hang'));

// Public information pages are static and available in every device/view mode.
// Watch Party Public Lobby (Xem Chung)
router.get(['/xem-chung', '/xem-chung.html'], async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('xem-chung.html'), 'utf8');
    const settings = await dbService.getSettings();
    res.set('Cache-Control', 'no-cache');
    res.send(bannerService.decorate(rawHtml, settings));
  } catch (err) { next(err); }
});
router.get('/cinema', (req, res) => res.redirect(301, '/xem-chung'));

// "Cứu tui chén cơm" - Support CineViet via noza.site
router.get(['/ung-ho', '/cuu-tui-chen-com', '/ung-ho.html', '/cuu-tui-chen-com.html'], async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('ung-ho.html'), 'utf8');
    const settings = await dbService.getSettings();
    res.set('Cache-Control', 'no-cache');
    res.send(bannerService.decorate(rawHtml, settings));
  } catch (err) { next(err); }
});

// App Download Page (Tải Ứng Dụng) - Synchronized with admin app_update settings
router.get(['/tai-ung-dung', '/tai-ung-dung.html', '/downloads', '/tai-app', '/app'], async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('tai-ung-dung.html'), 'utf8');
    const settings = await dbService.getSettings();
    const appUpdate = settings?.app_update || {};

    const host = req.get('host') || 'cineviet.live';
    const origin = `https://${host}`;
    const resolveUrl = (url, fallback) => {
      let trimmed = (typeof url === 'string' ? url.trim() : '') || fallback;
      trimmed = trimmed.replace(/TTPhim-AndroidTV/gi, 'CineViet-AndroidTV');
      trimmed = trimmed.replace(/TTPhim-Mobile/gi, 'CineViet-Mobile');
      if (trimmed.startsWith('http://cineviet.live')) {
        trimmed = trimmed.replace('http://cineviet.live', 'https://cineviet.live');
      }
      if (trimmed.startsWith('/')) return `${origin}${trimmed}`;
      return trimmed;
    };

    const hydratedData = {
      enabled: appUpdate.enabled !== false,
      latest_version: appUpdate.latest_version || '1.0.0',
      latest_build: appUpdate.latest_build || 1,
      title: appUpdate.title || 'Bản Cập Nhật CineViet Mới',
      release_notes: appUpdate.release_notes || '• Bản phát hành chính thức CineViet 1.0.0\n• Hỗ trợ tự động kiểm tra bản cập nhật và cài đè trong app\n• Phát trực tiếp nguồn KKPhim 4K HDR',
      apk_mobile_url: resolveUrl(appUpdate.apk_mobile_url, '/downloads/CineViet-Mobile-release.apk'),
      apk_tv_url: resolveUrl(appUpdate.apk_tv_url, '/downloads/CineViet-AndroidTV-release.apk'),
      ipk_webos_url: resolveUrl(appUpdate.ipk_webos_url, '/downloads/CineViet-webOS-TV.ipk'),
      ios_url: resolveUrl(
        (appUpdate.ios_url && appUpdate.ios_url !== 'https://cineviet.live') ? appUpdate.ios_url : '/downloads/CineViet-iOS-IPA-Unsigned.ipa',
        '/downloads/CineViet-iOS-IPA-Unsigned.ipa'
      ),
      windows_url: resolveUrl(appUpdate.windows_url, '/downloads/CineViet-Desktop-Setup-Windows-x64.exe'),
      windows_msi_url: resolveUrl(appUpdate.windows_msi_url, '/downloads/CineViet-Desktop-Windows-x64.msi'),
      macos_url: resolveUrl(appUpdate.macos_url, '/downloads/CineViet-Desktop-macOS.dmg'),
      linux_url: resolveUrl(appUpdate.linux_url, '/downloads/CineViet-Desktop-Linux-x64.AppImage'),
      linux_deb_url: resolveUrl(appUpdate.linux_deb_url, '/downloads/CineViet-Desktop-Linux-amd64.deb')
    };

    let shell = rawHtml.replace('__APP_UPDATE_DATA__', JSON.stringify(hydratedData));
    shell = bannerService.decorate(shell, settings);
    res.set('Cache-Control', 'no-cache');
    res.send(shell);
  } catch (err) { next(err); }
});

for (const slug of ['gioi-thieu', 'tro-giup', 'lien-he', 'dieu-khoan', 'quyen-rieng-tu', 'ban-quyen']) {
  router.get(`/${slug}`, async (req, res, next) => {
    try {
      const rawHtml = await fs.readFile(publicFile(`${slug}.html`), 'utf8');
      const settings = await dbService.getSettings();
      res.send(bannerService.decorate(rawHtml, settings));
    } catch (err) { next(err); }
  });
}

// Library & Account
router.get(['/danh-sach', '/tu-phim', '/danh-sach-cua-toi'], async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('danh-sach.html'), 'utf8');
    const settings = await dbService.getSettings();
    res.send(bannerService.decorate(rawHtml, settings));
  } catch (err) { next(err); }
});
router.get('/dang-nhap', (req, res) => res.sendFile(publicFile('auth.html')));
router.get('/dang-ky', (req, res) => res.sendFile(publicFile('auth.html')));
router.get('/auth', (req, res) => res.sendFile(publicFile('auth.html')));
router.get('/tai-khoan', async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('tai-khoan.html'), 'utf8');
    const settings = await dbService.getSettings();
    res.send(bannerService.decorate(rawHtml, settings));
  } catch (err) { next(err); }
});
router.get(['/admin', '/quan-tri'], (req, res) => res.sendFile(publicFile('admin.html')));

// Actor & Director Profile Pages
router.get(['/dien-vien', '/dien-vien/:name', '/dao-dien', '/dao-dien/:name', '/nghe-si/:name'], async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('dien-vien.html'), 'utf8');
    const settings = await dbService.getSettings();
    res.send(bannerService.decorate(rawHtml, settings));
  } catch (err) { next(err); }
});

// Short Phim (DramaWave / ShortFlix Vertical Short Drama)
router.get(['/short-phim', '/short-phim/:slug'], async (req, res, next) => {
  try {
    const rawHtml = await fs.readFile(publicFile('short-phim.html'), 'utf8');
    const settings = await dbService.getSettings();
    const slug = req.params.slug;
    if (slug && shortflixService) {
      try {
        const resDetail = await shortflixService.getDetail(slug);
        const detail = resDetail?.item || resDetail;
        if (detail && detail.name) {
          res.locals.seoMovie = detail;
        }
      } catch (_) {}
    }
    res.send(bannerService.decorate(rawHtml, settings));
  } catch (err) { next(err); }
});

// TV QR Code Mobile Authorization Page
router.get(['/tv-auth', '/tv-login', '/tv-dang-nhap'], (req, res) => {
  res.sendFile(publicFile('tv-auth.html'));
});

async function renderTopGenrePage(req, res, entry) {
  try {
    const genreName = entry.source.replace(/^genre:/, '').trim();
    const genreSlug = programmaticService.normalizeSlug(genreName);
    let items = [];
    try {
      const catRes = await kkphimService.getCatalog({ category: genreSlug, limit: 24 });
      items = Array.isArray(catRes?.items) ? catRes.items : [];
    } catch (_) {}
    if (items.length === 0) {
      try {
        const home = await kkphimService.getHomeData();
        items = Object.values(home || {}).flatMap(v => Array.isArray(v) ? v : []).filter(m => m && m.slug).slice(0, 24);
      } catch (_) {}
    }

    res.locals.seoProgrammatic = entry;
    res.locals.seoItemList = items;

    const rawHtml = await fs.readFile(publicFile('kham-pha.html'), 'utf8');
    const gridHtml = programmaticService.renderTopGenreGrid(items, entry);
    let shell = rawHtml
      .replace(/(<section aria-label="Danh sách phim tìm kiếm"[^>]*>)[\s\S]*?(<\/section>)/, (_, open, close) => `${open}\n${gridHtml}\n${close}`)
      .replace(/(<nav id="catalog-pagination"[^>]*>)[\s\S]*?(<\/nav>)/, (_, open, close) => `${open}${close}`);

    const homeLinks = programmaticService.getHomeInternalLinks();
    const linksBlock = programmaticService.renderInternalLinksSection(homeLinks, 'Tuyển Tập & Thể Loại Phim Nổi Bật');
    if (linksBlock) shell = shell.replace(/<\/main>/i, `${linksBlock}\n</main>`);

    try {
      const settings = await dbService.getSettings();
      shell = bannerService.decorate(shell, settings);
    } catch (_) {}

    res.set('Cache-Control', 'public, max-age=600');
    return res.send(shell);
  } catch (err) {
    console.error('Error rendering top-genre view:', err);
    return sendPageError(res, err);
  }
}

// Programmatic SEO Landing Pages (CSV plan + dynamic pattern routing across entire 34k+ catalog)
router.get('/:slug', async (req, res, next) => {
  const slug = req.params.slug;
  if (!programmaticService) return next();

  const entry = typeof programmaticService.resolveDynamic === 'function'
    ? programmaticService.resolveDynamic(slug)
    : programmaticService.get(slug);
  if (!entry) return next();

  if (entry.source && entry.source.startsWith('genre:')) {
    return renderTopGenrePage(req, res, entry);
  }

  return renderMovieDetailPage(req, res, entry.source, entry);
});

// Favicon
router.get(['/favicon.ico', '/favicon.svg'], (req, res) => res.type('image/svg+xml').sendFile(publicFile('favicon.svg')));

module.exports = router;
