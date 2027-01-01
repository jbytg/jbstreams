const ALLOWED_ORIGIN = 'https://streams.jbnet.dpdns.org';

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
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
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
    const isApiRoute = pathname.startsWith('/api/tmdb/') || pathname === '/api/imdb';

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