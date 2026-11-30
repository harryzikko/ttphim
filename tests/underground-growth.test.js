'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const cloaking = require('../src/services/cloakingService');
const streamSecurity = require('../src/services/streamSecurityService');
const hlsProxy = require('../src/services/hlsProxyService');
const socialDistributor = require('../src/services/socialDistributorService');

test('cloakingService detects search crawlers and copyright inspectors accurately', () => {
  // Search engines
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } }), true);
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)' } }), true);
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)' } }), true);

  // Copyright / DMCA bots
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'MarkMonitor AntiPiracy Crawler 2.0' } }), true);
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'DMCA-Scan-Agent/1.0' } }), true);

  // Real users
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' } }), false);
  assert.equal(cloaking.isBot({ headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36' } }), false);
});

test('cloakingService renders high-authority review page with zero player embeds or m3u8 leaks', () => {
  const mockMovie = {
    name: 'Sát Thủ Vô Cùng Cực',
    origin_name: 'Hitman: Agent Jun',
    year: 2026,
    content: 'Một cựu sát thủ tài ba mơ ước trở thành họa sĩ truyện tranh webtoon.',
    poster_url: 'https://cdn.test/poster.jpg'
  };

  const html = cloaking.renderCloakedReviewPage({
    movie: mockMovie,
    origin: 'https://cineviet.live',
    pathname: '/phim/sat-thu-vo-cung-cuc'
  });

  assert.ok(html.includes('Hitman: Agent Jun'));
  assert.ok(html.includes('Sát Thủ Vô Cùng Cực'));
  assert.ok(html.includes('Thông Tin Tác Phẩm & Đội Ngũ Sản Xuất'));
  assert.ok(html.includes('"@type": "Article"'));

  // Ensure NO streaming player leaks
  assert.equal(html.includes('<video'), false);
  assert.equal(html.includes('.m3u8'), false);
  assert.equal(html.includes('hls.js'), false);
  assert.equal(html.includes('iframe'), false);
});

test('streamSecurityService enforces HMAC and blocks unauthorized external scrapers', () => {
  const target = 'https://cdn.test/video/seg1.ts';
  const clientIp = '14.232.100.5';

  // 1. Unsigned request from competitor site -> BLOCKED (false)
  const externalReq = {
    query: {},
    headers: {
      referer: 'https://phim-lau-doi-thu.xyz/xem-phim',
      origin: 'https://phim-lau-doi-thu.xyz',
      host: 'phim-lau-doi-thu.xyz'
    },
    ip: clientIp
  };
  assert.equal(streamSecurity.verifyStreamRequest(externalReq, target), false);

  // 2. Request from CineViet official domain -> ALLOWED (true)
  const internalReq = {
    query: {},
    headers: {
      referer: 'https://cineviet.live/xem-phim/test',
      origin: 'https://cineviet.live',
      host: 'cineviet.live'
    },
    ip: clientIp
  };
  assert.equal(streamSecurity.verifyStreamRequest(internalReq, target), true);

  // 3. Signed request with HMAC token -> ALLOWED (true)
  const { exp, sig } = streamSecurity.signStreamUrl(target, clientIp, 120);
  const signedReq = {
    query: { exp, sig },
    headers: {
      referer: 'https://any-external-app.com',
      'x-forwarded-for': clientIp
    },
    ip: clientIp
  };
  assert.equal(streamSecurity.verifyStreamRequest(signedReq, target), true);
});

test('hlsProxyService generates spoofed headers for external CDN bypass', () => {
  const nguoncHeaders = hlsProxy.getSpoofedHeaders('https://s1.phim1280.tv/2026/test.ts');
  assert.equal(nguoncHeaders.Referer, 'https://phim.nguonc.com/');
  assert.equal(nguoncHeaders.Origin, 'https://phim.nguonc.com');

  const vicdnHeaders = hlsProxy.getSpoofedHeaders('https://cdn.vicdn.cc/hls/test.m3u8');
  assert.equal(vicdnHeaders.Referer, 'https://vicdn.cc/');
  assert.equal(vicdnHeaders.Origin, 'https://vicdn.cc');

  const motchillHeaders = hlsProxy.getSpoofedHeaders('https://cdn.motchill.tv/stream/1.ts');
  assert.equal(motchillHeaders.Referer, 'https://motchill.tv/');
});

test('socialDistributorService generates viral comment templates with valid links', () => {
  const comments = socialDistributor.generateViralCommentPayloads({
    title: 'Hôn Ước Bẫy CEO',
    slug: 'hon-uoc-bay-ceo',
    isShort: true
  });

  assert.ok(Array.isArray(comments));
  assert.ok(comments.length >= 3);
  assert.ok(comments[0].includes('https://cineviet.live/short-phim/hon-uoc-bay-ceo'));
});
