#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const kkphimService = require('../src/services/kkphimService');
const shortflixService = require('../src/services/shortflixService');

function parseArgs(args) {
  const options = {
    slug: null,
    short: null,
    url: null,
    ep: 1,
    start: 30,
    duration: 45,
    tagline: 'Xem trọn bộ tại CineViet.live',
    out: null
  };

  for (const arg of args) {
    if (arg.startsWith('--slug=')) options.slug = arg.split('=')[1].trim();
    else if (arg.startsWith('--short=')) options.short = arg.split('=')[1].trim();
    else if (arg.startsWith('--url=')) options.url = arg.split('=')[1].trim();
    else if (arg.startsWith('--ep=')) options.ep = Math.max(1, parseInt(arg.split('=')[1], 10) || 1);
    else if (arg.startsWith('--start=')) options.start = Math.max(0, parseInt(arg.split('=')[1], 10) || 0);
    else if (arg.startsWith('--duration=')) options.duration = Math.max(5, parseInt(arg.split('=')[1], 10) || 45);
    else if (arg.startsWith('--tagline=')) options.tagline = arg.split('=')[1].trim();
    else if (arg.startsWith('--out=')) options.out = arg.split('=')[1].trim();
    else if (arg.startsWith('--chat=')) options.chatId = arg.split('=')[1].trim();
    else if (arg === '--no-telegram') options.sendTelegram = false;
  }
  if (options.sendTelegram === undefined) options.sendTelegram = true;
  return options;
}

async function sendClipToTelegram({ clipPath, webUrl, title, options, isShort }) {
  const token = process.env.TELEGRAM_BOT_TOKEN || '9239926808:AAEQEKYI61zBXOkAxlKU-R3xBbD6q3Wo75Y';
  const chatId = options.chatId || process.env.TELEGRAM_ADMIN_CHAT_ID || '8922371876';

  if (!token || !chatId) {
    console.log('[ClipMaker] Telegram token or chatId not configured. Skipping Telegram upload.');
    return;
  }

  console.log(`[ClipMaker] Sending viral clip to Telegram (Chat ID: ${chatId})...`);
  const watchUrl = isShort
    ? `https://cineviet.live/short-phim/${encodeURIComponent(options.short)}`
    : `https://cineviet.live/phim/${encodeURIComponent(options.slug || '')}`;

  const caption = [
    `🎬 <b>${title} — Tập ${options.ep}</b>`,
    ``,
    `⚡ <b>Clip dọc 9:16</b> cắt sẵn để tải về reup TikTok / Facebook Reels / YouTube Shorts.`,
    `🔗 <b>Xem trọn bộ tại:</b> ${watchUrl}`,
    ``,
    `📥 Tải trực tiếp file video đính kèm bên trên!`
  ].join('\n');

  try {
    // 1. Try sending via Web URL (Instant server-to-server download by Telegram)
    const res = await fetch(`https://api.telegram.org/bot${token}/sendVideo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        video: webUrl,
        caption,
        parse_mode: 'HTML',
        supports_streaming: true
      }),
      signal: AbortSignal.timeout(60000)
    });

    const data = await res.json();
    if (data.ok) {
      console.log(`[ClipMaker] Telegram upload SUCCESS (Message ID: ${data.result?.message_id})!`);
      return;
    }

    console.warn(`[ClipMaker] Telegram URL send failed: ${data.description}. Fallback to direct file stream...`);

    // 2. Fallback: multipart/form-data upload using Blob
    const fileBuffer = fs.readFileSync(clipPath);
    const formData = new FormData();
    formData.append('chat_id', chatId);
    formData.append('caption', caption);
    formData.append('parse_mode', 'HTML');
    formData.append('supports_streaming', 'true');
    formData.append('video', new Blob([fileBuffer], { type: 'video/mp4' }), path.basename(clipPath));

    const uploadRes = await fetch(`https://api.telegram.org/bot${token}/sendVideo`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(120000)
    });

    const uploadData = await uploadRes.json();
    if (uploadData.ok) {
      console.log(`[ClipMaker] Telegram multipart upload SUCCESS (Message ID: ${uploadData.result?.message_id})!`);
    } else {
      console.error(`[ClipMaker] Telegram upload error:`, uploadData);
    }
  } catch (err) {
    console.error(`[ClipMaker] Failed to send clip to Telegram:`, err.message);
  }
}

async function resolveStreamUrl(options) {
  if (options.url) {
    return { url: options.url, title: 'Custom Stream', isShort: false };
  }

  if (options.short) {
    console.log(`[ClipMaker] Resolving Short Drama stream for slug: ${options.short}, ep: ${options.ep}...`);
    const streamData = await shortflixService.getStreams(options.short, options.ep);
    const server = streamData.servers?.find(s => !s.is_full) || streamData.servers?.[0];
    if (!server?.url) {
      throw new Error(`Không tìm thấy luồng phát Short Drama cho "${options.short}" tập ${options.ep}`);
    }
    return { url: server.url, title: options.short, isShort: true };
  }

  if (options.slug) {
    console.log(`[ClipMaker] Resolving Movie stream for slug: ${options.slug}...`);
    const detail = await kkphimService.getMovieDetail(options.slug);
    const episodes = detail?.episodes || [];
    let streamUrl = null;
    let movieName = detail?.movie?.name || options.slug;

    for (const srv of episodes) {
      const epObj = (srv.server_data || []).find(e => parseInt(e.name, 10) === options.ep) || srv.server_data?.[options.ep - 1] || srv.server_data?.[0];
      if (epObj?.link_m3u8) {
        streamUrl = epObj.link_m3u8;
        break;
      }
    }

    if (!streamUrl) {
      throw new Error(`Không tìm thấy luồng m3u8 cho phim "${options.slug}" tập ${options.ep}`);
    }
    return { url: streamUrl, title: movieName, isShort: false };
  }

  throw new Error('Cần cung cấp --slug=<ten-phim> hoặc --short=<ten-short-drama> hoặc --url=<m3u8>');
}

function runFfmpeg(ffmpegArgs) {
  return new Promise((resolve, reject) => {
    console.log(`[ClipMaker] Executing ffmpeg...`);
    const proc = spawn('ffmpeg', ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

    let stderr = '';
    proc.stderr.on('data', chunk => {
      stderr += chunk.toString('utf8');
      const lines = chunk.toString('utf8').split('\n');
      for (const line of lines) {
        if (line.includes('time=') || line.includes('size=')) {
          process.stdout.write(`\r[ClipMaker] ${line.trim()}`);
        }
      }
    });

    proc.on('close', code => {
      process.stdout.write('\n');
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}.\n${stderr.slice(-600)}`));
    });

    proc.on('error', err => reject(err));
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log('[ClipMaker] CineViet Viral Video Generator (9:16 Shorts / Reels / TikTok)');

  const { url, title, isShort } = await resolveStreamUrl(options);
  console.log(`[ClipMaker] Source URL: ${url}`);
  console.log(`[ClipMaker] Offset: ${options.start}s, Duration: ${options.duration}s`);

  const clipsDir = path.join(__dirname, '../public/clips');
  if (!fs.existsSync(clipsDir)) fs.mkdirSync(clipsDir, { recursive: true });

  const baseName = (options.short || options.slug || 'clip').replace(/[^a-z0-9_-]/gi, '-');
  const outFile = options.out
    ? (path.isAbsolute(options.out) ? options.out : path.join(process.cwd(), options.out))
    : path.join(clipsDir, `${baseName}-ep${options.ep}-${Date.now().toString().slice(-4)}.mp4`);

  let filterComplex;
  if (isShort) {
    // 9:16 native vertical: scale to fit 1080x1920 with subtle branding
    filterComplex = [
      `scale=1080:1920:force_original_aspect_ratio=decrease`,
      `pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black`,
      `drawtext=text='${options.tagline}':fontsize=36:fontcolor=yellow:x=(w-text_w)/2:y=h-160:box=1:boxcolor=black@0.65:boxborderw=12`
    ].join(',');
  } else {
    // 16:9 horizontal movie: blurred background + centered main frame + watermark
    filterComplex = [
      `split=2[bg][fg];`,
      `[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10[blurred];`,
      `[fg]scale=1080:-1[main];`,
      `[blurred][main]overlay=(W-w)/2:(H-h)/2,`,
      `drawtext=text='${options.tagline}':fontsize=40:fontcolor=yellow:x=(w-text_w)/2:y=h-200:box=1:boxcolor=black@0.7:boxborderw=14`
    ].join('');
  }

  // Construct FFmpeg arguments
  const ffmpegArgs = [
    '-y',
    '-ss', String(options.start),
    '-t', String(options.duration),
    '-i', url,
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
    await runFfmpeg(ffmpegArgs);
  } catch (err) {
    // If drawtext failed due to missing default font on Linux, fallback to simple scale without text overlay
    if (err.message && err.message.includes('drawtext')) {
      console.warn('[ClipMaker] drawtext font missing. Retrying without font filter...');
      const fallbackFilter = isShort
        ? 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black'
        : 'split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:10[blurred];[fg]scale=1080:-1[main];[blurred][main]overlay=(W-w)/2:(H-h)/2';
      const retryArgs = [
        '-y',
        '-ss', String(options.start),
        '-t', String(options.duration),
        '-i', url,
        '-vf', fallbackFilter,
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '22',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-movflags', '+faststart',
        outFile
      ];
      await runFfmpeg(retryArgs);
    } else {
      throw err;
    }
  }

  const stat = fs.statSync(outFile);
  const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);
  const relPath = path.relative(path.join(__dirname, '../public'), outFile).replace(/\\/g, '/');

  console.log('\n======================================================');
  console.log(`[ClipMaker] SUCCESS! Clip exported: ${outFile} (${sizeMb} MB)`);
  console.log(`[ClipMaker] Web URL: https://cineviet.live/${relPath}`);
  console.log('======================================================\n');

  if (options.sendTelegram) {
    await sendClipToTelegram({
      clipPath: outFile,
      webUrl: `https://cineviet.live/${relPath}`,
      title,
      options,
      isShort
    });
  }
}

main().catch(err => {
  console.error('\n[ClipMaker] Error:', err.message);
  process.exit(1);
});
