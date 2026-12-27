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

function jsonResponse(body, status = 200, cacheSec = 300) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheSec > 0 ? `public, max-age=${cacheSec}` : 'no-store'
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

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

    return env.ASSETS.fetch(request);
  }
};
