'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

class AutoClipService {
  constructor() {
    this.historyFile = path.join(__dirname, '../../data/clipped_history.json');
    this.clipsDir = path.join(__dirname, '../../public/clips');
    this.timer = null;
    this.running = false;
  }

  getHistory() {
    try {
      if (fs.existsSync(this.historyFile)) {
        return JSON.parse(fs.readFileSync(this.historyFile, 'utf8'));
      }
    } catch (_) {}
    return { clipped: [], updatedAt: new Date().toISOString() };
  }

  saveHistory(data) {
    try {
      const dir = path.dirname(this.historyFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      data.updatedAt = new Date().toISOString();
      fs.writeFileSync(this.historyFile, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.error('[AutoClip] Failed to save history:', err.message);
    }
  }

  isClipped(slug) {
    const history = this.getHistory();
    return history.clipped.some(item => item.slug === slug);
  }

  recordClip(entry) {
    const history = this.getHistory();
    history.clipped.unshift({
      slug: entry.slug,
      type: entry.type || 'short',
      title: entry.title,
      file: entry.file,
      url: entry.url,
      telegramMsgId: entry.telegramMsgId || null,
      createdAt: new Date().toISOString()
    });
    // Keep last 300 entries in history
    history.clipped = history.clipped.slice(0, 300);
    this.saveHistory(history);
  }

  runFfmpeg(ffmpegArgs) {
    return new Promise((resolve, reject) => {
      const proc = spawn('ffmpeg', ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stderr = '';
      proc.stderr.on('data', chunk => { stderr += chunk.toString('utf8'); });
      proc.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg exited with code ${code}.\n${stderr.slice(-600)}`));
      });
      proc.on('error', err => reject(err));
    });
  }

  async sendClipToTelegram({ clipPath, webUrl, title, slug, ep, isShort, chatId }) {
    // Disabled by administrator
    return null;
  }

  async createClip({
    slug = null,
    short = null,
    url = null,
    ep = 1,
    start = 15,
    duration = 30,
    tagline = 'Xem trọn bộ tại CineViet.live',
    out = null,
    chatId = null,
    sendTelegram = true
  } = {}) {
    if (!fs.existsSync(this.clipsDir)) fs.mkdirSync(this.clipsDir, { recursive: true });

    let streamUrl = url;
    let title = 'CineViet Clip';
    let isShort = Boolean(short);
    const activeSlug = short || slug;

    if (!streamUrl && short) {
      const shortflixService = require('./shortflixService');
      const streamData = await shortflixService.getStreams(short, ep);
      const server = streamData.servers?.find(s => !s.is_full) || streamData.servers?.[0];
      streamUrl = server?.url;
      title = `[Short Drama] ${short}`;
      isShort = true;
    } else if (!streamUrl && slug) {
      const kkphimService = require('./kkphimService');
      const detail = await kkphimService.getMovieDetail(slug);
      title = detail?.movie?.name || slug;
      for (const srv of (detail?.episodes || [])) {
        const epObj = (srv.server_data || []).find(e => parseInt(e.name, 10) === ep) || srv.server_data?.[0];
        if (epObj?.link_m3u8) {
          streamUrl = epObj.link_m3u8;
          break;
        }
      }
    }

    if (!streamUrl) {
      throw new Error(`Không tìm thấy luồng stream khả dụng cho ${activeSlug || 'clip'}`);
    }

    const baseName = (activeSlug || 'clip').replace(/[^a-z0-9_-]/gi, '-');
    const outFile = out
      ? (path.isAbsolute(out) ? out : path.join(process.cwd(), out))
      : path.join(this.clipsDir, `${baseName}-ep${ep}-${Date.now().toString().slice(-4)}.mp4`);

    let filterComplex = isShort
      ? `scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,drawtext=text='${tagline}':fontsize=36:fontcolor=yellow:x=(w-text_w)/2:y=h-160:box=1:boxcolor=black@0.65:boxborderw=12`
      : `split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10[blurred];[fg]scale=1080:-1[main];[blurred][main]overlay=(W-w)/2:(H-h)/2,drawtext=text='${tagline}':fontsize=40:fontcolor=yellow:x=(w-text_w)/2:y=h-200:box=1:boxcolor=black@0.7:boxborderw=14`;

    const ffmpegArgs = [
      '-y',
      '-ss', String(start),
      '-t', String(duration),
      '-i', streamUrl,
      '-vf', filterComplex,
      '-c:v', 'libx264',
      '-preset', 'fast',
      '-crf', '22',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      outFile
    ];

    try {
      await this.runFfmpeg(ffmpegArgs);
    } catch (err) {
      if (err.message && err.message.includes('drawtext')) {
        const fallbackFilter = isShort
          ? 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black'
          : 'split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10[blurred];[fg]scale=1080:-1[main];[blurred][main]overlay=(W-w)/2:(H-h)/2';
        ffmpegArgs[6] = fallbackFilter;
        await this.runFfmpeg(ffmpegArgs);
      } else {
        throw err;
      }
    }

    const relPath = path.relative(path.join(__dirname, '../../public'), outFile).replace(/\\/g, '/');
    const webUrl = `https://cineviet.live/${relPath}`;

    let telegramMsgId = null;
    if (sendTelegram) {
      telegramMsgId = await this.sendClipToTelegram({
        clipPath: outFile,
        webUrl,
        title,
        slug: activeSlug,
        ep,
        isShort,
        chatId
      });
    }

    let socialDistribution = null;
    try {
      const socialDistributor = require('./socialDistributorService');
      socialDistribution = await socialDistributor.distributeAll({
        clipPath: outFile,
        webUrl,
        title,
        slug: activeSlug,
        ep,
        isShort
      });
    } catch (err) {
      console.warn('[AutoClip] Social distribution error:', err.message);
    }

    this.recordClip({
      slug: activeSlug,
      type: isShort ? 'short' : 'movie',
      title,
      file: outFile,
      url: webUrl,
      telegramMsgId,
      socialDistribution
    });

    return {
      success: true,
      file: outFile,
      webUrl,
      telegramMsgId,
      socialDistribution,
      slug: activeSlug
    };
  }

  async autoPickAndProcessNextClip() {
    // Disabled by administrator
    return null;
  }

  startScheduler({ intervalMinutes = 240, initialDelayMinutes = 2 } = {}) {
    // Disabled by administrator
    return;
  }

  stopScheduler() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

module.exports = new AutoClipService();
