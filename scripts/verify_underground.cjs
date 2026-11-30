'use strict';

const dns = require('node:dns');
try { dns.setDefaultResultOrder('ipv4first'); } catch (_) {}

(async () => {
  // 1. Test Cloaking: Simulated Googlebot
  const botRes = await fetch('https://cineviet.live/phim/mot-nang-va-mot-chang', {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }
  });
  const botHtml = await botRes.text();
  console.log("GOOGLEBOT SEES ARTICLE:", botHtml.includes('@type": "Article"'));
  console.log("GOOGLEBOT SEES NO PLAYER:", !botHtml.includes('watch.js') && !botHtml.includes('<video') && !botHtml.includes('.m3u8'));

  // 2. Test Real User (iPhone)
  const userRes = await fetch('https://cineviet.live/phim/mot-nang-va-mot-chang', {
    headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }
  });
  const userHtml = await userRes.text();
  console.log("REGULAR USER SEES DETAIL UI:", userHtml.includes('chi-tiet') || userHtml.includes('xem-ngay') || userHtml.includes('movie-detail'));

  // 3. Test Stream Security: Unauthorized hotlink from third-party competitor site
  const unauthorizedRes = await fetch('https://cineviet.live/api/stream/proxy?url=https%3A%2F%2Fcdn.test%2Fchunk.ts', {
    headers: { 'Referer': 'https://competitor-movie-site.com/watch' }
  });
  console.log("UNAUTHORIZED HOTLINK STATUS (Expected 403):", unauthorizedRes.status);
})();
