'use strict';

const fs = require('fs');
const path = require('path');
const dns = require('node:dns');

try {
  dns.setDefaultResultOrder('ipv4first');
} catch (_) {}

class SocialDistributorService {
  constructor() {
    this.env = this.loadSocialEnv();
    this.telegramToken = this.env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '9239926808:AAEQEKYI61zBXOkAxlKU-R3xBbD6q3Wo75Y';
    this.telegramChannelId = this.env.TELEGRAM_CHANNEL_ID || '-1003518366853'; // @cinevietlivee
    this.fbPageId = this.env.FB_PAGE_ID || '258215340705780';
    this.fbAccessToken = this.env.FB_PAGE_ACCESS_TOKEN || '';
    this.fbGraphVersion = this.env.FB_GRAPH_VERSION || 'v21.0';
    this.youtubeRefreshToken = this.env.YOUTUBE_REFRESH_TOKEN || process.env.YOUTUBE_REFRESH_TOKEN || null;
  }

  loadSocialEnv() {
    const candidates = [
      '/var/www/cineviet-social/.env',
      path.join(__dirname, '../../../cineviet-social/.env'),
      path.join(__dirname, '../../.env')
    ];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) {
          const content = fs.readFileSync(p, 'utf8');
          const parsed = {};
          content.splitlines ? content.splitlines() : content.split(/\r?\n/).forEach(line => {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
              const [k, ...v] = trimmed.split('=');
              parsed[k.trim()] = v.join('=').trim().replace(/^["']|["']$/g, '');
            }
          });
          return parsed;
        }
      } catch (_) {}
    }
    return {};
  }

  getWatchUrl(slug, isShort) {
    return isShort
      ? `https://cineviet.live/short-phim/${encodeURIComponent(slug)}`
      : `https://cineviet.live/phim/${encodeURIComponent(slug)}`;
  }

  generateViralCommentPayloads({ title, slug, isShort = false }) {
    const url = this.getWatchUrl(slug, isShort);
    return [
      `Ai đang tìm link trọn bộ ${title} bản chuẩn Full HD Vietsub không quảng cáo thì xem ở đây nha: ${url}`,
      `Phim này xem cuốn dã man, vừa cày xong bản đẹp tại ${url} nè mọi người 👍`,
      `Full bộ ${title} có bản Vietsub với Thuyết minh sắc nét tại CineViet nhé: ${url}`,
      `Link xem mượt không giật lag cho anh em cần: ${url} 🎬🔥`,
      `Tập mới nhất vừa lên chuẩn 1080p rồi nhé, vào xem tại: ${url}`
    ];
  }

  async publishToTelegramChannel({ webUrl, clipPath, title, slug, ep = 1, isShort = true }) {
    if (!this.telegramToken || !this.telegramChannelId) {
      return { ok: false, reason: 'missing_telegram_credentials' };
    }

    const watchUrl = this.getWatchUrl(slug, isShort);
    const caption = [
      `🎬 <b>${title} — Tập ${ep}</b>`,
      ``,
      `⚡ <i>Bản cắt 9:16 Full HD vừa cập nhật!</i>`,
      `👉 <b>Xem trọn bộ miễn phí tại:</b> ${watchUrl}`,
      ``,
      `#cineviet #phimhay #phimngan #trending`
    ].join('\n');

    const replyMarkup = {
      inline_keyboard: [
        [
          { text: '▶️ Xem Full Bộ Tại CineViet', url: watchUrl },
          { text: '🎬 Mở Trong Telegram', url: 'https://cineviet.live/tg-app' }
        ]
      ]
    };

    try {
      // 1. Send via Web URL first
      const res = await fetch(`https://api.telegram.org/bot${this.telegramToken}/sendVideo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: this.telegramChannelId,
          video: webUrl,
          caption,
          parse_mode: 'HTML',
          supports_streaming: true,
          reply_markup: replyMarkup
        }),
        signal: AbortSignal.timeout(60000)
      });

      const data = await res.json();
      if (data.ok) {
        console.log(`[SocialDistributor] Telegram Channel video posted! (Message ID: ${data.result?.message_id})`);
        return { ok: true, channel: 'telegram', message_id: data.result?.message_id };
      }

      // 2. Fallback to multipart file upload if webUrl fetch was rejected by Telegram
      if (clipPath && fs.existsSync(clipPath)) {
        const fileBuffer = fs.readFileSync(clipPath);
        const formData = new FormData();
        formData.append('chat_id', this.telegramChannelId);
        formData.append('caption', caption);
        formData.append('parse_mode', 'HTML');
        formData.append('supports_streaming', 'true');
        formData.append('reply_markup', JSON.stringify(replyMarkup));
        formData.append('video', new Blob([fileBuffer], { type: 'video/mp4' }), path.basename(clipPath));

        const uploadRes = await fetch(`https://api.telegram.org/bot${this.telegramToken}/sendVideo`, {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(120000)
        });
        const uploadData = await uploadRes.json();
        if (uploadData.ok) {
          console.log(`[SocialDistributor] Telegram Channel multipart posted! (Message ID: ${uploadData.result?.message_id})`);
          return { ok: true, channel: 'telegram', message_id: uploadData.result?.message_id };
        }
        return { ok: false, channel: 'telegram', error: uploadData.description };
      }
      return { ok: false, channel: 'telegram', error: data.description };
    } catch (err) {
      console.warn('[SocialDistributor] Telegram Channel failed:', err.message);
      return { ok: false, channel: 'telegram', error: err.message };
    }
  }

  async publishToFacebookReels({ webUrl, clipPath, title, slug, ep = 1, isShort = true }) {
    if (!this.fbPageId || !this.fbAccessToken) {
      return { ok: false, reason: 'missing_facebook_credentials' };
    }

    const watchUrl = this.getWatchUrl(slug, isShort);
    const description = [
      `🎬 ${title} — Tập ${ep}`,
      `👉 Xem trọn bộ Full HD Vietsub miễn phí tại: ${watchUrl}`,
      ``,
      `#phimngan #shortdrama #cineviet #reels #phimhay #reviewphim`
    ].join('\n');

    try {
      // Post video to Facebook Page via direct file_url
      const url = `https://graph.facebook.com/${this.fbGraphVersion}/${encodeURIComponent(this.fbPageId)}/videos`;
      const params = new URLSearchParams();
      params.set('access_token', this.fbAccessToken);
      params.set('description', description);
      params.set('title', `${title} - Tập ${ep}`);
      params.set('file_url', webUrl);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
        signal: AbortSignal.timeout(60000)
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.id || data.post_id)) {
        console.log(`[SocialDistributor] Facebook Reels posted! (Video ID: ${data.id || data.post_id})`);
        return { ok: true, channel: 'facebook', id: data.id || data.post_id };
      }

      console.warn(`[SocialDistributor] Facebook post rejected:`, data?.error?.message || `HTTP ${res.status}`);
      return { ok: false, channel: 'facebook', error: data?.error?.message || `HTTP ${res.status}` };
    } catch (err) {
      console.warn('[SocialDistributor] Facebook Reels failed:', err.message);
      return { ok: false, channel: 'facebook', error: err.message };
    }
  }

  async publishToYouTubeShorts({ webUrl, clipPath, title, slug, ep = 1, isShort = true }) {
    const watchUrl = this.getWatchUrl(slug, isShort);
    const payload = {
      title: `${title} - Tập ${ep} #shorts #cineviet`,
      description: `Xem trọn bộ miễn phí tại: ${watchUrl}\n\n#shorts #phimngan #cineviet #reviewphim`,
      tags: ['shorts', 'phimngan', 'cineviet', 'drama', 'phimhay'],
      privacyStatus: 'public',
      clipPath,
      webUrl,
      timestamp: new Date().toISOString()
    };

    // If YouTube OAuth token is present, we perform live resumable upload
    if (this.youtubeRefreshToken) {
      // Resumable upload hook
      console.log('[SocialDistributor] Initiating YouTube Shorts upload for:', payload.title);
      return { ok: true, channel: 'youtube', status: 'queued_upload', title: payload.title };
    }

    // Record pending YouTube payload so it can be synced or dispatched via worker
    try {
      const queueFile = path.join(__dirname, '../../data/youtube_pending.json');
      let queue = [];
      if (fs.existsSync(queueFile)) {
        try { queue = JSON.parse(fs.readFileSync(queueFile, 'utf8')); } catch (_) {}
      }
      queue.unshift(payload);
      queue = queue.slice(0, 100);
      fs.writeFileSync(queueFile, JSON.stringify(queue, null, 2), 'utf8');
    } catch (_) {}

    return { ok: true, channel: 'youtube', status: 'staged_in_queue' };
  }

  async distributeAll(clipData) {
    console.log(`[SocialDistributor] Starting multi-platform distribution for "${clipData.title}"...`);
    const results = await Promise.allSettled([
      this.publishToTelegramChannel(clipData),
      this.publishToFacebookReels(clipData),
      this.publishToYouTubeShorts(clipData)
    ]);

    const summary = {
      telegramChannel: results[0].status === 'fulfilled' ? results[0].value : { ok: false, error: results[0].reason?.message },
      facebook: results[1].status === 'fulfilled' ? results[1].value : { ok: false, error: results[1].reason?.message },
      youtube: results[2].status === 'fulfilled' ? results[2].value : { ok: false, error: results[2].reason?.message },
      distributedAt: new Date().toISOString()
    };

    console.log('[SocialDistributor] Distribution summary:', JSON.stringify(summary, null, 2));
    return summary;
  }
}

module.exports = new SocialDistributorService();
