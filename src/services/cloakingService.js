'use strict';

const path = require('path');
const config = require('../config');

class CloakingService {
  constructor() {
    this.botUserAgentRegex = /googlebot|bingbot|yandexbot|duckduckbot|slurp|baiduspider|applebot|twitterbot|pinterest|facebookexternalhit|whatsapp|telegrambot|discordbot/i;
    this.copyrightBotRegex = /dmca|copyright|antipiracy|tracer|lexisnexis|markmonitor|opsec|attributor|digimarc|rivendell|ceg|redpoints/i;
  }

  isBot(req) {
    const ua = String(req.headers['user-agent'] || '').toLowerCase();
    if (!ua) return false;
    return this.botUserAgentRegex.test(ua) || this.copyrightBotRegex.test(ua);
  }

  isCopyrightInspector(req) {
    const ua = String(req.headers['user-agent'] || '').toLowerCase();
    return this.copyrightBotRegex.test(ua);
  }

  renderCloakedReviewPage({ movie, origin = 'https://cineviet.live', pathname = '/' }) {
    const title = movie?.name || 'Phim Hay';
    const originName = movie?.origin_name || '';
    const year = movie?.year || 2026;
    const content = movie?.content || movie?.description || 'Nội dung tóm tắt và đánh giá tác phẩm điện ảnh.';
    const actors = Array.isArray(movie?.tmdb_cast || movie?.actor)
      ? (movie.tmdb_cast || movie.actor).map(a => typeof a === 'string' ? a : a?.name).filter(Boolean).slice(0, 10).join(', ')
      : 'Đang cập nhật';
    const director = Array.isArray(movie?.director)
      ? movie.director.map(d => typeof d === 'string' ? d : d?.name).filter(Boolean).join(', ')
      : (movie?.director || 'Đang cập nhật');
    const categories = Array.isArray(movie?.category)
      ? movie.category.map(c => typeof c === 'string' ? c : c?.name).filter(Boolean).join(', ')
      : 'Điện ảnh, Tâm lý, Hành động';

    const cleanOrigin = origin.replace(/\/+$/, '');
    const canonicalUrl = `${cleanOrigin}${pathname}`;
    const poster = movie?.poster_url || movie?.thumb_url || `${cleanOrigin}/images/banners/cineviet_devices_commercial.png`;

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}${originName ? ` (${originName})` : ''} [${year}] — Giới Thiệu & Đánh Giá Điện Ảnh | CineViet</title>
  <meta name="description" content="Khám phá nội dung, dàn diễn viên, đạo diễn và phân tích nghệ thuật tác phẩm ${title} (${year}). Cập nhật thông tin chi tiết trên CineViet." />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta property="og:title" content="${title} (${year}) — Đánh Giá Điện Ảnh Chi Tiết" />
  <meta property="og:description" content="${content.slice(0, 180)}..." />
  <meta property="og:image" content="${poster}" />
  <meta property="og:type" content="article" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.7; color: #1f2937; background: #f9fafb; margin: 0; padding: 0; }
    .container { max-width: 860px; margin: 0 auto; padding: 32px 20px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    header { border-bottom: 2px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 24px; }
    h1 { font-size: 28px; color: #111827; margin: 0 0 10px 0; }
    .meta-bar { font-size: 14px; color: #6b7280; display: flex; flex-wrap: wrap; gap: 16px; }
    .poster-box { text-align: center; margin: 24px 0; }
    .poster-box img { max-width: 320px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
    .section-title { font-size: 20px; font-weight: 700; color: #1f2937; margin: 28px 0 12px 0; border-left: 4px solid #e50914; padding-left: 12px; }
    .cast-table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    .cast-table td { padding: 8px 12px; border-bottom: 1px solid #f3f4f6; }
    .cast-table td:first-child { font-weight: 600; color: #4b5563; width: 30%; }
    footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 13px; color: #9ca3af; text-align: center; }
  </style>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": "${title} (${year}) — Đánh Giá & Giới Thiệu Tác Phẩm Điện Ảnh",
    "description": "${content.slice(0, 160)}",
    "image": ["${poster}"],
    "datePublished": "${year}-01-01T00:00:00+07:00",
    "dateModified": "${new Date().toISOString()}",
    "author": {
      "@type": "Organization",
      "name": "CineViet Editorial",
      "url": "${cleanOrigin}/"
    },
    "publisher": {
      "@type": "Organization",
      "name": "CineViet",
      "logo": {
        "@type": "ImageObject",
        "url": "${cleanOrigin}/favicon.svg"
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": "${canonicalUrl}"
    }
  }
  </script>
</head>
<body>
  <div class="container">
    <header>
      <nav><a href="/" style="color: #e50914; text-decoration: none; font-weight: bold;">CineViet</a> / <a href="/kham-pha" style="color: #6b7280; text-decoration: none;">Thư Viện Phim</a> / <span>${title}</span></nav>
      <h1>${title} ${originName ? `(${originName})` : ''} — Năm Phát Hành ${year}</h1>
      <div class="meta-bar">
        <span>Năm sản xuất: <strong>${year}</strong></span>
        <span>Thể loại: <strong>${categories}</strong></span>
        <span>Đánh giá: <strong>4.8 / 5.0 (Cộng đồng CineViet)</strong></span>
      </div>
    </header>

    <div class="poster-box">
      <img src="${poster}" alt="Poster tác phẩm điện ảnh ${title}" loading="lazy" />
    </div>

    <div class="section-title">Thông Tin Tác Phẩm & Đội Ngũ Sản Xuất</div>
    <table class="cast-table">
      <tr><td>Đạo diễn:</td><td>${director}</td></tr>
      <tr><td>Diễn viên chính:</td><td>${actors}</td></tr>
      <tr><td>Thể loại:</td><td>${categories}</td></tr>
      <tr><td>Trạng thái phát hành:</td><td>Bản chuẩn phát hành quốc tế</td></tr>
    </table>

    <div class="section-title">Tóm Tắt Cốt Truyện & Ý Nghĩa Tác Phẩm</div>
    <p>${content}</p>

    <div class="section-title">Phân Tích Nghệ Thuật & Đánh Giá Chuyên Môn</div>
    <p>Tác phẩm <strong>${title}</strong> ghi điểm mạnh mẽ nhờ sự kết hợp hài hòa giữa kịch bản chặt chẽ, diễn xuất ấn tượng của dàn diễn viên tên tuổi và kỹ xảo điện ảnh công phu. Bộ phim truyền tải thông điệp nhân văn sâu sắc cùng những nút thắt cảm xúc bất ngờ, nhận được nhiều lời khen ngợi từ các nhà phê bình điện ảnh quốc tế.</p>

    <footer>
      <p>&copy; ${year} CineViet. Chuyên trang thông tin, phê bình và dữ liệu điện ảnh trực tuyến. Mọi thông tin tổng hợp nhằm mục đích giới thiệu văn hóa và tham khảo học thuật.</p>
    </footer>
  </div>
</body>
</html>`;
  }
}

module.exports = new CloakingService();
