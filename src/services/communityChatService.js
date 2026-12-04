const crypto = require('crypto');

const MAX_MESSAGES = 100;
const HEARTBEAT_TTL_MS = 120 * 1000;
const RATE_LIMIT_MS = 1500;

class CommunityChatService {
  constructor() {
    this.messages = [];
    this.viewers = new Map();
    this.lastPostByUser = new Map();
  }

  sanitizeText(value, maxLen = 280) {
    return String(value || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen);
  }

  formatTime(date = new Date()) {
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Ho_Chi_Minh'
      }).format(date);
    } catch (_) {
      return 'Vừa xong';
    }
  }

  pruneViewers(now = Date.now()) {
    for (const [key, entry] of this.viewers.entries()) {
      if (!entry || now - entry.lastSeen > HEARTBEAT_TTL_MS) {
        this.viewers.delete(key);
      }
    }
  }

  heartbeat(viewerKey, meta = {}) {
    const now = Date.now();
    this.pruneViewers(now);
    const key = String(viewerKey || '').trim().slice(0, 80) || `anon_${crypto.randomBytes(6).toString('hex')}`;
    const movieSlug = typeof meta.movieSlug === 'string' ? meta.movieSlug.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) : '';
    const movieName = movieSlug ? this.sanitizeText(meta.movieName, 90) : '';
    this.viewers.set(key, {
      lastSeen: now,
      movieSlug,
      movieName
    });
    return {
      onlineCount: this.viewers.size
    };
  }

  getOnlineCount() {
    this.pruneViewers();
    return this.viewers.size;
  }

  getMessages(limit = 50) {
    const safeLimit = Math.min(MAX_MESSAGES, Math.max(1, parseInt(limit, 10) || 50));
    return this.messages.slice(-safeLimit);
  }

  postMessage(user, { text, nowWatching } = {}) {
    if (!user?.id) {
      throw Object.assign(new Error('Vui lòng đăng nhập để chat cộng đồng'), { status: 401 });
    }
    const cleanText = this.sanitizeText(text, 280);
    if (!cleanText) {
      throw Object.assign(new Error('Nội dung tin nhắn không được để trống'), { status: 400 });
    }

    const now = Date.now();
    const prev = this.lastPostByUser.get(user.id) || 0;
    if (now - prev < RATE_LIMIT_MS) {
      throw Object.assign(new Error('Bạn gửi tin nhắn hơi nhanh, chờ một chút nhé'), { status: 429 });
    }
    this.lastPostByUser.set(user.id, now);

    let safeWatching = null;
    if (nowWatching && typeof nowWatching.slug === 'string') {
      const slug = nowWatching.slug.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
      const name = this.sanitizeText(nowWatching.name, 90);
      if (slug && name) safeWatching = { slug, name };
    }

    const msg = {
      id: `chat_${now}_${crypto.randomBytes(3).toString('hex')}`,
      userId: user.id,
      userName: this.sanitizeText(user.name, 48) || 'Khán giả CineViet',
      userAvatar: typeof user.avatar === 'string' ? user.avatar : '/images/avatar-default.svg',
      userRole: user.role === 'admin' ? 'admin' : 'user',
      userRank: user.role === 'admin'
        ? null
        : (user.rank && Number.isFinite(user.rank.level)
          ? { level: user.rank.level, title: user.rank.title, tier: user.rank.tier }
          : { level: 1, title: 'Tân Binh', tier: 'bronze' }),
      isVip: Boolean(user.is_vip),
      text: cleanText,
      nowWatching: safeWatching,
      time: this.formatTime(new Date(now)),
      createdAt: now
    };

    this.messages.push(msg);
    if (this.messages.length > MAX_MESSAGES) {
      this.messages.shift();
    }
    return msg;
  }
}

module.exports = new CommunityChatService();
