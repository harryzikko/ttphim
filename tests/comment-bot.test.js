'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const botEngine = require('../src/services/commentBotEngine');

test('commentBotEngine loads accounts and generates spintax comments', () => {
  const accounts = botEngine.getAccounts();
  assert.ok(Array.isArray(accounts));
  assert.ok(accounts.length > 0);

  const comment1 = botEngine.generateSpintaxComment({
    title: 'Hôn Ước Bẫy CEO',
    slug: 'hon-uoc-bay-ceo',
    isShort: true
  });
  assert.ok(comment1.includes('https://cineviet.live/short-phim/hon-uoc-bay-ceo'));

  const comment2 = botEngine.generateSpintaxComment({
    title: 'Hôn Ước Bẫy CEO',
    slug: 'hon-uoc-bay-ceo',
    isShort: true
  });
  assert.ok(comment2.includes('https://cineviet.live/short-phim/hon-uoc-bay-ceo'));
});

test('commentBotEngine handles account addition, capacity tracking and daily rate limits', () => {
  const initialCount = botEngine.getAccounts().length;
  const newAcc = botEngine.addAccount({
    platform: 'tiktok',
    username: 'test_tiktok_bot',
    token: 'test_token_123',
    max_daily: 1
  });

  assert.equal(newAcc.platform, 'tiktok');
  assert.equal(newAcc.username, 'test_tiktok_bot');
  assert.equal(botEngine.getAccounts().length, initialCount + 1);

  // Available before action
  const avail = botEngine.getAvailableAccount('tiktok');
  assert.ok(avail);
  assert.equal(avail.id, newAcc.id);

  // Record action to exhaust limit
  botEngine.recordAccountAction(newAcc.id);
  const exhausted = botEngine.getAvailableAccount('tiktok');
  assert.equal(exhausted, undefined); // Hit daily limit (1/1)
});

test('commentBotEngine processIncomingQuestion matches movie and prepares ready reply', async () => {
  // Test with mock matching function
  const originalMatch = botEngine.matchMovieFromText;
  try {
    botEngine.matchMovieFromText = async (text) => {
      if (text.includes('Chuyến Bay')) {
        return {
          title: 'Chuyến Bay Đánh Mất 50 Năm',
          slug: 'chuyen-bay-danh-mat-50-nam',
          isShort: true,
          url: 'https://cineviet.live/short-phim/chuyen-bay-danh-mat-50-nam'
        };
      }
      return null;
    };

    const res = await botEngine.processIncomingQuestion({
      text: 'Ai có link phim Chuyến Bay Đánh Mất 50 Năm tập 5 không?',
      platform: 'threads'
    });

    assert.equal(res.matched, true);
    assert.equal(res.movie, 'Chuyến Bay Đánh Mất 50 Năm');
    assert.ok(res.reply.includes('https://cineviet.live/short-phim/chuyen-bay-danh-mat-50-nam'));
    assert.ok(res.status === 'ready_to_send' || res.status === 'rate_limited');

    const noMatch = await botEngine.processIncomingQuestion({
      text: 'Hôm nay ăn gì cả nhà ơi?',
      platform: 'telegram'
    });
    assert.equal(noMatch.matched, false);
  } finally {
    botEngine.matchMovieFromText = originalMatch;
  }
});
