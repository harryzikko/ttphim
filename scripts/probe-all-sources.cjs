'use strict';

const fetchWithTiming = async (name, url, headers = {}) => {
  const start = Date.now();
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
    const ms = Date.now() - start;
    const ok = res.status >= 200 && res.status < 400;
    let snippet = '';
    try {
      const text = await res.text();
      snippet = text.slice(0, 100).replace(/\s+/g, ' ');
    } catch (_) {}
    return { name, url, status: res.status, ok, ms, snippet };
  } catch (err) {
    return { name, url, status: 'ERROR', ok: false, ms: Date.now() - start, error: err.message };
  }
};

(async () => {
  const tests = [
    ['KKPhim API', 'https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=1'],
    ['NguonC (.com) API', 'https://phim.nguonc.com/api/films/phim-moi-cap-nhat?page=1'],
    ['NguonC (.cc) API', 'https://phim.nguonc.cc/api/films/phim-moi-cap-nhat?page=1'],
    ['ViCDN API', 'https://vicdn.cc/api/update/1', { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }],
    ['VODPhim (xink.pro)', 'https://api.xink.pro/api/content/phim-moi-cap-nhat/page/1?limit=1', { 'Origin': 'https://vodphim.com', 'Referer': 'https://vodphim.com/' }],
    ['OPhim (ophim1.com)', 'https://ophim1.com/danh-sach/phim-moi-cap-nhat?page=1'],
    ['OPhim (ophim17.cc)', 'https://ophim17.cc/danh-sach/phim-moi-cap-nhat?page=1'],
    ['Shortflix CDN / Catalog', 'https://cineviet.live/api/shortflix/catalog?limit=5']
  ];
  const results = await Promise.all(tests.map(([n, u, h]) => fetchWithTiming(n, u, h)));
  console.log(JSON.stringify(results, null, 2));
})();
