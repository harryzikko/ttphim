const config = require('../config');

const DEFAULT_GENRES = [
  'Tổng tài', 'Cổ đại', 'Tâm lý', 'Ngôn tình', 'Khoa học viễn tưởng',
  'Lồng tiếng', 'Hài hước', 'Nữ cường', 'Huyền huyễn', 'Tội phạm',
  'Xuyên không', 'Thanh xuân', 'Hành động', 'Kinh dị', 'Gia Đình',
  'Bí ẩn', 'Dân quốc', 'Trọng sinh', 'Cưới trước yêu sau', 'Hành động ly kỳ',
  'Hiện đại', 'Báo thù', 'Thể thao', 'Em bé', 'Ngược luyến',
  'Sủng ngọt', 'Hiểu lầm', 'Hào môn', 'Tìm người thân', 'Quân phiệt',
  'Vươn lên từ số không', 'Tái hợp', 'Sự trở lại', 'Tâm lý tình cảm',
  'Trưởng thành', 'Khác'
];

const GENRE_SLUG_MAP = {
  'tong-tai': 'Tổng tài',
  'co-dai': 'Cổ đại',
  'tam-ly': 'Tâm lý',
  'ngon-tinh': 'Ngôn tình',
  'khoa-hoc-vien-tuong': 'Khoa học viễn tưởng',
  'hai-huoc': 'Hài hước',
  'nu-cuong': 'Nữ cường',
  'huyen-huyen': 'Huyền huyễn',
  'toi-pham': 'Tội phạm',
  'xuyen-khong': 'Xuyên không',
  'thanh-xuan': 'Thanh xuân',
  'hanh-dong': 'Hành động',
  'kinh-di': 'Kinh dị',
  'gia-dinh': 'Gia Đình',
  'bi-an': 'Bí ẩn',
  'dan-quoc': 'Dân quốc',
  'trong-sinh': 'Trọng sinh',
  'cuoi-truoc-yeu-sau': 'Cưới trước yêu sau',
  'hanh-dong-ly-ky': 'Hành động ly kỳ',
  'hien-dai': 'Hiện đại',
  'bao-thu': 'Báo thù',
  'the-thao': 'Thể thao',
  'em-be': 'Em bé',
  'nguoc-luyen': 'Ngược luyến',
  'sung-ngot': 'Sủng ngọt',
  'hieu-lam': 'Hiểu lầm',
  'khac': 'Khác',
  'hao-mon': 'Hào môn',
  'tim-nguoi-than': 'Tìm người thân',
  'quan-phiet': 'Quân phiệt',
  'vuon-len-tu-so-khong': 'Vươn lên từ số không',
  'tai-hop': 'Tái hợp',
  'su-tro-lai': 'Sự trở lại',
  'tam-ly-tinh-cam': 'Tâm lý tình cảm',
  'truong-thanh': 'Trưởng thành'
};

function toGenreSlug(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  for (const [slug, name] of Object.entries(GENRE_SLUG_MAP)) {
    if (clean === slug || clean === name.toLowerCase()) return slug;
  }
  return clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'khac';
}

const ALLOWED_SUBTITLE_HOSTS = new Set([
  'shortflix.notthingp.workers.dev',
  'shortlink.alokillgtv.workers.dev',
  'www.shortflix.net',
  'shortflix.net'
]);

const SAFE_SLUG_RE = /^[a-zA-Z0-9._-]{1,140}$/;

function normalizeSlug(raw) {
  let clean = String(raw || '').trim();
  if (clean.startsWith('shortflix:')) clean = clean.slice('shortflix:'.length);
  if (!SAFE_SLUG_RE.test(clean) || clean.includes('..')) return null;
  return clean;
}

function isAllowedUpstreamUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_SUBTITLE_HOSTS.has(host)) return true;
    return (
      host === 'nsstorage.space' ||
      host.endsWith('.nsstorage.space') ||
      host === 'shortflix.net' ||
      host.endsWith('.shortflix.net')
    );
  } catch {
    return false;
  }
}

function normalizeSubtitleToVtt(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!raw) return 'WEBVTT\n\n';
  if (/^WEBVTT\b/i.test(raw)) return `${raw}\n`;
  // Convert SRT comma timestamps (00:00:01,500) to WebVTT dots (00:00:01.500)
  const converted = raw.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return `WEBVTT\n\n${converted}\n`;
}

function buildFallbackPosterUrl(posterUrl, slug = '') {
  const raw = String(posterUrl || '').trim();
  if (!raw || !isAllowedUpstreamUrl(raw)) return '';
  try {
    const parsed = new URL(raw);
    const match = parsed.pathname.match(/^\/([^/]+)\/((?:[a-z]{2}(?:_[A-Z]{2})?)\/.+)$/);
    if (!match) return '';
    const firstSeg = match[1];
    const cleanSlug = normalizeSlug(slug);
    if (cleanSlug && firstSeg !== cleanSlug) return '';
    parsed.pathname = `/${firstSeg}/1/${match[2]}`;
    return parsed.href;
  } catch {
    return '';
  }
}

function resolveHlsUri(rawUri, baseUrl) {
  const trimmed = String(rawUri || '').trim();
  if (!trimmed) return '';
  if (!baseUrl) return trimmed;
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return trimmed;
  }
}

function normalizeHlsPlaylist(text, baseUrl = '') {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  let maxVersion = null;
  let maxTargetDuration = null;
  let mediaSequence = null;
  let playlistType = null;
  let hasIndependentSegments = false;
  let hasEndList = false;
  const bodyLines = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === '#EXTM3U') continue;

    let match;
    if ((match = line.match(/^#EXT-X-VERSION:(\d+)/i))) {
      const v = Number.parseInt(match[1], 10);
      if (Number.isFinite(v)) maxVersion = maxVersion === null ? v : Math.max(maxVersion, v);
      continue;
    }
    if ((match = line.match(/^#EXT-X-TARGETDURATION:(\d+)/i))) {
      const td = Number.parseInt(match[1], 10);
      if (Number.isFinite(td)) maxTargetDuration = maxTargetDuration === null ? td : Math.max(maxTargetDuration, td);
      continue;
    }
    if ((match = line.match(/^#EXT-X-MEDIA-SEQUENCE:(\d+)/i))) {
      if (mediaSequence === null) mediaSequence = Number.parseInt(match[1], 10);
      continue;
    }
    if ((match = line.match(/^#EXT-X-PLAYLIST-TYPE:(.+)$/i))) {
      if (playlistType === null) playlistType = match[1].trim();
      continue;
    }
    if (/^#EXT-X-INDEPENDENT-SEGMENTS\b/i.test(line)) {
      hasIndependentSegments = true;
      continue;
    }
    if (/^#EXT-X-ENDLIST\b/i.test(line)) {
      hasEndList = true;
      continue;
    }
    if (/^#EXT-X-DISCONTINUITY\b/i.test(line)) {
      if (bodyLines.length > 0 && bodyLines[bodyLines.length - 1] !== '#EXT-X-DISCONTINUITY') {
        bodyLines.push('#EXT-X-DISCONTINUITY');
      }
      continue;
    }
    if (line.startsWith('#')) {
      if (/^#EXT-X-(?:KEY|MAP):/i.test(line) && baseUrl) {
        bodyLines.push(line.replace(/URI="([^"]+)"/i, (_, u) => `URI="${resolveHlsUri(u, baseUrl)}"`));
      } else {
        bodyLines.push(line);
      }
      continue;
    }

    bodyLines.push(resolveHlsUri(line, baseUrl));
  }

  while (bodyLines.length > 0 && bodyLines[bodyLines.length - 1] === '#EXT-X-DISCONTINUITY') {
    bodyLines.pop();
  }

  const out = ['#EXTM3U'];
  if (maxVersion !== null) out.push(`#EXT-X-VERSION:${maxVersion}`);
  if (maxTargetDuration !== null) out.push(`#EXT-X-TARGETDURATION:${maxTargetDuration}`);
  if (mediaSequence !== null) out.push(`#EXT-X-MEDIA-SEQUENCE:${mediaSequence}`);
  if (playlistType !== null) out.push(`#EXT-X-PLAYLIST-TYPE:${playlistType}`);
  if (hasIndependentSegments) out.push('#EXT-X-INDEPENDENT-SEGMENTS');
  out.push(...bodyLines);
  if (hasEndList) out.push('#EXT-X-ENDLIST');
  return `${out.join('\n')}\n`;
}

function extractVideosFromHtml(html) {
  if (!html || typeof html !== 'string') return [];
  const nextFLines = [];
  const regex = /self\.__next_f\.push\(\[(\d+),"(.*?)"\]\)/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    nextFLines.push(match[2]);
  }
  const textToScan = nextFLines.length > 0
    ? nextFLines.join('\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
    : html.replace(/\\"/g, '"');

  const objRegex = /\{"id":"\d+","title":"([^"]+)","description":"([^"]*)","slug":"([^"]+)","thumbnailUrl":"([^"]+)"[^}]*\}/g;
  const items = [];
  const seen = new Set();
  let om;
  while ((om = objRegex.exec(textToScan)) !== null) {
    const slug = normalizeSlug(om[3]);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    const name = om[1].trim();
    const desc = om[2].trim();
    const poster = om[4].trim();
    const epMatch = desc.match(/(\d{1,4})\s*(?:tập|t\\u1eadp|tap|episodes?|eps?)/i);

    items.push({
      id: `shortflix:${slug}`,
      slug,
      name,
      poster_url: poster,
      poster_fallback_url: buildFallbackPosterUrl(poster, slug) || poster,
      description: desc,
      poster_shape: 'poster',
      episode_count_hint: epMatch ? Number.parseInt(epMatch[1], 10) : null
    });
  }
  return items;
}

class ShortflixService {
  constructor({
    baseUrl = () => config.SHORTFLIX_BASE_URL,
    fetcher = globalThis.fetch
  } = {}) {
    this.getBaseUrl = typeof baseUrl === 'function' ? baseUrl : () => String(baseUrl || '');
    this.fetcher = fetcher;
    this.cache = new Map();
  }

  getCached(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  setCached(key, value, ttlMs) {
    if (this.cache.size >= 500) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  }

  async fetchJson(relativePath, ttlMs = 300000) {
    const cacheKey = `json:${relativePath}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const root = String(this.getBaseUrl() || '').replace(/\/+$/, '');
    if (!root) throw Object.assign(new Error('ShortFlix URL not configured'), { status: 503 });

    const res = await this.fetcher(`${root}${relativePath}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CineViet/1.0 (+https://cineviet.live)'
      },
      signal: AbortSignal.timeout(12000)
    });

    if (!res.ok) {
      throw Object.assign(new Error(`ShortFlix upstream HTTP ${res.status}`), { status: res.status >= 500 ? 502 : res.status });
    }
    const data = await res.json();
    return this.setCached(cacheKey, data, ttlMs);
  }

  mapSearchItem(it) {
    if (!it) return null;
    const slug = normalizeSlug(it.slug);
    if (!slug) return null;
    const desc = String(it.description || '').trim();
    const epMatch = desc.match(/(\d{1,4})\s*(?:tập|t\\u1eadp|tap|episodes?|eps?)/i);
    const posterUrl = String(it.thumbnailUrl || it.cover || '').trim();
    return {
      id: `shortflix:${slug}`,
      slug,
      name: String(it.title || slug).trim(),
      poster_url: posterUrl,
      poster_fallback_url: buildFallbackPosterUrl(posterUrl, slug) || posterUrl,
      description: desc,
      poster_shape: 'poster',
      episode_count_hint: epMatch ? Number.parseInt(epMatch[1], 10) : null
    };
  }

  mapSearchItems(items) {
    if (!Array.isArray(items)) return [];
    const seen = new Set();
    const result = [];
    for (const it of items) {
      if (!it?.slug || seen.has(it.slug)) continue;
      seen.add(it.slug);
      const mapped = this.mapSearchItem(it);
      if (mapped) result.push(mapped);
    }
    return result;
  }

  async getGenres() {
    const cached = this.getCached('genres:list');
    if (cached) return cached;

    // 1. Try /api/genres from shortflix.net
    try {
      const root = String(this.getBaseUrl() || '').replace(/\/+$/, '');
      const res = await this.fetcher(`${root}/api/genres`, {
        headers: { Accept: 'application/json', 'User-Agent': 'CineViet/1.0 (+https://cineviet.live)' },
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const viNames = data.map(g => {
            const vi = g.translates?.find(t => t.lang === 'vi_VN');
            return vi?.name || g.name;
          }).filter(Boolean);
          if (viNames.length > 0) {
            return this.setCached('genres:list', viNames, 86400000);
          }
        }
      }
    } catch (_) {}

    // 2. Try legacy manifest.json (for mock tests or stremio addons)
    try {
      const manifest = await this.fetchJson('/manifest.json', 3600000);
      const extra = manifest?.catalogs?.[0]?.extra || [];
      const genreExtra = extra.find(e => e?.name === 'genre' && Array.isArray(e.options));
      if (genreExtra && genreExtra.options.length > 0) {
        return this.setCached('genres:list', genreExtra.options.map(v => String(v)), 3600000);
      }
    } catch (_) {}

    return [...DEFAULT_GENRES];
  }

  async getCatalog({ page = 1, genre = '', keyword = '', limit = 24 } = {}) {
    const cleanPage = Math.max(1, Number.parseInt(page, 10) || 1);
    const cleanLimit = Math.min(48, Math.max(6, Number.parseInt(limit, 10) || 24));
    const cleanGenre = String(genre || '').trim();
    const cleanKeyword = String(keyword || '').trim();

    const root = String(this.getBaseUrl() || '').replace(/\/+$/, '');
    const isWorkersDev = root.includes('workers.dev');

    // 1. If using shortflix.net:
    if (!isWorkersDev) {
      const cacheKey = `catalog:api:${cleanGenre}:${cleanKeyword}`;
      let allItems = this.getCached(cacheKey);

      if (!allItems) {
        allItems = [];
        try {
          if (cleanKeyword) {
            // User search
            const u = `${root}/api/search?lang=vi_VN&q=${encodeURIComponent(cleanKeyword)}&limit=100`;
            const res = await this.fetcher(u, {
              headers: {
                'X-Locale': 'vi_VN',
                'Accept-Language': 'vi_VN',
                'User-Agent': 'Mozilla/5.0'
              },
              signal: AbortSignal.timeout(10000)
            });
            if (res.ok) {
              const j = await res.json();
              allItems = this.mapSearchItems(j.items);
            }
          } else if (cleanGenre && cleanGenre !== 'all') {
            // Genre filter
            let u;
            if (cleanGenre.toLowerCase() === 'lồng tiếng' || cleanGenre.toLowerCase() === 'long-tieng') {
              u = `${root}/api/search?lang=vi_VN&q=${encodeURIComponent('lồng tiếng')}&limit=100`;
            } else {
              const gSlug = toGenreSlug(cleanGenre);
              u = `${root}/api/search?lang=vi_VN&genre=${encodeURIComponent(gSlug)}&limit=100`;
            }
            const res = await this.fetcher(u, {
              headers: {
                'X-Locale': 'vi_VN',
                'Accept-Language': 'vi_VN',
                'User-Agent': 'Mozilla/5.0'
              },
              signal: AbortSignal.timeout(10000)
            });
            if (res.ok) {
              const j = await res.json();
              allItems = this.mapSearchItems(j.items);
            }
          } else {
            // "all" - query multiple sortings to build a catalog with 300+ films
            const sorts = ['published_at', 'week_view_count', 'day_view_count', 'last_episode_at'];
            const seen = new Set();
            for (const s of sorts) {
              try {
                const u = `${root}/api/search?lang=vi_VN&sortBy=${s}&limit=100`;
                const res = await this.fetcher(u, {
                  headers: {
                    'X-Locale': 'vi_VN',
                    'Accept-Language': 'vi_VN',
                    'User-Agent': 'Mozilla/5.0'
                  },
                  signal: AbortSignal.timeout(8000)
                });
                if (res.ok) {
                  const j = await res.json();
                  for (const it of (j.items || [])) {
                    if (it.slug && !seen.has(it.slug)) {
                      seen.add(it.slug);
                      const mapped = this.mapSearchItem(it);
                      if (mapped) allItems.push(mapped);
                    }
                  }
                }
              } catch (_) {}
            }
          }
        } catch (_) {}

        // Fallback to HTML extraction if /api/search returned empty
        if (!Array.isArray(allItems) || allItems.length === 0) {
          try {
            let pathUrl = '/vi/home';
            if (cleanKeyword) pathUrl = `/vi/search?q=${encodeURIComponent(cleanKeyword)}`;
            else if (cleanGenre && cleanGenre !== 'all') pathUrl = `/vi/genres/${toGenreSlug(cleanGenre)}`;

            const res = await this.fetcher(`${root}${pathUrl}`, {
              headers: { 'User-Agent': 'Mozilla/5.0' },
              signal: AbortSignal.timeout(10000)
            });
            if (res.ok) {
              allItems = extractVideosFromHtml(await res.text());
            }
          } catch (_) {}
        }

        if (!Array.isArray(allItems)) allItems = [];
        this.setCached(cacheKey, allItems, 300000);
      }

      const genres = await this.getGenres();
      const offset = (cleanPage - 1) * cleanLimit;
      const slice = allItems.slice(offset, offset + cleanLimit);
      const hasMore = offset + cleanLimit < allItems.length;

      return {
        items: slice,
        genres,
        pagination: {
          page: cleanPage,
          limit: cleanLimit,
          batchCount: allItems.length,
          hasMore
        }
      };
    }

    // 2. Legacy stremio catalog support (for mock tests)
    const offsetGlobal = (cleanPage - 1) * cleanLimit;
    const batchSkip = Math.floor(offsetGlobal / 100) * 100;
    const localOffset = offsetGlobal - batchSkip;

    const extras = [];
    if (cleanKeyword) {
      extras.push(`search=${encodeURIComponent(cleanKeyword)}`);
    } else if (cleanGenre && cleanGenre !== 'all') {
      extras.push(`genre=${encodeURIComponent(cleanGenre)}`);
    }
    if (batchSkip > 0) {
      extras.push(`skip=${batchSkip}`);
    }

    const extraSegment = extras.length > 0 ? `/${extras.join('&')}` : '';
    const [genres, raw] = await Promise.all([
      this.getGenres(),
      this.fetchJson(`/catalog/series/shortflix${extraSegment}.json`, 300000)
    ]);

    const allMetas = Array.isArray(raw?.metas) ? raw.metas : [];
    const slice = allMetas.slice(localOffset, localOffset + cleanLimit);
    const items = slice
      .map(meta => {
        const slug = normalizeSlug(meta?.id);
        if (!slug) return null;
        const desc = String(meta?.description || '').trim();
        const epMatch = desc.match(/(\d{1,4})\s*(?:tập|t\\u1eadp|tap|episodes?|eps?)/i);
        const posterUrl = String(meta?.poster || '').trim();
        return {
          id: `shortflix:${slug}`,
          slug,
          name: String(meta?.name || slug).trim(),
          poster_url: posterUrl,
          poster_fallback_url: buildFallbackPosterUrl(posterUrl, slug),
          description: desc,
          poster_shape: String(meta?.posterShape || 'poster'),
          episode_count_hint: epMatch ? Number.parseInt(epMatch[1], 10) : null
        };
      })
      .filter(Boolean);

    const hasMore = (localOffset + cleanLimit < allMetas.length) || allMetas.length >= 100;
    return {
      items,
      genres,
      pagination: {
        page: cleanPage,
        limit: cleanLimit,
        batchCount: allMetas.length,
        hasMore
      }
    };
  }

  async getDetail(rawSlug) {
    const slug = normalizeSlug(rawSlug);
    if (!slug) throw Object.assign(new Error('Mã phim ngắn không hợp lệ'), { status: 400 });

    const root = String(this.getBaseUrl() || '').replace(/\/+$/, '');
    const isWorkersDev = root.includes('workers.dev');

    // 1. Try shortflix.net direct API
    if (!isWorkersDev) {
      const cacheKey = `detail:net:${slug}`;
      const cached = this.getCached(cacheKey);
      if (cached) return cached;

      try {
        const res = await this.fetcher(`${root}/api/videos/${encodeURIComponent(slug)}`, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'CineViet/1.0 (+https://cineviet.live)'
          },
          signal: AbortSignal.timeout(12000)
        });

        if (res.ok) {
          const data = await res.json();
          if (data && (data.title || data.slug || data.id)) {
            const rawVideos = Array.isArray(data.episodes) ? data.episodes : [];
            const episodes = rawVideos.map((v, idx) => {
              const epNum = Number.parseInt(v?.episodeNumber, 10) || (idx + 1);
              const primaryVersion = Array.isArray(v?.versions) && v.versions.length > 0 ? v.versions[0] : null;
              return {
                episode: epNum,
                video_id: `shortflix:${slug}:${epNum}`,
                title: String(v?.title || `Tập ${epNum}`).trim(),
                thumbnail_url: String(v?.thumbnailUrl || data.thumbnailUrl || '').trim(),
                released: v?.createdAt || null,
                video_url: primaryVersion?.videoUrl || '',
                quality: primaryVersion?.quality || '1080p',
                subtitles: Array.isArray(primaryVersion?.subtitles) ? primaryVersion.subtitles : []
              };
            }).sort((a, b) => a.episode - b.episode);

            const posterUrl = String(data.thumbnailUrl || '').trim();
            const ep1Thumb = String(episodes[0]?.thumbnail_url || '').trim();
            const fallbackPoster = (ep1Thumb && ep1Thumb !== posterUrl)
              ? ep1Thumb
              : (buildFallbackPosterUrl(posterUrl, slug) || posterUrl);

            const result = {
              item: {
                id: `shortflix:${slug}`,
                slug,
                name: String(data.title || slug).trim(),
                description: String(data.description || '').trim(),
                poster_url: posterUrl,
                poster_fallback_url: fallbackPoster,
                background_url: posterUrl,
                total_episodes: episodes.length
              },
              episodes
            };
            return this.setCached(cacheKey, result, 900000);
          }
        }
      } catch (_) {}
    }

    // 2. Legacy / meta / series fallback
    const data = await this.fetchJson(`/meta/series/${encodeURIComponent(`shortflix:${slug}`)}.json`, 900000);
    const meta = data?.meta;
    if (!meta || !meta.id) {
      throw Object.assign(new Error('Không tìm thấy phim ngắn'), { status: 404 });
    }

    const rawVideos = Array.isArray(meta.videos) ? meta.videos : [];
    const episodes = rawVideos
      .map((v, idx) => {
        const epNum = Number.parseInt(v?.episode, 10) || (idx + 1);
        return {
          episode: epNum,
          video_id: String(v?.id || `shortflix:${slug}:${epNum}`),
          title: String(v?.title || `Tập ${epNum}`),
          thumbnail_url: String(v?.thumbnail || meta.poster || '').trim(),
          released: v?.released || null
        };
      })
      .sort((a, b) => a.episode - b.episode);

    const posterUrl = String(meta.poster || '').trim();
    const ep1Thumb = String(episodes[0]?.thumbnail_url || '').trim();
    const fallbackPoster = (ep1Thumb && ep1Thumb !== posterUrl)
      ? ep1Thumb
      : buildFallbackPosterUrl(posterUrl, slug);

    return {
      item: {
        id: `shortflix:${slug}`,
        slug,
        name: String(meta.name || slug).trim(),
        description: String(meta.description || '').trim(),
        poster_url: posterUrl,
        poster_fallback_url: fallbackPoster,
        background_url: String(meta.background || posterUrl).trim(),
        total_episodes: episodes.length
      },
      episodes
    };
  }

  async getStreams(rawSlug, episode = 1) {
    const slug = normalizeSlug(rawSlug);
    const ep = Math.max(1, Number.parseInt(episode, 10) || 1);
    if (!slug) throw Object.assign(new Error('Mã phim ngắn không hợp lệ'), { status: 400 });

    const root = String(this.getBaseUrl() || '').replace(/\/+$/, '');
    const isWorkersDev = root.includes('workers.dev');

    // 1. Try shortflix.net via cached detail
    if (!isWorkersDev) {
      try {
        const detail = await this.getDetail(slug);
        const epObj = detail?.episodes?.find(e => e.episode === ep) || detail?.episodes?.[ep - 1];
        if (epObj?.video_url && isAllowedUpstreamUrl(epObj.video_url)) {
          const subs = (Array.isArray(epObj.subtitles) ? epObj.subtitles : [])
            .filter(sub => sub && typeof sub.url === 'string' && isAllowedUpstreamUrl(sub.url))
            .slice(0, 2)
            .map((sub, i) => ({
              id: String(sub.id || `sub-${i}`),
              lang: String(sub.lang || 'vi'),
              label: 'Tiếng Việt',
              proxy_url: `/api/shortflix/subtitle?url=${encodeURIComponent(sub.url)}`
            }));

          const servers = [
            {
              name: `Tập lẻ • Tập ${ep}`,
              raw_title: epObj.quality || '1080p',
              is_full: false,
              url: epObj.video_url,
              subtitles: subs
            }
          ];

          if (detail.episodes && detail.episodes.length > 1) {
            servers.push({
              name: 'Bản Full (Gộp tất cả tập)',
              raw_title: 'Full Series',
              is_full: true,
              url: `/api/shortflix/playlist?slug=${encodeURIComponent(slug)}`,
              subtitles: []
            });
          }

          return { slug, episode: ep, servers };
        }
      } catch (_) {}
    }

    // 2. Legacy stremio stream fallback
    const videoId = `shortflix:${slug}:${ep}`;
    const data = await this.fetchJson(`/stream/series/${encodeURIComponent(videoId)}.json`, 300000);
    const rawStreams = Array.isArray(data?.streams) ? data.streams : [];

    const servers = rawStreams
      .filter(s => s && typeof s.url === 'string' && isAllowedUpstreamUrl(s.url))
      .map(s => {
        const rawName = String(s.name || 'Server').trim();
        const rawTitle = String(s.title || rawName).trim();
        const isFull = /full/i.test(rawName) || /full/i.test(rawTitle);
        const displayName = isFull ? 'Bản Full (Gộp tất cả tập)' : `Tập lẻ • Tập ${ep}`;

        const subs = (Array.isArray(s.subtitles) ? s.subtitles : [])
          .filter(sub => sub && typeof sub.url === 'string' && isAllowedUpstreamUrl(sub.url))
          .slice(0, 2)
          .map((sub, i) => ({
            id: String(sub.id || `sub-${i}`),
            lang: String(sub.lang || 'vi'),
            label: 'Tiếng Việt',
            proxy_url: `/api/shortflix/subtitle?url=${encodeURIComponent(sub.url)}`
          }));

        return {
          name: displayName,
          raw_title: rawTitle,
          is_full: isFull,
          url: isFull ? `/api/shortflix/playlist?url=${encodeURIComponent(s.url)}` : s.url,
          subtitles: subs
        };
      })
      // Put episode-by-episode first for quick short-drama playback, Full right beside it
      .sort((a, b) => Number(a.is_full) - Number(b.is_full));

    return {
      slug,
      episode: ep,
      servers
    };
  }

  async fetchSafeUpstreamText(rawUrl, { accept, maxBytes, ttlMs, cachePrefix, invalidMsg, errLabel }) {
    if (!isAllowedUpstreamUrl(rawUrl)) {
      throw Object.assign(new Error(invalidMsg), { status: 400 });
    }

    const cacheKey = `${cachePrefix}:${rawUrl}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    const res = await this.fetcher(rawUrl, {
      redirect: 'error',
      headers: {
        Accept: accept,
        'User-Agent': 'CineViet/1.0 (+https://cineviet.live)'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) {
      throw Object.assign(new Error(`${errLabel} (HTTP ${res.status})`), { status: 502 });
    }

    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw Object.assign(new Error('Nội dung upstream vượt quá dung lượng cho phép'), { status: 413 });
    }

    return { cacheKey, text, ttlMs };
  }

  async fetchSubtitle(rawUrl) {
    const res = await this.fetchSafeUpstreamText(rawUrl, {
      accept: 'text/vtt, text/plain, */*',
      maxBytes: 1048576,
      ttlMs: 3600000,
      cachePrefix: 'sub',
      invalidMsg: 'URL phụ đề không thuộc nguồn được phép',
      errLabel: 'Không tải được phụ đề'
    });
    if (typeof res === 'string') return res;
    const normalized = normalizeSubtitleToVtt(res.text);
    return this.setCached(res.cacheKey, normalized, res.ttlMs);
  }

  async fetchPlaylist(rawTarget) {
    const target = String(rawTarget || '').trim();
    if (!target) throw Object.assign(new Error('URL hoặc slug playlist không hợp lệ'), { status: 400 });

    // If target is a slug
    if (SAFE_SLUG_RE.test(target) && !target.startsWith('http://') && !target.startsWith('https://')) {
      const slug = normalizeSlug(target);
      if (!slug) throw Object.assign(new Error('Mã phim ngắn không hợp lệ'), { status: 400 });

      const cacheKey = `playlist:merged:${slug}`;
      const cached = this.getCached(cacheKey);
      if (cached) return cached;

      const detail = await this.getDetail(slug);
      const epUrls = (detail.episodes || [])
        .map(e => e.video_url)
        .filter(u => u && isAllowedUpstreamUrl(u));

      if (epUrls.length === 0) {
        throw Object.assign(new Error('Không tìm thấy luồng phát của các tập'), { status: 404 });
      }

      // Fetch each episode's playlist and merge
      const playlists = await Promise.all(
        epUrls.map(async (u) => {
          try {
            const res = await this.fetchSafeUpstreamText(u, {
              accept: 'application/vnd.apple.mpegurl, application/x-mpegurl, text/plain, */*',
              maxBytes: 5242880,
              ttlMs: 3600000,
              cachePrefix: 'm3u8',
              invalidMsg: 'URL playlist không thuộc nguồn được phép',
              errLabel: 'Không tải được playlist phát'
            });
            const text = typeof res === 'string' ? res : res.text;
            return { text, baseUrl: u };
          } catch {
            return null;
          }
        })
      );

      const validPlaylists = playlists.filter(Boolean);
      if (validPlaylists.length === 0) {
        throw Object.assign(new Error('Không tải được luồng phát tập nào'), { status: 502 });
      }

      const mergedLines = ['#EXTM3U'];
      for (let i = 0; i < validPlaylists.length; i++) {
        const { text, baseUrl } = validPlaylists[i];
        const normalized = normalizeHlsPlaylist(text, baseUrl);
        const lines = normalized.split('\n');
        for (const l of lines) {
          const trimmed = l.trim();
          if (
            !trimmed ||
            trimmed === '#EXTM3U' ||
            trimmed.startsWith('#EXT-X-VERSION:') ||
            trimmed.startsWith('#EXT-X-TARGETDURATION:') ||
            trimmed.startsWith('#EXT-X-PLAYLIST-TYPE:') ||
            trimmed === '#EXT-X-ENDLIST'
          ) {
            continue;
          }
          mergedLines.push(trimmed);
        }
        if (i < validPlaylists.length - 1) {
          mergedLines.push('#EXT-X-DISCONTINUITY');
        }
      }
      mergedLines.push('#EXT-X-ENDLIST');
      const finalM3u8 = normalizeHlsPlaylist(mergedLines.join('\n'));
      return this.setCached(cacheKey, finalM3u8, 300000);
    }

    // Standard URL playlist
    const res = await this.fetchSafeUpstreamText(target, {
      accept: 'application/vnd.apple.mpegurl, application/x-mpegurl, text/plain, */*',
      maxBytes: 5242880,
      ttlMs: 300000,
      cachePrefix: 'm3u8',
      invalidMsg: 'URL playlist không thuộc nguồn được phép',
      errLabel: 'Không tải được playlist phát'
    });
    if (typeof res === 'string') return res;
    const normalized = normalizeHlsPlaylist(res.text, target);
    return this.setCached(res.cacheKey, normalized, res.ttlMs);
  }
}

const instance = new ShortflixService();

module.exports = instance;
module.exports.ShortflixService = ShortflixService;
module.exports.normalizeSlug = normalizeSlug;
module.exports.isAllowedUpstreamUrl = isAllowedUpstreamUrl;
module.exports.normalizeSubtitleToVtt = normalizeSubtitleToVtt;
module.exports.buildFallbackPosterUrl = buildFallbackPosterUrl;
module.exports.normalizeHlsPlaylist = normalizeHlsPlaylist;
module.exports.extractVideosFromHtml = extractVideosFromHtml;
module.exports.toGenreSlug = toGenreSlug;
module.exports.DEFAULT_GENRES = DEFAULT_GENRES;
