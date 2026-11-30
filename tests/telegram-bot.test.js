'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

test('Telegram Bot Webhook Suite', async (t) => {
  let server;
  let baseUrl;

  t.before(async () => {
    const app = express();
    app.use(express.json());

    const apiRoutes = require('../src/routes/apiRoutes');
    app.use('/api', apiRoutes);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  t.after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await t.test('POST /api/telegram/webhook returns { ok: true } immediately', async () => {
    const res = await fetch(`${baseUrl}/api/telegram/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        update_id: 999999,
        message: {
          message_id: 1,
          from: { id: 12345, first_name: 'Tester' },
          chat: { id: -100123456789, type: 'supergroup', title: 'Test CineViet Group' },
          text: '/app'
        }
      })
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
  });

  await t.test('TelegramBotService generates valid WebApp Mini App keyboard for private and group', () => {
    const botService = require('../src/services/telegramBotService');
    const privateKb = botService.getMiniAppKeyboard('Mở App', false);
    assert.ok(privateKb.inline_keyboard);
    assert.equal(privateKb.inline_keyboard[0][0].text, 'Mở App');
    assert.equal(privateKb.inline_keyboard[0][0].web_app.url, 'https://cineviet.live/tg-app');

    const groupKb = botService.getMiniAppKeyboard('Mở Trong Group', true);
    assert.ok(groupKb.inline_keyboard);
    assert.equal(groupKb.inline_keyboard[0][0].text, 'Mở Trong Group');
    assert.equal(groupKb.inline_keyboard[0][0].url, 'https://t.me/quangiacinevietbot/app');
  });
});
