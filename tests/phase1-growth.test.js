'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const seo = require('../src/services/seoService');
const hlsProxy = require('../src/services/hlsProxyService');

test('seoService handles Short Drama detail pages with proper VideoObject Schema', () => {
  const mockReq = {
    path: '/short-phim/test-short-drama',
    query: {}
  };
  const mockShort = {
    slug: 'test-short-drama',
    name: 'Long Tiếng Công Chúa Nhỏ',
    content: 'Phim ngắn drama hào môn thế gia hấp dẫn.',
    thumb_url: 'https://cdn.test/thumb.jpg',
    poster_url: 'https://cdn.test/poster.jpg'
  };

  const meta = seo.metadata(mockReq, mockShort, 'https://cineviet.live');
  assert.equal(meta.detail, true);
  assert.ok(meta.title.includes('Long Tiếng Công Chúa Nhỏ'));
  assert.ok(meta.title.includes('Phim Ngắn Dọc'));
  assert.equal(meta.canonical, 'https://cineviet.live/short-phim/test-short-drama');

  const jsonLd = seo.buildJsonLd(meta);
  assert.ok(jsonLd);
  assert.ok(jsonLd.video);
  assert.equal(jsonLd.video['@type'], 'VideoObject');
  assert.ok(jsonLd.video.name.includes('Long Tiếng Công Chúa Nhỏ'));
  assert.equal(jsonLd.video.contentUrl, 'https://cineviet.live/short-phim/test-short-drama');
});

test('hlsProxyService validates safe URLs and blocks SSRF / internal hosts', () => {
  assert.equal(hlsProxy.isAllowedUrl('https://vip.opstream16.com/segment/1.ts'), true);
  assert.equal(hlsProxy.isAllowedUrl('http://cdn.phim1280.tv/chunk-0.ts'), true);

  // SSRF blocks
  assert.equal(hlsProxy.isAllowedUrl('http://localhost:3000/api'), false);
  assert.equal(hlsProxy.isAllowedUrl('http://127.0.0.1/admin'), false);
  assert.equal(hlsProxy.isAllowedUrl('http://10.0.0.1/status'), false);
  assert.equal(hlsProxy.isAllowedUrl('http://192.168.1.1/router'), false);
  assert.equal(hlsProxy.isAllowedUrl('ftp://example.com/file'), false);
});

test('hlsProxyService rewrites m3u8 playlist URLs to proxy endpoints', () => {
  const sampleM3u8 = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:10
#EXTINF:10.0,
seg1.ts
#EXTINF:10.0,
https://cdn.test/seg2.ts
#EXT-X-KEY:METHOD=AES-128,URI="key.key"
`;

  const rewritten = hlsProxy.rewritePlaylist(sampleM3u8, 'https://cdn.test/playlist.m3u8');
  assert.ok(rewritten.includes('/api/stream/proxy?url='));
  assert.ok(rewritten.includes(encodeURIComponent('https://cdn.test/seg1.ts')));
  assert.ok(rewritten.includes(encodeURIComponent('https://cdn.test/seg2.ts')));
  assert.ok(rewritten.includes(encodeURIComponent('https://cdn.test/key.key')));
});
