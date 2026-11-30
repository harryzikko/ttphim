'use strict';

const crypto = require('crypto');

class StreamSecurityService {
  constructor() {
    this.secret = process.env.STREAM_SECURITY_SECRET || 'cineviet_hmac_stream_armor_2026';
    this.defaultTtl = 300; // 5 minutes valid token
  }

  getClientIp(req) {
    if (!req) return '127.0.0.1';
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      return String(forwarded).split(',')[0].trim();
    }
    return req.socket?.remoteAddress || req.ip || '127.0.0.1';
  }

  generateToken(targetUrl, clientIp, exp) {
    const payload = `${targetUrl}:${clientIp}:${exp}`;
    return crypto.createHmac('sha256', this.secret).update(payload).digest('hex').slice(0, 32);
  }

  signStreamUrl(targetUrl, clientIp, ttlSeconds = this.defaultTtl) {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.generateToken(targetUrl, clientIp, exp);
    return { exp, sig };
  }

  verifyStreamRequest(req, targetUrl) {
    // 1. If security is disabled in env, allow all
    if (process.env.STREAM_SECURITY_ENABLED === 'false') return true;

    // 2. Allow if client has valid signature
    const exp = parseInt(req.query.exp, 10);
    const sig = String(req.query.sig || '');

    if (exp && sig) {
      const now = Math.floor(Date.now() / 1000);
      if (now > exp) return false; // Token expired

      const clientIp = this.getClientIp(req);
      const expectedSig = this.generateToken(targetUrl, clientIp, exp);

      // Constant time check against client IP
      if (crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expectedSig, 'utf8'))) {
        return true;
      }

      // Fallback check without IP (for mobile cellular networks with fluctuating CGNAT IPs)
      const expectedSigNoIp = this.generateToken(targetUrl, 'any', exp);
      if (crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expectedSigNoIp, 'utf8'))) {
        return true;
      }
    }

    // 3. Allow if request is internal from CineViet web/app (Same-origin or trusted Referer)
    const referer = String(req.headers['referer'] || '').toLowerCase();
    const origin = String(req.headers['origin'] || '').toLowerCase();
    const host = String(req.headers['host'] || '').toLowerCase();

    if (referer.includes('cineviet.live') || origin.includes('cineviet.live') || host.includes('localhost') || host.includes('127.0.0.1')) {
      return true;
    }

    // If request comes from unknown third-party player hotlinking our stream -> Block!
    return false;
  }
}

module.exports = new StreamSecurityService();
