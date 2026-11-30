const INDEXNOW_KEY = process.env.INDEXNOW_KEY || 'c4b189a6230f4e1981d9f485e921d7bf';
const HOST = 'cineviet.live';
const ORIGIN = `https://${HOST}`;

class IndexNowService {
  constructor() {
    this.pushedAt = new Map();
    this.maxTracked = 10000;
    this.cooldownMs = 12 * 60 * 60 * 1000;
  }

  expandMovieUrls(slugs = []) {
    const urls = [];
    const seen = new Set();
    for (const raw of slugs) {
      const slug = String(raw || '').trim().toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      const variants = [
        `${ORIGIN}/phim/${slug}`,
        `${ORIGIN}/${slug}-vietsub`,
        `${ORIGIN}/${slug}-tap-moi-nhat`,
        `${ORIGIN}/${slug}-thuyet-minh`,
        `${ORIGIN}/phim-giong-${slug}`
      ];
      for (const u of variants) {
        if (!seen.has(u)) {
          seen.add(u);
          urls.push(u);
        }
      }
    }
    return urls;
  }

  async submitUrls(rawUrls = [], { force = false } = {}) {
    const now = Date.now();
    const urlList = [];
    for (const u of rawUrls) {
      if (typeof u !== 'string' || !u.startsWith(ORIGIN + '/')) continue;
      if (!force) {
        const last = this.pushedAt.get(u);
        if (last && now - last < this.cooldownMs) continue;
      }
      urlList.push(u);
    }

    if (urlList.length === 0) {
      return { submitted: 0, status: 200, skipped: rawUrls.length };
    }

    const batch = urlList.slice(0, 9500);
    const payload = {
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: `${ORIGIN}/${INDEXNOW_KEY}.txt`,
      urlList: batch
    };

    let primaryStatus = 0;
    let bingStatus = 0;

    try {
      const res = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      primaryStatus = res.status;
    } catch (_) {}

    try {
      const bRes = await fetch('https://www.bing.com/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      bingStatus = bRes.status;
    } catch (_) {}

    if (primaryStatus === 200 || primaryStatus === 202 || bingStatus === 200 || bingStatus === 202) {
      for (const u of batch) {
        if (this.pushedAt.size >= this.maxTracked) {
          const oldest = this.pushedAt.keys().next().value;
          if (oldest) this.pushedAt.delete(oldest);
        }
        this.pushedAt.set(u, now);
      }
    }

    return {
      submitted: batch.length,
      indexnow_status: primaryStatus,
      bing_status: bingStatus
    };
  }

  expandShortflixUrls(slugs = []) {
    const urls = [];
    const seen = new Set();
    for (const raw of slugs) {
      const slug = String(raw || '').trim().toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      const u = `${ORIGIN}/short-phim/${slug}`;
      if (!seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
    return urls;
  }

  async submitCatalogBatch({ limit = 1000, force = false, includeShorts = true } = {}) {
    const collectedUrls = [
      `${ORIGIN}/`,
      `${ORIGIN}/kham-pha`,
      `${ORIGIN}/short-phim`,
      `${ORIGIN}/tai-ung-dung`
    ];

    try {
      const kkphimService = require('./kkphimService');
      const home = typeof kkphimService.getHomeData === 'function' ? await kkphimService.getHomeData() : await kkphimService.getHome?.();
      const items = Array.isArray(home?.items) ? home.items : (Array.isArray(home?.data?.items) ? home.data.items : (Array.isArray(home?.latest) ? home.latest : []));
      const slugs = items.slice(0, Math.min(200, limit)).map(i => i.slug).filter(Boolean);
      collectedUrls.push(...this.expandMovieUrls(slugs));
    } catch (_) {}

    if (includeShorts) {
      try {
        const shortflixService = require('./shortflixService');
        const shortCat = await shortflixService.getCatalog({ limit: 100 });
        const shortSlugs = (shortCat?.items || []).map(i => i.slug).filter(Boolean);
        collectedUrls.push(...this.expandShortflixUrls(shortSlugs));
      } catch (_) {}
    }

    try {
      const programmaticService = require('./programmaticService');
      const progRoutes = typeof programmaticService.getAllRoutes === 'function'
        ? programmaticService.getAllRoutes()
        : [];
      if (Array.isArray(progRoutes) && progRoutes.length > 0) {
        const progUrls = progRoutes.slice(0, Math.max(100, limit - collectedUrls.length))
          .map(r => `${ORIGIN}${r.startsWith('/') ? '' : '/'}${r}`);
        collectedUrls.push(...progUrls);
      }
    } catch (_) {}

    const uniqueUrls = [...new Set(collectedUrls)].slice(0, limit);
    return this.submitUrls(uniqueUrls, { force });
  }

  startScheduler(intervalMs = 4 * 3600 * 1000) {
    if (this._timer) return;
    this._timer = setInterval(() => {
      this.submitCatalogBatch({ limit: 500 }).catch(() => {});
    }, intervalMs);
    this._timer.unref?.();
  }

  stopScheduler() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  async submitMovieSlugs(slugs = [], options = {}) {
    const urls = this.expandMovieUrls(slugs);
    return this.submitUrls(urls, options);
  }
}

module.exports = new IndexNowService();
