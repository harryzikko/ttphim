'use strict';

const fs = require('fs');
const path = require('path');

class CommentBotEngine {
  constructor() {
    this.accountsFile = path.join(__dirname, '../../data/bot_accounts.json');
    this.logsFile = path.join(__dirname, '../../data/bot_activity.log');
    this.initStore();
  }

  initStore() {
    const dir = path.dirname(this.accountsFile);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(this.accountsFile)) {
      const initial = [
        {
          id: 'threads_demo_1',
          platform: 'threads',
          username: 'cineviet_reviewer',
          token: 'demo_token_threads_sample',
          proxy: null,
          status: 'active',
          daily_count: 0,
          max_daily: 20,
          last_action_at: null
        },
        {
          id: 'telegram_userbot_1',
          platform: 'telegram',
          username: 'cineviet_seeder',
          token: 'demo_session_telegram_sample',
          proxy: null,
          status: 'active',
          daily_count: 0,
          max_daily: 35,
          last_action_at: null
        }
      ];
      fs.writeFileSync(this.accountsFile, JSON.stringify(initial, null, 2), 'utf8');
    }
  }

  getAccounts() {
    try {
      if (fs.existsSync(this.accountsFile)) {
        return JSON.parse(fs.readFileSync(this.accountsFile, 'utf8'));
      }
    } catch (_) {}
    return [];
  }

  saveAccounts(accounts) {
    try {
      fs.writeFileSync(this.accountsFile, JSON.stringify(accounts, null, 2), 'utf8');
    } catch (err) {
      console.error('[CommentBot] Failed to save accounts:', err.message);
    }
  }

  addAccount({ platform, username, token, proxy = null, max_daily = 20 }) {
    if (!platform || !token) throw new Error('Yêu cầu điền platform và token/cookie');
    const accounts = this.getAccounts();
    const id = `${platform}_${Date.now().toString().slice(-4)}`;
    const newAcc = {
      id,
      platform,
      username: username || id,
      token,
      proxy,
      status: 'active',
      daily_count: 0,
      max_daily: parseInt(max_daily, 10) || 20,
      last_action_at: null,
      created_at: new Date().toISOString()
    };
    accounts.push(newAcc);
    this.saveAccounts(accounts);
    return newAcc;
  }

  getAvailableAccount(platform) {
    const accounts = this.getAccounts();
    const now = Date.now();
    return accounts.find(acc => {
      if (platform && acc.platform !== platform) return false;
      if (acc.status !== 'active') return false;
      if (acc.daily_count >= acc.max_daily) return false;
      if (acc.last_action_at) {
        const diffMs = now - new Date(acc.last_action_at).getTime();
        // Mandatory minimum delay between actions on same account: 45 seconds
        if (diffMs < 45000) return false;
      }
      return true;
    });
  }

  recordAccountAction(accountId) {
    const accounts = this.getAccounts();
    const acc = accounts.find(a => a.id === accountId);
    if (acc) {
      acc.daily_count = (acc.daily_count || 0) + 1;
      acc.last_action_at = new Date().toISOString();
      this.saveAccounts(accounts);
    }
  }

  logActivity(entry) {
    try {
      const line = `[${new Date().toISOString()}] [${entry.platform || 'BOT'}] [${entry.account || 'unknown'}] ${entry.action}: ${entry.target || ''} -> ${entry.status || 'OK'}\n`;
      fs.appendFileSync(this.logsFile, line, 'utf8');
    } catch (_) {}
  }

  generateSpintaxComment({ title, slug }) {
    const targetUrl = `https://cineviet.live/phim/${encodeURIComponent(slug)}`;

    const openers = [
      'Phim này cuốn dã man',
      'Đoạn này xem bánh cuốn thật sự',
      'Tập này quay xe gắt quá',
      'Vừa cày xong bộ này đêm qua',
      'Ai đang tìm link bản đẹp không che thì',
      'Tìm mỏi mắt mới thấy bản Vietsub nét căng',
      'Xem đoạn này dính luôn cả bộ',
      'Bác nào hóng trọn bộ thì vào đây',
      'Phim hay xỉu luôn mn ơi',
      'Đoạn này diễn viên nhập vai đỉnh chóp thật sự',
      'Cày từ chiều đến giờ không dứt ra được',
      'Ai chưa xem phim này thì phí cả thanh xuân',
      'Công nhận kịch bản bộ này viết chắc tay thật'
    ];

    const bodies = [
      `bên CineViet có đủ trọn bộ Full HD Vietsub chuẩn 1080p nè: ${targetUrl}`,
      `lên web này xem mượt không dính quảng cáo che màn hình nha: ${targetUrl}`,
      `tui vừa xem full bộ ở ${targetUrl} load nhanh mà nét căng luôn 👍`,
      `vào ${targetUrl} xem tiếp tập sau nhé mn, có cả bản song ngữ nữa`,
      `xem ở ${targetUrl} không cần cài app gì đâu, bấm là phát luôn 🎬`,
      `tập mới nhất ra rồi nhé, link cho ai cần: ${targetUrl}`,
      `web này cập nhật bản Vietsub chuẩn âm thanh vòm nghe phê lắm: ${targetUrl}`,
      `ai hỏi link xem mượt không giật lag thì xem ở đây nhé: ${targetUrl}`,
      `link xem trọn bộ bản đẹp không che cho anh em: ${targetUrl}`
    ];

    const closers = [
      'chúc mn xem phim vui vẻ!',
      'đỡ mất công tìm link linh tinh nha.',
      'khuyên thật nên xem trên máy tính hoặc TV cho nét.',
      'xem xong nghiện luôn.',
      '👍🔥',
      '🎬✨',
      '10/10 nha các bác!',
      'đảm bảo không thất vọng đâu ạ.',
      'lưu lại kẻo trôi bài nha mn.',
      'chuẩn bài luôn!'
    ];

    const opener = openers[Math.floor(Math.random() * openers.length)];
    const body = bodies[Math.floor(Math.random() * bodies.length)];
    const closer = closers[Math.floor(Math.random() * closers.length)];

    return `${opener}, ${body} ${closer}`;
  }

  async getTrendingCandidates({ limit = 20 } = {}) {
    try {
      const kk = require('./kkphimService');
      const home = typeof kk.getHomeData === 'function' ? await kk.getHomeData() : await kk.getHome?.();
      const rawMovies = home?.items || home?.data?.items || home?.latest || [];
      const movies = [];
      const seen = new Set();

      for (const m of rawMovies) {
        if (!m.slug || seen.has(m.slug)) continue;
        seen.add(m.slug);
        movies.push({
          title: m.name || m.title || m.slug,
          slug: m.slug,
          origin_name: m.origin_name || '',
          year: m.year || new Date().getFullYear(),
          thumb_url: m.thumb_url || m.poster_url || '',
          url: `https://cineviet.live/phim/${encodeURIComponent(m.slug)}`
        });
        if (movies.length >= limit) break;
      }
      return movies;
    } catch (err) {
      console.error('[CommentBot] Failed to get trending candidates:', err.message);
      return [];
    }
  }

  async generateBatchForTrending({ movieCount = 6, commentsPerMovie = 3 } = {}) {
    const candidates = await this.getTrendingCandidates({ limit: movieCount });
    const results = [];

    for (const movie of candidates) {
      const comments = [];
      for (let i = 0; i < commentsPerMovie; i++) {
        comments.push(this.generateSpintaxComment(movie));
      }
      results.push({
        movie: movie.title,
        slug: movie.slug,
        year: movie.year,
        url: movie.url,
        comments
      });
    }

    return results;
  }

  async matchMovieFromText(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;

    // Exclusively check KKPhim movies - NO short drama
    try {
      const kk = require('./kkphimService');
      const home = typeof kk.getHomeData === 'function' ? await kk.getHomeData() : await kk.getHome?.();
      const movies = home?.items || home?.data?.items || [];
      for (const m of movies) {
        if (m.name && rawText.toLowerCase().includes(m.name.toLowerCase().slice(0, 15))) {
          return {
            title: m.name,
            slug: m.slug,
            isShort: false,
            url: `https://cineviet.live/phim/${encodeURIComponent(m.slug)}`
          };
        }
      }
    } catch (_) {}

    return null;
  }

  async processIncomingQuestion({ text, platform = 'telegram', sender = 'user' }) {
    console.log(`[CommentBot] Analyzing incoming text from ${platform}: "${text.slice(0, 60)}..."`);
    const match = await this.matchMovieFromText(text);

    if (match) {
      const comment = this.generateSpintaxComment(match);
      const acc = this.getAvailableAccount(platform);

      this.logActivity({
        platform,
        account: acc ? acc.username : 'unassigned',
        action: 'MATCH_AND_REPLY',
        target: match.title,
        status: acc ? 'DISPATCHED' : 'NO_AVAILABLE_ACCOUNT'
      });

      if (acc) this.recordAccountAction(acc.id);

      return {
        matched: true,
        movie: match.title,
        url: match.url,
        reply: comment,
        account: acc ? acc.username : null,
        status: acc ? 'ready_to_send' : 'rate_limited'
      };
    }

    return {
      matched: false,
      reason: 'no_movie_found_in_text'
    };
  }

  getStats() {
    const accounts = this.getAccounts();
    const totalDaily = accounts.reduce((acc, a) => acc + (a.daily_count || 0), 0);
    const maxCapacity = accounts.reduce((acc, a) => acc + (a.max_daily || 0), 0);

    return {
      totalAccounts: accounts.length,
      activeAccounts: accounts.filter(a => a.status === 'active').length,
      dailyActionsToday: totalDaily,
      maxDailyCapacity: maxCapacity,
      accounts: accounts.map(a => ({
        id: a.id,
        platform: a.platform,
        username: a.username,
        daily_count: a.daily_count,
        max_daily: a.max_daily,
        status: a.status,
        last_action: a.last_action_at
      }))
    };
  }
}

module.exports = new CommentBotEngine();
