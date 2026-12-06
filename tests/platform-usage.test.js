const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');

const { PlatformUsageService, PLATFORMS } = require('../src/services/platformUsageService');

function mockReq({
  method = 'GET',
  originalUrl = '/',
  headers = {},
  body = {},
  user = null,
  ip = '103.1.2.3'
} = {}) {
  const lowered = {};
  for (const [k, v] of Object.entries(headers)) lowered[k.toLowerCase()] = v;
  return {
    method,
    originalUrl,
    path: originalUrl.split('?')[0],
    headers: lowered,
    body,
    user,
    ip,
    get(name) {
      return lowered[String(name).toLowerCase()];
    }
  };
}

test('PlatformUsageService classifies all 8 platforms accurately and avoids double-counting', async () => {
  const tmpFile = path.join(os.tmpdir(), `cineviet-platform-test-${process.pid}-${Date.now()}.json`);
  try {
    const svc = new PlatformUsageService({ storagePath: tmpFile });
    const now = Date.now();

    // 1. Web browser
    svc.recordRequest(mockReq({
      originalUrl: '/',
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0', 'X-Viewer-Id': 'v_web_1' },
      ip: '1.1.1.1'
    }), now);
    // Same web viewer upgrades to signed-in user -> must still count as 1 web user
    svc.recordRequest(mockReq({
      originalUrl: '/api/community/heartbeat',
      method: 'POST',
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/131.0.0.0', 'X-Viewer-Id': 'v_web_1' },
      user: { id: 'u_web_1' },
      ip: '1.1.1.1'
    }), now + 1000);

    // 2. Android Mobile
    svc.recordRequest(mockReq({
      originalUrl: '/api/home',
      headers: { 'X-Client-Type': 'native', 'X-Client-OS': 'android', 'User-Agent': 'CineVietMobile/1.0 (android)' },
      ip: '1.1.1.2'
    }), now);

    // 3. iOS Mobile
    svc.recordRequest(mockReq({
      originalUrl: '/api/home',
      headers: { 'X-Client-Type': 'native', 'X-Client-OS': 'ios', 'User-Agent': 'CineVietMobile/1.0 (ios)' },
      ip: '1.1.1.3'
    }), now);

    // 4. Android TV
    svc.recordRequest(mockReq({
      originalUrl: '/api/home',
      headers: { 'X-Client-Type': 'tv', 'User-Agent': 'CineViet-AndroidTV/1.0 (Kotlin/Compose)' },
      ip: '1.1.1.4'
    }), now);

    // 5. LG webOS TV
    svc.recordRequest(mockReq({
      originalUrl: '/api/home',
      headers: { 'X-Client-Type': 'webos', 'User-Agent': 'Mozilla/5.0 (Web0S; Linux/SmartTV)' },
      ip: '1.1.1.5'
    }), now);

    // 6. Desktop Windows
    svc.recordRequest(mockReq({
      originalUrl: '/api/community/heartbeat',
      method: 'POST',
      headers: { 'X-Client-Type': 'desktop', 'X-Client-OS': 'windows', 'X-Viewer-Id': 'v_win_1', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      ip: '1.1.1.6'
    }), now);

    // 7. Desktop macOS
    svc.recordRequest(mockReq({
      originalUrl: '/api/community/heartbeat',
      method: 'POST',
      headers: { 'X-Client-Type': 'desktop', 'X-Client-OS': 'macos', 'X-Viewer-Id': 'v_mac_1', 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      ip: '1.1.1.7'
    }), now);

    // 8. Desktop Linux
    svc.recordRequest(mockReq({
      originalUrl: '/api/community/heartbeat',
      method: 'POST',
      headers: { 'X-Client-Type': 'desktop', 'X-Client-OS': 'linux', 'X-Viewer-Id': 'v_lin_1', 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64)' },
      ip: '1.1.1.8'
    }), now);

    // Bot & static paths must be excluded
    assert.equal(svc.shouldTrackRequest(mockReq({ originalUrl: '/js/admin.js' })), false);
    assert.equal(svc.shouldTrackRequest(mockReq({ originalUrl: '/api/admin/stats' })), false);
    assert.equal(svc.shouldTrackRequest(mockReq({ originalUrl: '/', headers: { 'User-Agent': 'Googlebot/2.1' } })), false);

    const summary = svc.getSummary(now + 2000);
    for (const p of PLATFORMS) {
      assert.equal(summary.windows.active15m[p], 1, `Expected 1 active user on ${p}`);
      assert.equal(summary.windows.online5m[p], 1, `Expected 1 online user on ${p}`);
      assert.equal(summary.windows.last24h[p], 1, `Expected 1 24h user on ${p}`);
    }
    assert.equal(summary.totals.active15m, 8);

    await svc.flush(now + 2000);
    const restored = new PlatformUsageService({ storagePath: tmpFile });
    const restoredSummary = restored.getSummary(now + 3000);
    assert.equal(restoredSummary.totals.active15m, 8);
    assert.equal(restoredSummary.windows.active15m.webos, 1);
  } finally {
    try { fs.unlinkSync(tmpFile); } catch (_) {}
  }
});

test('admin.html includes platform usage widgets and /api/admin/platform-usage stays admin-only', async () => {
  const adminHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'admin.html'), 'utf8');
  assert.ok(adminHtml.includes('id="dashboard-platform-usage-section"'));
  assert.ok(adminHtml.includes('id="analytics-platform-usage-section"'));
  assert.ok(adminHtml.includes('/js/admin-platforms.js'));

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api', require('../src/routes/apiRoutes'));

  const srv = app.listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  try {
    const guestRes = await fetch(`${baseUrl}/api/admin/platform-usage`);
    assert.equal(guestRes.status, 401);
  } finally {
    await new Promise(r => srv.close(r));
  }
});
