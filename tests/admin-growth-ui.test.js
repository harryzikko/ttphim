'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');

test('Admin Growth & Automated Movie Seeding Suite', async (t) => {
  let server;
  let baseUrl;

  t.before(async () => {
    const app = express();
    app.use(express.json());

    // Mock admin authentication for testing
    app.use((req, res, next) => {
      req.user = { id: 'admin_test_1', role: 'admin' };
      next();
    });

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

  await t.test('GET /api/admin/growth/stats returns valid schema without autoclip', async () => {
    const res = await fetch(`${baseUrl}/api/admin/growth/stats`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, true);
    assert.ok(data.data.botStats);
    assert.ok(Number.isInteger(data.data.botStats.totalAccounts));
    assert.ok(Array.isArray(data.data.botStats.accounts));
    assert.ok(data.data.distribution);
    assert.equal(data.data.clipHistory, undefined);
  });

  await t.test('GET /api/admin/growth/movies/auto-candidates returns regular movies only', async () => {
    const res = await fetch(`${baseUrl}/api/admin/growth/movies/auto-candidates?limit=10`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, true);
    assert.ok(Array.isArray(data.data));
    for (const m of data.data) {
      assert.ok(m.title);
      assert.ok(m.slug);
      assert.ok(m.url.startsWith('https://cineviet.live/phim/'));
      assert.ok(!m.url.includes('/short-phim/'));
    }
  });

  await t.test('POST /api/admin/growth/bot/seed generates comments with /phim/ URL only', async () => {
    const res = await fetch(`${baseUrl}/api/admin/growth/bot/seed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Thám Tử Lừng Danh Conan',
        slug: 'tham-tu-lung-danh-conan',
        count: 5
      })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, true);
    assert.equal(data.samples.length, 5);
    for (const sample of data.samples) {
      assert.ok(sample.includes('https://cineviet.live/phim/tham-tu-lung-danh-conan'));
      assert.ok(!sample.includes('/short-phim/'));
    }
  });

  await t.test('POST /api/admin/growth/bot/seed/auto-batch generates batch comments for trending movies', async () => {
    const res = await fetch(`${baseUrl}/api/admin/growth/bot/seed/auto-batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        movieCount: 3,
        commentsPerMovie: 2
      })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, true);
    assert.ok(Array.isArray(data.data));
    assert.ok(data.data.length > 0);
    for (const item of data.data) {
      assert.ok(item.movie);
      assert.ok(item.url.startsWith('https://cineviet.live/phim/'));
      assert.ok(!item.url.includes('/short-phim/'));
      assert.equal(item.comments.length, 2);
    }
  });

  await t.test('Bot Account Lifecycle: Add -> Toggle -> Delete', async () => {
    // 1. Add
    const addRes = await fetch(`${baseUrl}/api/admin/growth/bot/accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: 'telegram',
        username: 'test_auto_seeder',
        token: 'secret_session_token_auto',
        proxy: null,
        max_daily: 30
      })
    });
    assert.equal(addRes.status, 200);
    const addData = await addRes.json();
    assert.equal(addData.status, true);
    assert.ok(addData.account);
    const accId = addData.account.id;

    // 2. Toggle status
    const toggleRes = await fetch(`${baseUrl}/api/admin/growth/bot/toggle/${accId}`, {
      method: 'POST'
    });
    assert.equal(toggleRes.status, 200);
    const toggleData = await toggleRes.json();
    assert.equal(toggleData.status, true);
    assert.equal(toggleData.statusText, 'paused');

    // 3. Delete
    const delRes = await fetch(`${baseUrl}/api/admin/growth/bot/accounts/${accId}`, {
      method: 'DELETE'
    });
    assert.equal(delRes.status, 200);
    const delData = await delRes.json();
    assert.equal(delData.status, true);
  });
});
