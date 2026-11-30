'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const distributor = require('../src/services/socialDistributorService');

test('socialDistributorService formats watch URLs correctly', () => {
  const shortUrl = distributor.getWatchUrl('chuyen-bay-danh-mat-50-nam', true);
  assert.equal(shortUrl, 'https://cineviet.live/short-phim/chuyen-bay-danh-mat-50-nam');

  const movieUrl = distributor.getWatchUrl('thien-than-sa-nga', false);
  assert.equal(movieUrl, 'https://cineviet.live/phim/thien-than-sa-nga');
});

test('socialDistributorService stages YouTube Shorts payload when credentials are not active', async () => {
  const res = await distributor.publishToYouTubeShorts({
    webUrl: 'https://cineviet.live/clips/test.mp4',
    clipPath: '/tmp/test.mp4',
    title: 'Test Movie',
    slug: 'test-movie',
    ep: 1,
    isShort: true
  });

  assert.equal(res.ok, true);
  assert.equal(res.channel, 'youtube');
  assert.ok(res.status === 'staged_in_queue' || res.status === 'queued_upload');

  const queueFile = path.join(__dirname, '../data/youtube_pending.json');
  if (fs.existsSync(queueFile)) {
    const queue = JSON.parse(fs.readFileSync(queueFile, 'utf8'));
    assert.ok(Array.isArray(queue));
    assert.ok(queue.length > 0);
    assert.ok(queue[0].title.includes('Test Movie'));
  }
});

test('socialDistributorService distributeAll handles errors gracefully and returns summary', async () => {
  const originalFetch = global.fetch;
  const originalToken = distributor.fbAccessToken;
  distributor.fbAccessToken = 'mock_fb_token';
  try {
    global.fetch = async (url) => {
      if (url.includes('telegram.org')) {
        return {
          ok: true,
          json: async () => ({ ok: true, result: { message_id: 88888 } })
        };
      }
      if (url.includes('graph.facebook.com')) {
        return {
          ok: true,
          json: async () => ({ id: 'fb_video_99999' })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const summary = await distributor.distributeAll({
      webUrl: 'https://cineviet.live/clips/sample.mp4',
      clipPath: '/tmp/sample.mp4',
      title: 'Mock Distribution Drama',
      slug: 'mock-distribution-drama',
      ep: 2,
      isShort: true
    });

    assert.ok(summary);
    assert.equal(summary.telegramChannel.ok, true);
    assert.equal(summary.telegramChannel.message_id, 88888);
    assert.equal(summary.facebook.ok, true);
    assert.equal(summary.facebook.id, 'fb_video_99999');
    assert.equal(summary.youtube.ok, true);
  } finally {
    global.fetch = originalFetch;
    distributor.fbAccessToken = originalToken;
  }
});
