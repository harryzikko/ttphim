'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const indexNowService = require('../src/services/indexNowService');
const streamHealth = require('../src/services/streamHealthService');

test('IndexNowService expands URLs correctly and supports catalog batching', async () => {
  const slugs = ['nguoi-tinh-cua-tu-than', 'chien-binh-bao-den'];
  const movieUrls = indexNowService.expandMovieUrls(slugs);

  assert.ok(movieUrls.length >= 10);
  assert.ok(movieUrls.includes('https://cineviet.live/phim/nguoi-tinh-cua-tu-than'));
  assert.ok(movieUrls.includes('https://cineviet.live/nguoi-tinh-cua-tu-than-vietsub'));
  assert.ok(movieUrls.includes('https://cineviet.live/nguoi-tinh-cua-tu-than-thuyet-minh'));

  const shortUrls = indexNowService.expandShortflixUrls(['long-tiengcong-chua-nho-nha-ong-trum']);
  assert.equal(shortUrls.length, 1);
  assert.equal(shortUrls[0], 'https://cineviet.live/short-phim/long-tiengcong-chua-nho-nha-ong-trum');

  // Test submitUrls with mocked fetch
  const originalFetch = global.fetch;
  try {
    let calledPayload = null;
    global.fetch = async (url, opts) => {
      calledPayload = JSON.parse(opts.body);
      return { status: 200, ok: true };
    };

    const res = await indexNowService.submitUrls(['https://cineviet.live/phim/test-1', 'https://cineviet.live/phim/test-2'], { force: true });
    assert.equal(res.submitted, 2);
    assert.equal(res.indexnow_status, 200);
    assert.equal(calledPayload.host, 'cineviet.live');
    assert.equal(calledPayload.key, 'c4b189a6230f4e1981d9f485e921d7bf');
  } finally {
    global.fetch = originalFetch;
  }
});

test('StreamHealthService probes stream URLs and sorts healthy servers first', async () => {
  const originalFetch = global.fetch;
  try {
    global.fetch = async (url) => {
      if (url.includes('dead-server')) {
        throw new Error('Connection refused');
      }
      return {
        status: 200,
        text: async () => '#EXTM3U\n#EXT-X-VERSION:3\n#EXTINF:10.0,\nseg1.ts\n'
      };
    };

    const goodProbe = await streamHealth.probeStream('https://cdn.test/good-server/index.m3u8');
    assert.equal(goodProbe.healthy, true);
    assert.equal(goodProbe.status, 200);

    const badProbe = await streamHealth.probeStream('https://cdn.test/dead-server/index.m3u8');
    assert.equal(badProbe.healthy, false);

    const servers = [
      { server_name: 'Dead Server', link_m3u8: 'https://cdn.test/dead-server/index.m3u8' },
      { server_name: 'Healthy Fast Server', link_m3u8: 'https://cdn.test/good-server/index.m3u8' }
    ];

    const sorted = await streamHealth.sortServersByHealth(servers);
    assert.equal(sorted[0].server_name, 'Healthy Fast Server');
    assert.equal(sorted[1].server_name, 'Dead Server');
  } finally {
    global.fetch = originalFetch;
  }
});

test('watch.js handles stream errors with automatic fallback to next available candidate server', async () => {
  const watchJs = fs.readFileSync(path.join(__dirname, '../public/js/watch.js'), 'utf8');

  // Check that offerRecovery contains auto-fallback logic
  assert.ok(watchJs.includes('candidates.length > 0'));
  assert.ok(watchJs.includes('nextOpt = candidates[0]'));
  assert.ok(watchJs.includes('activeServerIndex = nextOpt.serverIndex'));
  assert.ok(watchJs.includes('useEmbed = nextOpt.engine === \'embed\''));
});

test('make-viral-clip.cjs script resolves arguments and exports vertical formatting filter', async () => {
  const scriptContent = fs.readFileSync(path.join(__dirname, '../scripts/make-viral-clip.cjs'), 'utf8');
  assert.ok(scriptContent.includes('parseArgs'));
  assert.ok(scriptContent.includes('scale=1080:1920'));
  assert.ok(scriptContent.includes('boxblur=20:10'));
  assert.ok(scriptContent.includes('Xem trọn bộ tại CineViet.live'));
});

test('AutoClipService tracks clipping history and manages background scheduler', async () => {
  const autoClip = require('../src/services/autoClipService');
  const testSlug = 'unit-test-sample-clip-' + Date.now();

  assert.equal(autoClip.isClipped(testSlug), false);

  autoClip.recordClip({
    slug: testSlug,
    type: 'short',
    title: 'Unit Test Clip',
    file: '/tmp/test.mp4',
    url: 'https://cineviet.live/clips/test.mp4',
    telegramMsgId: 99999
  });

  assert.equal(autoClip.isClipped(testSlug), true);

  // Test scheduler start and stop
  autoClip.startScheduler({ intervalMinutes: 999, initialDelayMinutes: 999 });
  assert.ok(autoClip.timer !== null);
  autoClip.stopScheduler();
  assert.equal(autoClip.timer, null);
});
