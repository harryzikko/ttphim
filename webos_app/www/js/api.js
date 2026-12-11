(function (global) {
  'use strict';

  var STORAGE_TOKEN = 'cv_webos_token';
  var STORAGE_USER = 'cv_webos_user';
  var STORAGE_HOME = 'cv_webos_home_cache';
  var STORAGE_LOCAL_CW = 'cv_webos_cw_local';

  function ApiClient() {}

  function readJsonStorage(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, val) {
    try {
      if (val == null) global.localStorage.removeItem(key);
      else global.localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  var COOKIE_MAX_AGE_SEC = 400 * 24 * 60 * 60;

  function readTokenCookie() {
    try {
      var raw = String((global.document && global.document.cookie) || '');
      if (!raw) return '';
      var parts = raw.split(';');
      for (var i = 0; i < parts.length; i++) {
        var pair = parts[i].trim();
        if (pair.indexOf(STORAGE_TOKEN + '=') === 0) {
          return decodeURIComponent(pair.slice(STORAGE_TOKEN.length + 1));
        }
      }
    } catch (_) {}
    return '';
  }

  function writeTokenCookie(token) {
    try {
      if (!global.document) return;
      var secure = (global.location && global.location.protocol === 'https:') ? '; Secure' : '';
      if (token) {
        global.document.cookie = STORAGE_TOKEN + '=' + encodeURIComponent(token) +
          '; Max-Age=' + COOKIE_MAX_AGE_SEC + '; Path=/; SameSite=Lax' + secure;
      } else {
        global.document.cookie = STORAGE_TOKEN + '=; Max-Age=0; Path=/; SameSite=Lax' + secure;
      }
    } catch (_) {}
  }

  ApiClient.getToken = function () {
    var token = '';
    try { token = global.localStorage.getItem(STORAGE_TOKEN) || ''; } catch (_) { token = ''; }
    if (token) return token;
    var fromCookie = readTokenCookie();
    if (fromCookie) {
      try { global.localStorage.setItem(STORAGE_TOKEN, fromCookie); } catch (_) {}
      return fromCookie;
    }
    return '';
  };

  ApiClient.getUser = function () {
    return readJsonStorage(STORAGE_USER, null);
  };

  ApiClient.isLoggedIn = function () {
    return Boolean(ApiClient.getToken());
  };

  ApiClient.saveSession = function (token, user) {
    if (token) {
      try { global.localStorage.setItem(STORAGE_TOKEN, token); } catch (_) {}
      writeTokenCookie(token);
    }
    if (user) writeJsonStorage(STORAGE_USER, user);
  };

  ApiClient.logout = function () {
    try {
      global.localStorage.removeItem(STORAGE_TOKEN);
      global.localStorage.removeItem(STORAGE_USER);
    } catch (_) {}
    writeTokenCookie('');
  };

  ApiClient.getCachedHome = function () {
    return readJsonStorage(STORAGE_HOME, null);
  };

  ApiClient.setCachedHome = function (data) {
    if (data) writeJsonStorage(STORAGE_HOME, data);
  };

  ApiClient.getBaseOrigin = function () {
    if (global.location && global.location.origin && global.location.origin !== 'null' && /^https?:/i.test(global.location.protocol || '')) {
      return global.location.origin;
    }
    return 'https://cineviet.live';
  };

  ApiClient.fullImg = function (url) {
    if (!url || typeof url !== 'string') return '';
    var s = url.trim();
    if (!s) return '';
    if (s.indexOf('http://') === 0 || s.indexOf('https://') === 0) return s;
    if (s.indexOf('/') === 0) return ApiClient.getBaseOrigin() + s;
    return 'https://phimimg.com/' + s;
  };

  ApiClient.request = function (path, options) {
    options = options || {};
    var method = options.method || 'GET';
    var headers = { 'Accept': 'application/json', 'X-Client-Type': 'webos' };
    var token = ApiClient.getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    var bodyStr = null;
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      bodyStr = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      var baseOrigin = ApiClient.getBaseOrigin();
      var apiUrl = (global.location && global.location.origin === baseOrigin) ? ('/api' + path) : (baseOrigin + '/api' + path);
      xhr.open(method, apiUrl, true);
      xhr.timeout = options.timeout || 14000;
      Object.keys(headers).forEach(function (k) {
        xhr.setRequestHeader(k, headers[k]);
      });
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        var data = null;
        try { data = JSON.parse(xhr.responseText || '{}'); } catch (_) {}
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data || { status: true });
        } else {
          var errMsg = (data && data.message) ? data.message : ('HTTP ' + xhr.status);
          var err = new Error(errMsg);
          err.status = xhr.status;
          err.payload = data;
          reject(err);
        }
      };
      xhr.ontimeout = function () { reject(new Error('Kết nối tới máy chủ quá chậm.')); };
      xhr.onerror = function () { reject(new Error('Lỗi mạng khi kết nối CineViet.')); };
      xhr.send(bodyStr);
    });
  };

  ApiClient.getHome = function () {
    return ApiClient.request('/home').then(function (res) {
      var data = res && res.data ? res.data : res;
      if (data) ApiClient.setCachedHome(data);
      return data;
    });
  };

  ApiClient.getCatalog = function (type, page, limit) {
    var q = '?type=' + encodeURIComponent(type || 'phim-moi-cap-nhat') + '&page=' + (page || 1) + '&limit=' + (limit || 40);
    return ApiClient.request('/catalog' + q).then(function (res) {
      var d = res && res.data ? res.data : {};
      if (Array.isArray(d)) return d;
      return d.items || d.movies || [];
    });
  };

  ApiClient.searchMovies = function (query) {
    return ApiClient.request('/search?q=' + encodeURIComponent(query || '')).then(function (res) {
      var arr = Array.isArray(res && res.data) ? res.data : [];
      arr.movies = Array.isArray(res && res.movies) ? res.movies : [];
      arr.shorts = Array.isArray(res && res.shorts) ? res.shorts : [];
      return arr;
    });
  };

  ApiClient.getMovieDetail = function (slug) {
    return ApiClient.request('/movies/' + encodeURIComponent(slug)).then(function (res) {
      return res && res.data ? res.data : {};
    });
  };

  ApiClient.trackView = function (slug) {
    return ApiClient.request('/movies/' + encodeURIComponent(slug) + '/view', { method: 'POST', body: {} }).catch(function () {});
  };

  ApiClient.createTvSession = function () {
    return ApiClient.request('/auth/tv/session', { method: 'POST', body: {} }).then(function (res) {
      return res && res.data ? res.data : {};
    });
  };

  ApiClient.getTvStatus = function (token) {
    return ApiClient.request('/auth/tv/status?token=' + encodeURIComponent(token));
  };

  ApiClient.restoreSession = function () {
    var currentToken = ApiClient.getToken();
    if (!currentToken) return Promise.resolve(null);
    return ApiClient.request('/auth/me').then(function (res) {
      if (ApiClient.getToken() !== currentToken) return ApiClient.getUser();
      if (res && res.status && res.data) {
        ApiClient.saveSession(res.token || currentToken, res.data);
        return res.data;
      }
      if (res && res.status === false && res.data === null) {
        ApiClient.logout();
        return null;
      }
      return ApiClient.getUser();
    }).catch(function (err) {
      if (err && err.status === 401 && ApiClient.getToken() === currentToken) {
        ApiClient.logout();
        return null;
      }
      return ApiClient.getUser();
    });
  };

  ApiClient.getUserLibrary = function () {
    if (!ApiClient.isLoggedIn()) {
      return Promise.resolve({ history: ApiClient.getLocalHistory(), watchlist: [] });
    }
    return ApiClient.request('/user/library').then(function (res) {
      return (res && res.data) ? res.data : { history: [], watchlist: [] };
    });
  };

  ApiClient.getLocalHistory = function () {
    var map = readJsonStorage(STORAGE_LOCAL_CW, {});
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    });
  };

  ApiClient.saveHistory = function (payload) {
    if (!payload || !payload.movie_slug) return Promise.resolve();
    var map = readJsonStorage(STORAGE_LOCAL_CW, {});
    payload.updated_at = new Date().toISOString();
    map[payload.movie_slug] = payload;
    writeJsonStorage(STORAGE_LOCAL_CW, map);
    if (!ApiClient.isLoggedIn()) return Promise.resolve();
    return ApiClient.request('/user/history', { method: 'POST', body: payload }).catch(function () {});
  };

  ApiClient.removeHistory = function (slug) {
    var map = readJsonStorage(STORAGE_LOCAL_CW, {});
    delete map[slug];
    writeJsonStorage(STORAGE_LOCAL_CW, map);
    if (!ApiClient.isLoggedIn()) return Promise.resolve();
    return ApiClient.request('/user/history/remove', { method: 'POST', body: { movie_slug: slug } }).catch(function () {});
  };

  ApiClient.toggleWatchlist = function (moviePayload) {
    if (!ApiClient.isLoggedIn()) return Promise.reject(new Error('Vui lòng đăng nhập QR để lưu yêu thích.'));
    return ApiClient.request('/user/watchlist/toggle', { method: 'POST', body: moviePayload });
  };

  ApiClient.getShortflixCatalog = function (opts) {
    opts = opts || {};
    var page = Math.max(1, Number(opts.page) || 1);
    var limit = Math.max(6, Math.min(48, Number(opts.limit) || 25));
    var parts = ['page=' + encodeURIComponent(page), 'limit=' + encodeURIComponent(limit)];
    if (opts.keyword) parts.push('keyword=' + encodeURIComponent(opts.keyword));
    else if (opts.genre && opts.genre !== 'all') parts.push('genre=' + encodeURIComponent(opts.genre));
    return ApiClient.request('/shortflix/catalog?' + parts.join('&')).then(function (res) {
      return (res && res.data) ? res.data : { items: [], genres: [], pagination: { page: page, hasMore: false } };
    });
  };

  ApiClient.getShortflixDetail = function (slug) {
    return ApiClient.request('/shortflix/detail/' + encodeURIComponent(slug)).then(function (res) {
      return (res && res.data) ? res.data : { item: {}, episodes: [] };
    });
  };

  ApiClient.getShortflixStream = function (slug, episode) {
    var ep = Math.max(1, Number(episode) || 1);
    return ApiClient.request('/shortflix/stream/' + encodeURIComponent(slug) + '/' + ep).then(function (res) {
      return (res && res.data) ? res.data : { slug: slug, episode: ep, servers: [] };
    });
  };

  global.TvApi = ApiClient;
})(window);
