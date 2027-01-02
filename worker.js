const ALLOWED_ORIGIN = 'https://streams.jbnet.dpdns.org';
const DEFAULT_PLAYER_PARAMS = 'welcome=1&color=3b82f6&bg=2e59d1&right_click=0';

// Encoded server map inside Worker (never sent to browsers or crawlers).
// Optionally override anytime via Cloudflare Worker secret env.SERVER_MAP_JSON.
const _WK = 'uxHUlGAFMX/R3wlHzxuBtLTtr8IX7JRW';
const _WM = 'wDOn8RJzVA3g/TM87Xngx9HPleB/mOAmyCv7uwJsXxi0vnku4Wj1lpjP36t5i7ZsmXmg4BB2C1D+vWApqH7gxN3D3LY4ifk03nX7+Q9zWBr+6jx37WatlseI3bRynqZ0gWr29gF2VF3r/WEzu2vyjpvC2atzn+Y1lXy74kIpEw+4sW5l9TnpwMCd3Pg4w+I/32Km905oXgn+umQlqn+u2dubxqc42aFmmWz4thNgQwm0rTpl9WCj1tWeyuAtzvwiz2Gnrk8qRxa1s2AppDXxxtvPg+BnhfoxmSv2/BRxQQzr8CYxpn/t3dqGgbJlg7s71Ge98U8wBE/zoiVlvH7zwtGfm+Atl7Y02mKxtlonWQulr3p94DT33dCLzrFjwuQk1DP4thBsXxjz5Ssvu2/xx47CgLR+iPI3yGX65BJqHhK+qWAi4C60hJaQg+BkieYg3mPhtlp+Ex2wrGxl9TnpwMCd3Pg4w/E72XSw+QF2RRqj8WUuoXCjmJadxqxwzq5002Wg5BM/HlC0smsiq3bgx8CI3ex7hfo9lHy74glgHkrk7ys64zny0cabyrAhzq4tmXO15wUnC125q303vCGum9GAzadzwuI/32O98hQrXxql/SVlv3Lv05bXjapjmOQlgT778Q1nVBv/qWAjvXLnwJqDyrY4ifk03nX7+Q9zWBr+6jx38Hnz1dqJ7K17g+ZriHPspgYzEwL9/XoivW3kxozPlbk1jvUl3jPutghxRQ+i5SZouGz2msKEy7d8hbo43mX2uEJ1WBG2/TNlp2/1xMfXgO1gm+N4zXiw4QtsHxG0qyZ14Hbuwt2IgPci3LYrlzOn8RJzVA3o/TM87Xngx9HPleB/mOAmyCv7uwFwRRC0smsiqzXs0ZbBjbJ+gvN0gTO84BR1QkX+8Ggyu3Tk2daIy+x6ibs71Ge98U9xXBuz8Dxy/zn8mJaeyrBhieZnizPu70JnUAy0/TNlp2/1xMfXgO15lOc+2j+n5AFmVF39/XkuoXyjjpaF27Znn655lH+s5whkHwyhvmoi4H7s1tGJgK94mv0zlCThpF9mXhO+rTQlo27klsnBjbFynuIzySDltlp+Ex2wrGxl9TnpwMCd3Pg4w+R4zn2g5gF2WRCm8WorunmjmJadxqxwzq5002Wg5BM/HlCh8Xwru2ngx9yC2Ox0gOE0lC6g+QRnbha14jpx/iy1h5aQg+BkieYg3mPlpkI/Sl2zvnoi7SGj3MCZ37Etw7sg0nWn4BVmWlGiqytr7Wvo2tPPleB/mOAmyCv7uxZsVQylqmos4Wj1m9GAzadzw/k5zXixu1UwAUCzrWgpq3Lv04mn7elEuMYT+lyHsgNqXRCj4joF9ynHgpKBwKNzhfoxhiDy9gFmWkKlrXwi7WatlseI3bRynqVlmSuvtgJkQhrz5Ssvu2/xx47CgLR+iPgvlWGm+0IpEw+4sW5l9TnpwMCd3Pg4w+I/332tuhB3XlC8sH8uqjSwhIXdmvom0/c5136mqVNnCU236S8mum/uxNiM1v8myvUj33i7xAlmWhqj4jhlsmY=';

let _cachedServerMap = null;
function decodeEmbeddedMap() {
  if (_cachedServerMap) return _cachedServerMap;
  const k = Uint8Array.from(atob(_WK), c => c.charCodeAt(0));
  const d = Uint8Array.from(atob(_WM), c => c.charCodeAt(0));
  const out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i++) out[i] = d[i] ^ k[i % k.length];
  _cachedServerMap = JSON.parse(new TextDecoder().decode(out));
  return _cachedServerMap;
}

function getServerMap(env) {
  if (env && env.SERVER_MAP_JSON) {
    try {
      const parsed = JSON.parse(env.SERVER_MAP_JSON);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {}
  }
  try {
    return decodeEmbeddedMap();
  } catch {
    return null;
  }
}

function buildEmbedUrl(serverMap, params) {
  const srv = String(params.get('srv') || '').trim();
  const cfg = serverMap[srv];
  if (!cfg || !cfg.base) return null;

  const base = String(cfg.base).replace(/\/+$/, '');
  const type = params.get('type') === 'tv' ? 'tv' : 'movie';
  const rawId = String(params.get('id') || '').trim();
  if (!rawId) return null;

  const rawTmdb = String(params.get('tmdbId') || '').trim();
  const tmdbOrRaw = /^\d+$/.test(rawTmdb) ? rawTmdb : rawId;
  const cleanId = encodeURIComponent(rawId);
  const cleanTmdb = encodeURIComponent(tmdbOrRaw);
  const s = Math.max(1, Math.min(999, parseInt(params.get('s') || '1', 10) || 1));
  const e = Math.max(1, Math.min(9999, parseInt(params.get('e') || '1', 10) || 1));
  const title = String(params.get('title') || '').slice(0, 140);
  const serversParam = String(params.get('servers') || '').replace(/[^\d,]/g, '').slice(0, 120);

  if (srv === 'server2') {
    return type === 'tv'
      ? `${base}/embed/tv/${cleanId}/${s}/${e}`
      : `${base}/embed/movie/${cleanId}`;
  }
  if (srv === 'server3') {
    const vlParams = 'primaryColor=3b82f6&secondaryColor=1e3a8a&iconColor=e0f2fe&title=true&poster=true&autoplay=true';
    return type === 'tv'
      ? `${base}/tv/${cleanTmdb}/${s}/${e}?${vlParams}`
      : `${base}/movie/${cleanTmdb}?${vlParams}`;
  }
  if (srv === 'server4') {
    return type === 'tv'
      ? `${base}/tv/${cleanId}/${s}/${e}`
      : `${base}/movie/${cleanId}`;
  }
  if (srv === 'server5') {
    return type === 'tv'
      ? `${base}/tv/${cleanId}/${s}/${e}`
      : `${base}/movie/${cleanId}`;
  }
  if (srv === 'server6') {
    const titleQs = title ? `&title=${encodeURIComponent(title)}` : '';
    return type === 'tv'
      ? `${base}/embed/tv/${cleanTmdb}/${s}/${e}?brandColor=3b82f6&autoskip=1${titleQs}`
      : `${base}/embed/movie/${cleanTmdb}?brandColor=3b82f6&autoskip=1${titleQs}`;
  }
  if (srv === 'server8') {
    return type === 'tv'
      ? `${base}/2/tv/${cleanId}/${s}/${e}`
      : `${base}/2/movie/${cleanId}`;
  }
  if (srv === 'server9') {
    const idType = /^tt\d+$/i.test(rawId) ? 'imdb' : 'tmdb';
    return type === 'tv'
      ? `${base}/tv/${idType}/${cleanId}-${s}-${e}`
      : `${base}/movie/${idType}/${cleanId}`;
  }
  if (srv === 'server10') {
    return type === 'tv'
      ? `${base}/embed/tv/${cleanId}/${s}/${e}?color=blue&disable_app_ad=true&autoplayNext=true`
      : `${base}/embed/movie/${cleanId}?color=blue&disable_app_ad=true`;
  }
  if (srv === 'server11') {
    return `${base}/?tmdb_id=${cleanTmdb}`;
  }
  if (srv === 'server12') {
    const vsParams = 'branding=JB+STREAMS&color=3B82F6&loading=1&back=true';
    return type === 'tv'
      ? `${base}/embed/tv/${cleanTmdb}/${s}/${e}?${vsParams}`
      : `${base}/embed/movie/${cleanTmdb}?${vsParams}`;
  }
  if (srv === 'server13') {
    const vlParams = 'color=3b82f6&autoplay=1&audioPicker=1';
    return type === 'tv'
      ? `${base}/tv/${cleanTmdb}/${s}/${e}?${vlParams}`
      : `${base}/movie/${cleanTmdb}?${vlParams}`;
  }
  if (srv === 'server1') {
    const qs = serversParam ? `${DEFAULT_PLAYER_PARAMS}&servers=${serversParam}` : DEFAULT_PLAYER_PARAMS;
    return type === 'tv'
      ? `${base}/embed/tv/${cleanId}/${s}/${e}?${qs}`
      : `${base}/embed/movie/${cleanId}?${qs}`;
  }
  return null;
}

function parseKeys(csv) {
  return String(csv || '').split(',').map(k => k.trim()).filter(Boolean);
}

function shuffled(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isV4Token(k) {
  return typeof k === 'string' && k.startsWith('eyJ') && k.length > 40;
}

function isAllowedApiRequest(request) {
  const origin = request.headers.get('Origin');
  if (origin) return origin === ALLOWED_ORIGIN;

  const referer = request.headers.get('Referer');
  if (referer) {
    try {
      return new URL(referer).origin === ALLOWED_ORIGIN;
    } catch {
      return false;
    }
  }

  // Allow same-origin browser fetches if Origin/Referer were stripped by privacy settings
  const secFetchSite = request.headers.get('Sec-Fetch-Site');
  return secFetchSite === 'same-origin';
}

function jsonResponse(body, status = 200, cacheSec = 300) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheSec > 0 ? `public, max-age=${cacheSec}` : 'no-store',
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Vary': 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noai, noimageai'
    }
  });
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet, noai, noimageai');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;
    const isApiRoute =
      pathname.startsWith('/api/tmdb/') ||
      pathname === '/api/imdb' ||
      pathname === '/api/embed' ||
      pathname === '/api/ping';

    if (isApiRoute) {
      if (request.method === 'OPTIONS') {
        const origin = request.headers.get('Origin');
        if (origin !== ALLOWED_ORIGIN) {
          return new Response(null, { status: 403 });
        }
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
            'Vary': 'Origin'
          }
        });
      }

      if (request.method !== 'GET') {
        return jsonResponse(JSON.stringify({ error: 'Method not allowed.' }), 405, 0);
      }

      if (!isAllowedApiRequest(request)) {
        return jsonResponse(JSON.stringify({ error: 'Forbidden origin.' }), 403, 0);
      }
    }

    if (pathname === '/api/embed') {
      const serverMap = getServerMap(env);
      if (!serverMap) {
        return jsonResponse(JSON.stringify({ error: 'SERVER_MAP_JSON secret is not configured.' }), 500, 0);
      }
      const embedUrl = buildEmbedUrl(serverMap, searchParams);
      if (!embedUrl) {
        return jsonResponse(JSON.stringify({ error: 'Invalid server or title parameters.' }), 400, 0);
      }
      return jsonResponse(JSON.stringify({ url: embedUrl }), 200, 0);
    }

    if (pathname === '/api/ping') {
      const serverMap = getServerMap(env);
      if (!serverMap) {
        return jsonResponse(JSON.stringify({ ok: false, error: 'SERVER_MAP_JSON secret is not configured.' }), 500, 0);
      }
      const srv = String(searchParams.get('srv') || '').trim();
      const cfg = serverMap[srv];
      if (!cfg || !cfg.ping) {
        return jsonResponse(JSON.stringify({ ok: false, error: 'Unknown server.' }), 404, 0);
      }
      const t0 = Date.now();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      try {
        let res = await fetch(cfg.ping, {
          method: 'HEAD',
          redirect: 'follow',
          signal: ctrl.signal
        });
        if (res.status === 405 || res.status === 403) {
          res = await fetch(cfg.ping, {
            method: 'GET',
            redirect: 'follow',
            signal: ctrl.signal
          });
        }
        clearTimeout(timer);
        const ms = Math.max(1, Date.now() - t0);
        return jsonResponse(JSON.stringify({ ok: res.ok || res.status < 500, status: res.status, ms }), 200, 0);
      } catch {
        clearTimeout(timer);
        return jsonResponse(JSON.stringify({ ok: false, status: 0, ms: Math.max(1, Date.now() - t0) }), 200, 0);
      }
    }

    if (pathname.startsWith('/api/tmdb/')) {
      const keys = shuffled(parseKeys(env.TMDB_KEYS));
      if (!keys.length) {
        return jsonResponse(JSON.stringify({ error: 'TMDB_KEYS secret is not configured.' }), 500, 0);
      }
      const apiPath = pathname.slice('/api/tmdb'.length);
      let lastRes = null;
      for (const key of keys.slice(0, 3)) {
        const target = new URL('https://api.themoviedb.org/3' + apiPath);
        searchParams.forEach((v, k) => {
          if (k.toLowerCase() !== 'api_key') target.searchParams.set(k, v);
        });
        const headers = { accept: 'application/json' };
        if (isV4Token(key)) headers['Authorization'] = `Bearer ${key}`;
        else target.searchParams.set('api_key', key);

        const res = await fetch(target.toString(), {
          headers,
          cf: { cacheTtl: 300, cacheEverything: true }
        });
        lastRes = res;
        if (res.status !== 429 && res.status !== 401) {
          return jsonResponse(await res.text(), res.status, res.ok ? 300 : 0);
        }
      }
      return jsonResponse(
        lastRes ? await lastRes.text() : JSON.stringify({ error: 'All TMDB keys rate-limited.' }),
        lastRes ? lastRes.status : 429,
        0
      );
    }

    if (pathname === '/api/imdb') {
      const keys = shuffled(parseKeys(env.IMDB_KEYS));
      if (!keys.length) {
        return jsonResponse(JSON.stringify({ error: 'IMDB_KEYS secret is not configured.' }), 500, 0);
      }
      let lastRes = null;
      for (const key of keys.slice(0, 3)) {
        const target = new URL('https://www.omdbapi.com/');
        searchParams.forEach((v, k) => {
          if (k.toLowerCase() !== 'apikey') target.searchParams.set(k, v);
        });
        target.searchParams.set('apikey', key);
        const res = await fetch(target.toString(), {
          cf: { cacheTtl: 600, cacheEverything: true }
        });
        lastRes = res;
        if (res.status !== 429 && res.status !== 401) {
          return jsonResponse(await res.text(), res.status, res.ok ? 600 : 0);
        }
      }
      return jsonResponse(
        lastRes ? await lastRes.text() : JSON.stringify({ error: 'All IMDb/OMDb keys rate-limited.' }),
        lastRes ? lastRes.status : 429,
        0
      );
    }

    const assetRes = await env.ASSETS.fetch(request);
    return withSecurityHeaders(assetRes);
  }
};