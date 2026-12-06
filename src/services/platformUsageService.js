const crypto = require('crypto');
const fs = require('fs');
const fsPromises = fs.promises;
const path = require('path');
const config = require('../config');

const PLATFORMS = ['web', 'android', 'ios', 'android_tv', 'webos', 'windows', 'macos', 'linux'];
const WINDOW_5M_MS = 5 * 60 * 1000;
const WINDOW_15M_MS = 15 * 60 * 1000;
const WINDOW_24H_MS = 24 * 60 * 60 * 1000;
const PERSIST_DEBOUNCE_MS = 15 * 1000;
const MAX_CLIENTS = 20000;
const DEFAULT_STORAGE_PATH = process.env.PLATFORM_USAGE_PATH || path.join(path.dirname(config.DB_PATH), 'platform-usage.json');

const STATIC_EXT_RE = /\.(?:css|js|mjs|map|svg|png|jpe?g|webp|gif|ico|woff2?|ttf|eot|json|xml|txt|apk|ipa|ipk|exe|msi|dmg|appimage|deb|mp4|webm|ts|m3u8)$/i;
const BOT_UA_RE = /(?:googlebot|bingbot|yandexbot|baiduspider|duckduckbot|slurp|facebookexternalhit|twitterbot|telegrambot|uptimerobot|statuscake|pingdom|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|curl\/|wget\/|python-urllib)/i;

async function atomicReplace(source, destination) {
  for (let attempt = 0; ; attempt++) {
    try { return await fsPromises.rename(source, destination); }
    catch (error) {
      if (process.platform !== 'win32' || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 7) throw error;
      await new Promise(resolve => setTimeout(resolve, Math.min(200, 10 * 2 ** attempt)));
    }
  }
}

function emptyPlatformMap() {
  const map = {};
  for (const key of PLATFORMS) map[key] = 0;
  return map;
}

class PlatformUsageService {
  constructor(options = {}) {
    this.storagePath = options.storagePath === undefined ? DEFAULT_STORAGE_PATH : options.storagePath;
    this.clients = new Map();
    this.dirty = false;
    this.persistTimer = null;
    this.writeQueue = Promise.resolve();
    this.loadFromDisk();

    this.middleware = (req, res, next) => {
      if (!this.shouldTrackRequest(req)) return next();
      res.once('finish', () => {
        if (res.statusCode < 500) {
          this.recordRequest(req);
        }
      });
      next();
    };
  }

  getHeader(req, name) {
    if (!req) return '';
    if (typeof req.get === 'function') return String(req.get(name) || '');
    const headers = req.headers || {};
    return String(headers[name.toLowerCase()] || '');
  }

  shouldTrackRequest(req) {
    if (!req) return false;
    const method = String(req.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'POST'].includes(method)) return false;

    const reqPath = String(req.originalUrl || req.path || '/').split('?')[0];
    if (
      reqPath.startsWith('/admin') ||
      reqPath.startsWith('/operations') ||
      reqPath.startsWith('/api/admin') ||
      reqPath.startsWith('/api/telegram') ||
      reqPath === '/api/health' ||
      reqPath === '/api/ready' ||
      reqPath.startsWith('/downloads/') ||
      reqPath.startsWith('/media/') ||
      reqPath.startsWith('/vendor/') ||
      reqPath.startsWith('/css/') ||
      reqPath.startsWith('/js/') ||
      reqPath.startsWith('/images/') ||
      reqPath.startsWith('/assets/')
    ) {
      return false;
    }
    if (STATIC_EXT_RE.test(reqPath)) return false;

    const ua = this.getHeader(req, 'user-agent');
    if (ua && BOT_UA_RE.test(ua)) return false;
    return true;
  }

  detectDesktopOs(xClientOs, bodyPlatform, ua) {
    const hint = `${xClientOs} ${bodyPlatform}`.trim();
    if (/\b(?:win32|win64|windows|win)\b/i.test(hint)) return 'windows';
    if (/\b(?:macos|darwin|mac|osx)\b/i.test(hint)) return 'macos';
    if (/\b(?:linux|ubuntu|debian|fedora|arch)\b/i.test(hint)) return 'linux';
    if (/windows/i.test(ua)) return 'windows';
    if (/macintosh|mac os x|darwin/i.test(ua)) return 'macos';
    if (/linux|x11/i.test(ua)) return 'linux';
    return 'windows';
  }

  detectPlatform(req) {
    const reqPath = String(req?.originalUrl || req?.path || '/').split('?')[0];
    const xClientType = this.getHeader(req, 'x-client-type').toLowerCase().trim();
    const xClientOs = this.getHeader(req, 'x-client-os').toLowerCase().trim();
    const ua = this.getHeader(req, 'user-agent');
    const origin = this.getHeader(req, 'origin').toLowerCase().trim();
    const bodyPlatform = String(req?.body?.clientPlatform || req?.body?.platform || '').toLowerCase().trim();

    if (
      xClientType === 'tv' ||
      xClientType === 'android_tv' ||
      bodyPlatform === 'android_tv' ||
      /cineviet[-_]?androidtv|android tv|google ?tv|bravia|mibox|aft[a-z]/i.test(ua)
    ) {
      return 'android_tv';
    }

    if (
      xClientType === 'webos' ||
      bodyPlatform === 'webos' ||
      reqPath.startsWith('/webos') ||
      /web0s|webos|netcast|lg smart/i.test(ua)
    ) {
      return 'webos';
    }

    if (
      xClientType === 'desktop' ||
      ['windows', 'macos', 'linux'].includes(bodyPlatform) ||
      /cinevietdesktop/i.test(ua)
    ) {
      return this.detectDesktopOs(xClientOs, bodyPlatform, ua);
    }

    if (
      xClientType === 'ios' ||
      xClientOs === 'ios' ||
      bodyPlatform === 'ios' ||
      origin.startsWith('capacitor://') ||
      origin.startsWith('ionic://')
    ) {
      return 'ios';
    }

    if (
      xClientType === 'android' ||
      xClientOs === 'android' ||
      bodyPlatform === 'android'
    ) {
      return 'android';
    }

    if (
      xClientType === 'native' ||
      xClientType === 'mobile' ||
      bodyPlatform === 'mobile_app' ||
      origin === 'http://localhost' ||
      /cinevietmobile|^dart\//i.test(ua)
    ) {
      if (/iphone|ipad|ipod|\bios\b|darwin/i.test(ua)) return 'ios';
      if (/android/i.test(ua)) return 'android';
      return 'legacy_mobile';
    }

    return 'web';
  }

  buildClientIdentity(req, platform) {
    const userId = req?.user?.id ? String(req.user.id).trim().slice(0, 80) : '';
    const viewerId = this.getHeader(req, 'x-viewer-id').trim().slice(0, 80);
    const ip = String(req?.ip || req?.socket?.remoteAddress || '').trim();
    const ua = this.getHeader(req, 'user-agent').slice(0, 220);

    if (userId) {
      return {
        key: `u:${userId}:${platform}`,
        aliasKey: viewerId ? `v:${viewerId}:${platform}` : '',
        userId
      };
    }
    if (viewerId) {
      return { key: `v:${viewerId}:${platform}`, aliasKey: '', userId: '' };
    }
    const anonDigest = crypto.createHash('sha256').update(`${ip}|${ua}|${platform}`).digest('hex').slice(0, 16);
    return { key: `a:${anonDigest}:${platform}`, aliasKey: '', userId: '' };
  }

  recordRequest(req, now = Date.now()) {
    const platform = this.detectPlatform(req);
    const { key, aliasKey, userId } = this.buildClientIdentity(req, platform);

    if (aliasKey && aliasKey !== key && this.clients.has(aliasKey)) {
      this.clients.delete(aliasKey);
    }

    const existing = this.clients.get(key);
    if (existing) {
      existing.lastSeen = now;
      if (userId) existing.userId = userId;
    } else {
      if (this.clients.size >= MAX_CLIENTS) {
        this.prune(now);
        if (this.clients.size >= MAX_CLIENTS) {
          this.clients.delete(this.clients.keys().next().value);
        }
      }
      this.clients.set(key, {
        platform,
        firstSeen: now,
        lastSeen: now,
        userId
      });
    }

    this.dirty = true;
    this._schedulePersist();
    return { key, platform, lastSeen: now };
  }

  prune(now = Date.now()) {
    const cutoff = now - WINDOW_24H_MS;
    for (const [key, entry] of this.clients.entries()) {
      if (!entry || !Number.isFinite(entry.lastSeen) || entry.lastSeen < cutoff) {
        this.clients.delete(key);
      }
    }
  }

  getSummary(now = Date.now()) {
    this.prune(now);

    const online5m = emptyPlatformMap();
    const active15m = emptyPlatformMap();
    const last24h = emptyPlatformMap();
    const legacyMobile = { online5m: 0, active15m: 0, last24h: 0 };

    const cutoff5m = now - WINDOW_5M_MS;
    const cutoff15m = now - WINDOW_15M_MS;
    const cutoff24h = now - WINDOW_24H_MS;

    let totalOnline5m = 0;
    let totalActive15m = 0;
    let totalLast24h = 0;

    for (const entry of this.clients.values()) {
      const seen = Number(entry?.lastSeen) || 0;
      if (seen < cutoff24h) continue;
      const p = entry.platform;
      const isMain = Object.hasOwn(last24h, p);

      totalLast24h += 1;
      if (isMain) last24h[p] += 1;
      else if (p === 'legacy_mobile') legacyMobile.last24h += 1;

      if (seen >= cutoff15m) {
        totalActive15m += 1;
        if (isMain) active15m[p] += 1;
        else if (p === 'legacy_mobile') legacyMobile.active15m += 1;
      }

      if (seen >= cutoff5m) {
        totalOnline5m += 1;
        if (isMain) online5m[p] += 1;
        else if (p === 'legacy_mobile') legacyMobile.online5m += 1;
      }
    }

    return {
      updatedAt: new Date(now).toISOString(),
      windows: {
        online5m,
        active15m,
        last24h
      },
      totals: {
        online5m: totalOnline5m,
        active15m: totalActive15m,
        last24h: totalLast24h
      },
      legacyMobile,
      platforms: PLATFORMS.map(id => ({
        id,
        online5m: online5m[id],
        active15m: active15m[id],
        last24h: last24h[id]
      }))
    };
  }

  loadFromDisk() {
    if (!this.storagePath) return;
    try {
      if (!fs.existsSync(this.storagePath)) return;
      const raw = fs.readFileSync(this.storagePath, 'utf8');
      if (!raw || !raw.trim()) return;
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed?.clients) ? parsed.clients : [];
      const cutoff = Date.now() - WINDOW_24H_MS;
      for (const item of list) {
        if (!item || typeof item.key !== 'string' || typeof item.platform !== 'string') continue;
        if (!PLATFORMS.includes(item.platform) && item.platform !== 'legacy_mobile') continue;
        const lastSeen = Number(item.lastSeen);
        if (!Number.isFinite(lastSeen) || lastSeen < cutoff) continue;
        this.clients.set(item.key.slice(0, 120), {
          platform: item.platform,
          firstSeen: Number(item.firstSeen) || lastSeen,
          lastSeen,
          userId: typeof item.userId === 'string' ? item.userId.slice(0, 80) : ''
        });
      }
    } catch (err) {
      console.warn('[PlatformUsage] Could not load persisted usage:', err.message);
    }
  }

  _schedulePersist() {
    if (!this.storagePath || this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.flush().catch(() => {});
    }, PERSIST_DEBOUNCE_MS);
    if (typeof this.persistTimer.unref === 'function') {
      this.persistTimer.unref();
    }
  }

  flush(now = Date.now()) {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (!this.storagePath || !this.dirty) return this.writeQueue;
    this.dirty = false;
    this.prune(now);

    const clients = [];
    for (const [key, entry] of this.clients.entries()) {
      clients.push({
        key,
        platform: entry.platform,
        firstSeen: entry.firstSeen,
        lastSeen: entry.lastSeen,
        userId: entry.userId || ''
      });
    }
    const snapshot = JSON.stringify({
      updatedAt: new Date(now).toISOString(),
      clients
    });

    const run = this.writeQueue.then(async () => {
      const dir = path.dirname(this.storagePath);
      await fsPromises.mkdir(dir, { recursive: true });
      const tmpPath = `${this.storagePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      await fsPromises.writeFile(tmpPath, snapshot, 'utf8');
      await atomicReplace(tmpPath, this.storagePath);
    });
    this.writeQueue = run.catch(err => {
      console.error('[PlatformUsage] Failed to persist usage:', err.message);
    });
    return this.writeQueue;
  }
}

const instance = new PlatformUsageService();
instance.PlatformUsageService = PlatformUsageService;
instance.PLATFORMS = PLATFORMS;
module.exports = instance;
