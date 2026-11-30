'use strict';

class StreamHealthService {
  constructor() {
    this.cache = new Map();
    this.ttlMs = 30 * 60 * 1000; // 30 minutes cache
    this.maxCacheSize = 5000;
  }

  isHealthy(url) {
    if (!url || typeof url !== 'string') return true;
    const entry = this.cache.get(url);
    if (!entry) return null; // unknown
    if (Date.now() - entry.checkedAt > this.ttlMs) {
      this.cache.delete(url);
      return null;
    }
    return entry.healthy;
  }

  async probeStream(url, { timeoutMs = 3500 } = {}) {
    if (!url || typeof url !== 'string') return { healthy: false, error: 'empty_url' };
    const cached = this.isHealthy(url);
    if (cached !== null) {
      return { healthy: cached, fromCache: true };
    }

    const start = Date.now();
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Range: 'bytes=0-1024',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CineViet/1.0'
        },
        signal: AbortSignal.timeout(timeoutMs)
      });

      const latencyMs = Date.now() - start;
      const isOk = res.status === 200 || res.status === 206;
      let textOk = true;
      if (isOk) {
        try {
          const chunk = await res.text();
          if (chunk && !chunk.includes('#EXTM3U') && !chunk.includes('html') && chunk.length < 20) {
            textOk = false;
          }
        } catch (_) {}
      }

      const healthy = isOk && textOk;
      this.setCached(url, healthy, res.status, latencyMs);
      return { healthy, status: res.status, latencyMs };
    } catch (err) {
      const latencyMs = Date.now() - start;
      this.setCached(url, false, 0, latencyMs, err.name || 'timeout');
      return { healthy: false, error: err.name || 'network_error', latencyMs };
    }
  }

  setCached(url, healthy, status = 0, latencyMs = 0, error = null) {
    if (this.cache.size >= this.maxCacheSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(url, {
      healthy,
      status,
      latencyMs,
      error,
      checkedAt: Date.now()
    });
  }

  async sortServersByHealth(servers = []) {
    if (!Array.isArray(servers) || servers.length <= 1) return servers;
    const scored = await Promise.all(servers.map(async (server, idx) => {
      const m3u8 = server.link_m3u8 || server.url || (Array.isArray(server.server_data) ? server.server_data[0]?.link_m3u8 : null);
      if (!m3u8) return { server, score: 0, idx };
      const probe = await this.probeStream(m3u8);
      const score = probe.healthy ? (1000 - Math.min(900, probe.latencyMs || 0)) : -100;
      return { server, score, idx };
    }));

    return scored.sort((a, b) => b.score - a.score || a.idx - b.idx).map(s => s.server);
  }

  async scanMovieStreams(slug, { kkphimService = null } = {}) {
    if (!kkphimService) kkphimService = require('./kkphimService');
    const detail = typeof kkphimService.getMovieDetail === 'function'
      ? await kkphimService.getMovieDetail(slug)
      : (typeof kkphimService.getMovie === 'function' ? await kkphimService.getMovie(slug) : null);
    const episodes = Array.isArray(detail?.episodes) ? detail.episodes : [];
    const report = [];

    for (const srv of episodes) {
      const srvName = srv.server_name || 'Server';
      const ep1 = Array.isArray(srv.server_data) ? srv.server_data[0] : null;
      if (ep1?.link_m3u8) {
        const probe = await this.probeStream(ep1.link_m3u8);
        report.push({
          server: srvName,
          type: 'hls',
          url: ep1.link_m3u8,
          healthy: probe.healthy,
          status: probe.status,
          latency: probe.latencyMs
        });
      }
    }
    return { slug, report };
  }
}

module.exports = new StreamHealthService();
