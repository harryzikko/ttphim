const crypto = require('crypto');
const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const config = require('../config');

const MAX_MESSAGES = 200;
const HEARTBEAT_TTL_MS = 120 * 1000;
const RATE_LIMIT_MS = 1500;
const DEFAULT_STORAGE_PATH = process.env.COMMUNITY_CHAT_PATH || path.join(path.dirname(config.DB_PATH), 'community-chat.json');

async function atomicReplace(source, destination) {
  for (let attempt = 0; ; attempt++) {
    try { return await fsPromises.rename(source, destination); }
    catch (error) {
      if (process.platform !== 'win32' || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 7) throw error;
      await new Promise(resolve => setTimeout(resolve, Math.min(200, 10 * 2 ** attempt)));
    }
  }
}

class CommunityChatService {
  constructor(options = {}) {
    this.storagePath = options.storagePath || DEFAULT_STORAGE_PATH;
    this.maxMessages = Math.max(10, Number(options.maxMessages) || MAX_MESSAGES);
    this.messages = [];
    this.viewers = new Map();
    this.lastPostByUser = new Map();
    this.writeQueue = Promise.resolve();
    this.loadFromDisk();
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

  normalizeStoredMessage(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const text = this.sanitizeText(raw.text, 280);
    const userName = this.sanitizeText(raw.userName, 48);
    if (!raw.id || !text || !userName) return null;
    const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now();
    let nowWatching = null;
    if (raw.nowWatching && typeof raw.nowWatching.slug === 'string') {
      const slug = raw.nowWatching.slug.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
      const name = this.sanitizeText(raw.nowWatching.name, 90);
      if (slug && name) nowWatching = { slug, name };
    }
    return {
      id: String(raw.id).slice(0, 64),
      userId: String(raw.userId || '').slice(0, 80),
      userName,
      userAvatar: typeof raw.userAvatar === 'string' ? raw.userAvatar : '/images/avatar-default.svg',
      userRole: raw.userRole === 'admin' ? 'admin' : 'user',
      userRank: raw.userRole === 'admin'
        ? null
        : (raw.userRank && Number.isFinite(Number(raw.userRank.level))
          ? { level: Number(raw.userRank.level), title: this.sanitizeText(raw.userRank.title, 40) || 'Tân Binh', tier: String(raw.userRank.tier || 'bronze').slice(0, 20) }
          : { level: 1, title: 'Tân Binh', tier: 'bronze' }),
      isVip: Boolean(raw.isVip),
      text,
      nowWatching,
      time: typeof raw.time === 'string' && raw.time ? raw.time.slice(0, 20) : this.formatTime(new Date(createdAt)),
      createdAt
    };
  }

  loadFromDisk() {
    if (!this.storagePath) return;
    try {
      if (!fs.existsSync(this.storagePath)) return;
      const raw = fs.readFileSync(this.storagePath, 'utf8');
      if (!raw || !raw.trim()) return;
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.messages) ? parsed.messages : []);
      const normalized = [];
      for (const item of list) {
        const msg = this.normalizeStoredMessage(item);
        if (msg) normalized.push(msg);
      }
      this.messages = normalized.slice(-this.maxMessages);
    } catch (err) {
      console.warn('[CommunityChat] Could not load persisted messages:', err.message);
    }
  }

  _schedulePersist() {
    if (!this.storagePath) return Promise.resolve();
    const snapshot = JSON.stringify({
      updatedAt: new Date().toISOString(),
      messages: this.messages.slice(-this.maxMessages)
    });
    const run = this.writeQueue.then(async () => {
      const dir = path.dirname(this.storagePath);
      await fsPromises.mkdir(dir, { recursive: true });
      const tmpPath = `${this.storagePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      await fsPromises.writeFile(tmpPath, snapshot, 'utf8');
      await atomicReplace(tmpPath, this.storagePath);
    });
    this.writeQueue = run.catch(err => {
      console.error('[CommunityChat] Failed to persist messages:', err.message);
    });
    return this.writeQueue;
  }

  flush() {
    return this.writeQueue;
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
    const safeLimit = Math.min(this.maxMessages, Math.max(1, parseInt(limit, 10) || 50));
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
    if (this.messages.length > this.maxMessages) {
      this.messages = this.messages.slice(-this.maxMessages);
    }
    this._schedulePersist();
    return msg;
  }
}

const instance = new CommunityChatService();
instance.CommunityChatService = CommunityChatService;
module.exports = instance;
