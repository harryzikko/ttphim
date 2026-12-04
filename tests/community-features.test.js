const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const testChatPath = path.join(os.tmpdir(), `cineviet-chat-test-${process.pid}-${Date.now()}.json`);
process.env.COMMUNITY_CHAT_PATH = testChatPath;
const express = require('express');
const partyService = require('../src/services/partyService');
const communityChatService = require('../src/services/communityChatService');
after(() => {
  try { fs.unlinkSync(testChatPath); } catch (_) {}
});

test('partyService listPublicRooms and optional passcode protection', () => {
  const host = { id: 'host_test_1', name: 'Host Test', avatar: null };
  const openRoom = partyService.createRoom({
    movieSlug: 'dao-pho-va-piano',
    movieName: 'Đào, Phở và Piano',
    episodeSlug: '1',
    user: host,
    roomName: 'Phòng Công Khai Test'
  });
  const lockedRoom = partyService.createRoom({
    movieSlug: 'conan-movie-27',
    movieName: 'Conan Movie 27',
    episodeSlug: 'full',
    user: { id: 'host_test_2', name: 'Host Lock' },
    roomName: 'Phòng Khóa Test',
    passcode: 'noel2026'
  });

  try {
    assert.equal(openRoom.isPrivate, false);
    assert.equal(lockedRoom.isPrivate, true);
    assert.equal(Object.hasOwn(lockedRoom, 'passcode'), false);

    const listed = partyService.listPublicRooms();
    const foundOpen = listed.find(r => r.code === openRoom.code);
    const foundLocked = listed.find(r => r.code === lockedRoom.code);
    assert.ok(foundOpen);
    assert.ok(foundLocked);
    assert.equal(foundLocked.isPrivate, true);
    assert.equal(Object.hasOwn(foundLocked, 'passcode'), false);

    assert.throws(
      () => partyService.joinRoom(lockedRoom.code, { id: 'guest_99', name: 'Guest 99' }, { passcode: 'wrong' }),
      err => err && err.code === 'PASSCODE_REQUIRED' && err.status === 403
    );

    const joined = partyService.joinRoom(lockedRoom.code, { id: 'guest_99', name: 'Guest 99' }, { passcode: 'noel2026' });
    assert.equal(joined.room.code, lockedRoom.code);
    assert.equal(joined.room.memberCount, 2);
  } finally {
    partyService.rooms.delete(openRoom.code);
    partyService.rooms.delete(lockedRoom.code);
  }
});

test('communityChatService tracks viewers and sanitizes global chat messages', () => {
  const hb = communityChatService.heartbeat('test_viewer_key_1', {
    movieSlug: 'one-piece',
    movieName: 'Đảo Hải Tặc'
  });
  assert.ok(hb.onlineCount >= 1);

  assert.throws(
    () => communityChatService.postMessage(null, { text: 'hello' }),
    err => err && err.status === 401
  );

  const msg = communityChatService.postMessage(
    { id: 'chat_tester_1', name: 'Độc Cô Cầu Bại', is_vip: true },
    { text: 'Phim nay\n\n quá   đỉnh!', nowWatching: { slug: 'one-piece', name: 'Đảo Hải Tặc' } }
  );
  assert.equal(msg.text, 'Phim nay quá đỉnh!');
  assert.equal(msg.isVip, true);
  assert.equal(msg.nowWatching.slug, 'one-piece');

  const recent = communityChatService.getMessages(10);
  assert.ok(recent.some(item => item.id === msg.id));
});

test('API & View routes serve Watch Party lobby, rooms, chat, and highlights cleanly', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', require('../src/routes/apiRoutes'));
  app.use('/', require('../src/routes/viewRoutes'));

  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const [lobbyRes, cinemaRes, roomsRes, chatRes, hbRes, highlightsRes] = await Promise.all([
      fetch(`${baseUrl}/xem-chung`),
      fetch(`${baseUrl}/cinema`, { redirect: 'manual' }),
      fetch(`${baseUrl}/api/party/rooms`),
      fetch(`${baseUrl}/api/community/chat`),
      fetch(`${baseUrl}/api/community/heartbeat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ movieSlug: 'mai', movieName: 'Mai' })
      }),
      fetch(`${baseUrl}/api/community/highlights`)
    ]);
    const guestPostRes = await fetch(`${baseUrl}/api/community/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      body: JSON.stringify({ text: 'Khách thử gửi tin' })
    });

    assert.equal(lobbyRes.status, 200);
    const lobbyHtml = await lobbyRes.text();
    assert.match(lobbyHtml, /Sảnh Phòng Xem Chung CineViet/);

    assert.equal(cinemaRes.status, 301);
    assert.equal(cinemaRes.headers.get('location'), '/xem-chung');

    assert.equal(roomsRes.status, 200);
    const roomsJson = await roomsRes.json();
    assert.equal(roomsJson.status, true);
    assert.ok(Array.isArray(roomsJson.data));

    assert.equal(chatRes.status, 200);
    const chatJson = await chatRes.json();
    assert.equal(chatJson.status, true);
    assert.equal(chatJson.canPost, false);
    assert.ok(Array.isArray(chatJson.messages));
    assert.equal(guestPostRes.status, 401);

    assert.equal(hbRes.status, 200);
    const hbJson = await hbRes.json();
    assert.equal(hbJson.status, true);
    assert.ok(hbJson.onlineCount >= 1);

    assert.equal(highlightsRes.status, 200);
    const hlJson = await highlightsRes.json();
    assert.equal(hlJson.status, true);
    assert.ok(Array.isArray(hlJson.data.topComments));
    assert.ok(Array.isArray(hlJson.data.recentComments));
    assert.ok(Array.isArray(hlJson.data.hotGenres));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('public HTML includes Moment Screenshot controls, Watch Party lobby links, and no header Kham Pha link', () => {
  const root = path.resolve(__dirname, '..');
  const indexHtml = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const watchHtml = fs.readFileSync(path.join(root, 'public/xem-phim.html'), 'utf8');
  const mWatchHtml = fs.readFileSync(path.join(root, 'public/mobile/xem-phim.html'), 'utf8');
  const lobbyHtml = fs.readFileSync(path.join(root, 'public/xem-chung.html'), 'utf8');

  assert.match(indexHtml, /href="\/xem-chung"/);
  assert.match(indexHtml, /community-features\.js\?v=1\.0\.\d+/);
  assert.match(indexHtml, /winter-holiday\.js\?v=1\.4\.0/);
  assert.match(watchHtml, /id="btn-screenshot-ep"/);
  assert.match(watchHtml, /community-features\.js\?v=1\.0\.\d+/);
  assert.match(mWatchHtml, /id="m-btn-screenshot-ep"/);
  assert.match(mWatchHtml, /community-features\.js\?v=1\.0\.\d+/);

  const winterJs = fs.readFileSync(path.join(root, 'public/js/winter-holiday.js'), 'utf8');
  assert.match(winterJs, /cv-festive-logo-svg/);
  assert.match(winterJs, /mountFestiveLogo/);

  for (const html of [indexHtml, watchHtml, lobbyHtml]) {
    const header = html.match(/<header\b[\s\S]*?<\/header>/i)?.[0] || '';
    assert.doesNotMatch(header, /data-path=["']kham-pha["']/i);
    assert.doesNotMatch(header, />\s*Khám Phá\s*<\/a>/i);
    assert.doesNotMatch(html, /btn-rice-donate|cv-rice-button-styles|Cứu tui chén cơm/i);
    assert.doesNotMatch(html, /href=["']\/ung-ho["']/i);
  }

  const headerJs = fs.readFileSync(path.join(root, 'public/js/header.js'), 'utf8');
  assert.doesNotMatch(headerJs, /btn-rice-donate|Tải CineViet App/i);
  assert.match(headerJs, /btn-header-app/);
});

test('userRankService computes level badges from real activity counts and returns null for admin', () => {
  const { rankForUser } = require('../src/services/userRankService');
  const adminRank = rankForUser({ history: [{ user_id: 'a1' }], comments: [], watchlist: [], ratings: [] }, { id: 'a1', role: 'admin' });
  assert.equal(adminRank, null);

  const novice = rankForUser({ history: [], comments: [], watchlist: [], ratings: [] }, { id: 'u1' });
  assert.equal(novice.level, 1);
  assert.equal(novice.title, 'Tân Binh');

  const expert = rankForUser({
    history: Array.from({ length: 15 }, () => ({ user_id: 'u2' })),
    comments: Array.from({ length: 10 }, () => ({ user_id: 'u2' })),
    watchlist: Array.from({ length: 10 }, () => ({ user_id: 'u2' })),
    ratings: []
  }, { id: 'u2', is_vip: true });
  assert.ok(expert.xp >= 500);
  assert.ok(expert.level >= 4);
  assert.equal(expert.title, 'Bạch Kim');
});

test('CommunityChatService persists messages to disk and restores them after simulated restart', async () => {
  const { CommunityChatService } = require('../src/services/communityChatService');
  const persistFile = path.join(os.tmpdir(), `cineviet-chat-persist-${process.pid}-${Date.now()}.json`);
  try {
    const firstBoot = new CommunityChatService({ storagePath: persistFile });
    const saved = firstBoot.postMessage(
      { id: 'persist_u1', name: 'Ngọc Anh', is_vip: false },
      { text: 'Tin nhắn tồn tại qua restart!' }
    );
    await firstBoot.flush();

    const secondBoot = new CommunityChatService({ storagePath: persistFile });
    const restored = secondBoot.getMessages(50);
    assert.equal(restored.length, 1);
    assert.equal(restored[0].id, saved.id);
    assert.equal(restored[0].text, 'Tin nhắn tồn tại qua restart!');
    assert.equal(restored[0].userName, 'Ngọc Anh');
  } finally {
    try { fs.unlinkSync(persistFile); } catch (_) {}
  }
});
