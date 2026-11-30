'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');

class HlsProxyService {
  constructor() {
    this.cacheDir = path.join(__dirname, '../../data/stream_cache');
    this.maxCacheBytes = 10 * 1024 * 1024 * 1024; // 10 GB disk limit
    this.maxSegmentBytes = 60 * 1024 * 1024; // 60 MB max single segment
    this.activeFetches = new Map(); // deduplicate concurrent requests for the same segment

    if (!fs.existsSync(this.cacheDir)) {
      try {
        fs.mkdirSync(this.cacheDir, { recursive: true });
      } catch (_) {}
    }
  }

  getCacheKey(url) {
    return crypto.createHash('sha256').update(String(url || '')).digest('hex');
  }

  isAllowedUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      // Block loopback and private networks
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.startsWith('10.') || host.startsWith('192.168.')) {
        return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  resolveUrl(relativeOrAbsolute, baseUri) {
    try {
      return new URL(relativeOrAbsolute, baseUri).toString();
    } catch (_) {
      return relativeOrAbsolute;
    }
  }

  rewritePlaylist(m3u8Text, basePlaylistUrl, proxyEndpoint = '/api/stream/proxy') {
    if (!m3u8Text || typeof m3u8Text !== 'string') return m3u8Text;

    const lines = m3u8Text.split(/\r?\n/);
    const rewritten = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        rewritten.push(lines[i]);
        continue;
      }

      if (line.startsWith('#')) {
        // Check for URI inside tags like #EXT-X-KEY:METHOD=...,URI="..." or #EXT-X-MAP:URI="..."
        if (line.includes('URI="')) {
          const replaced = line.replace(/URI="([^"]+)"/g, (match, uri) => {
            const abs = this.resolveUrl(uri, basePlaylistUrl);
            return `URI="${proxyEndpoint}?url=${encodeURIComponent(abs)}"`;
          });
          rewritten.push(replaced);
        } else {
          rewritten.push(line);
        }
      } else {
        // Line is a segment or child playlist URL
        const abs = this.resolveUrl(line, basePlaylistUrl);
        rewritten.push(`${proxyEndpoint}?url=${encodeURIComponent(abs)}`);
      }
    }

    return rewritten.join('\n');
  }

  getSpoofedHeaders(targetUrl, customReferer = null) {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept': '*/*',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Site': 'cross-site'
    };

    if (customReferer) {
      headers['Referer'] = customReferer;
      try { headers['Origin'] = new URL(customReferer).origin; } catch (_) {}
      return headers;
    }

    const lower = String(targetUrl || '').toLowerCase();
    if (lower.includes('phim1280') || lower.includes('nguonc')) {
      headers['Referer'] = 'https://phim.nguonc.com/';
      headers['Origin'] = 'https://phim.nguonc.com';
    } else if (lower.includes('vicdn') || lower.includes('pages.dev')) {
      headers['Referer'] = 'https://vicdn.cc/';
      headers['Origin'] = 'https://vicdn.cc';
    } else if (lower.includes('opstream') || lower.includes('phimapi') || lower.includes('opcdn')) {
      headers['Referer'] = 'https://phimapi.com/';
      headers['Origin'] = 'https://phimapi.com';
    } else if (lower.includes('ophim')) {
      headers['Referer'] = 'https://ophim1.com/';
      headers['Origin'] = 'https://ophim1.com';
    } else if (lower.includes('motchill') || lower.includes('motphim')) {
      headers['Referer'] = 'https://motchill.tv/';
      headers['Origin'] = 'https://motchill.tv';
    } else {
      try {
        const u = new URL(targetUrl);
        headers['Referer'] = `${u.origin}/`;
        headers['Origin'] = u.origin;
      } catch (_) {}
    }
    return headers;
  }

  async handleSegmentRequest(req, res, targetUrl) {
    if (!targetUrl || !this.isAllowedUrl(targetUrl)) {
      return res.status(400).type('text/plain').send('URL stream không hợp lệ hoặc bị chặn');
    }

    // 1. Anti-Hotlink & HMAC Security Verification
    const streamSecurity = require('./streamSecurityService');
    if (!streamSecurity.verifyStreamRequest(req, targetUrl)) {
      return res.status(403).type('text/plain').send('Truy cập luồng phát bị từ chối (Unauthorized stream hotlinking)');
    }

    const key = this.getCacheKey(targetUrl);
    const cacheFile = path.join(this.cacheDir, `${key}.bin`);
    const metaFile = path.join(this.cacheDir, `${key}.json`);

    // Check disk cache hit
    if (fs.existsSync(cacheFile) && fs.existsSync(metaFile)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
        const stat = fs.statSync(cacheFile);
        const contentType = meta.contentType || 'video/mp2t';

        res.set('Content-Type', contentType);
        res.set('Cache-Control', 'public, max-age=86400, immutable');
        res.set('Accept-Ranges', 'bytes');
        res.set('X-CineViet-Cache', 'HIT');

        const range = req.headers.range;
        if (range) {
          const parts = range.replace(/bytes=/, '').split('-');
          const start = parseInt(parts[0], 10);
          const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;

          if (start >= stat.size || end >= stat.size) {
            res.set('Content-Range', `bytes */${stat.size}`);
            return res.status(416).end();
          }

          res.status(206);
          res.set('Content-Range', `bytes ${start}-${end}/${stat.size}`);
          res.set('Content-Length', (end - start + 1).toString());
          const stream = fs.createReadStream(cacheFile, { start, end });
          return stream.pipe(res);
        }

        res.set('Content-Length', stat.size.toString());
        return fs.createReadStream(cacheFile).pipe(res);
      } catch (_) {
        // Fall through to upstream fetch if cache read fails
      }
    }

    // Upstream fetch (MISS) with automated Referer/Origin Spoofing
    try {
      const headers = this.getSpoofedHeaders(targetUrl, req.query.ref);
      if (req.headers.range) {
        headers['Range'] = req.headers.range;
      }

      const upstream = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(15000)
      });

      if (!upstream.ok) {
        return res.status(upstream.status).type('text/plain').send(`Upstream HTTP ${upstream.status}`);
      }

      const contentType = upstream.headers.get('content-type') || 'video/mp2t';
      const isM3u8 = contentType.includes('mpegurl') || targetUrl.includes('.m3u8');

      if (isM3u8) {
        // Playlist rewriting
        const text = await upstream.text();
        const rewritten = this.rewritePlaylist(text, targetUrl);
        res.set('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.set('Cache-Control', 'public, max-age=60');
        res.set('X-CineViet-Cache', 'BYPASS_M3U8');
        return res.send(rewritten);
      }

      // If segment is cacheable (.ts, .m4s, etc.)
      const isRange = upstream.status === 206;
      res.status(upstream.status);
      res.set('Content-Type', contentType);
      res.set('Cache-Control', 'public, max-age=86400, immutable');
      res.set('X-CineViet-Cache', 'MISS');

      const contentLen = upstream.headers.get('content-length');
      if (contentLen) res.set('Content-Length', contentLen);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.set('Content-Range', contentRange);

      if (!isRange && upstream.body) {
        // Cache full segment to disk while streaming to client
        const tmpFile = path.join(this.cacheDir, `${key}.tmp`);
        const fileStream = fs.createWriteStream(tmpFile);
        const { Readable } = require('stream');
        const nodeReadable = Readable.fromWeb(upstream.body);

        let totalBytes = 0;
        nodeReadable.on('data', chunk => {
          totalBytes += chunk.length;
          res.write(chunk);
          if (totalBytes <= this.maxSegmentBytes) {
            fileStream.write(chunk);
          }
        });

        nodeReadable.on('end', () => {
          res.end();
          fileStream.end(() => {
            if (totalBytes <= this.maxSegmentBytes) {
              try {
                fs.writeFileSync(metaFile, JSON.stringify({
                  url: targetUrl,
                  contentType,
                  size: totalBytes,
                  cachedAt: Date.now()
                }), 'utf8');
                fs.renameSync(tmpFile, cacheFile);
              } catch (_) {}
            } else {
              try { fs.unlinkSync(tmpFile); } catch (_) {}
            }
          });
        });

        nodeReadable.on('error', err => {
          try { fs.unlinkSync(tmpFile); } catch (_) {}
          if (!res.headersSent) res.status(502).end();
          else res.end();
        });
      } else if (upstream.body) {
        // Range requests are streamed without caching
        const { Readable } = require('stream');
        return Readable.fromWeb(upstream.body).pipe(res);
      } else {
        return res.end();
      }
    } catch (err) {
      if (!res.headersSent) {
        res.status(502).type('text/plain').send(`Lỗi kết nối upstream: ${err.message}`);
      } else {
        res.end();
      }
    }
  }
}

module.exports = new HlsProxyService();
