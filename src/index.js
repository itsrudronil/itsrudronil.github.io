const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
class Oops extends Error {}
let keys = [];

// Only people who passed Cloudflare Access get through. Fails closed.
async function allowed(req, env) {
  try {
    const [h, p, s] = req.headers.get('Cf-Access-Jwt-Assertion').split('.');
    const head = JSON.parse(dec.decode(unb64(h))), claim = JSON.parse(dec.decode(unb64(p)));
    if (claim.iss !== env.TEAM_DOMAIN || !claim.aud.includes(env.POLICY_AUD) || claim.exp < Date.now() / 1000) return false;
    if (!keys.some(k => k.kid === head.kid))
      keys = (await (await fetch(`${env.TEAM_DOMAIN}/cdn-cgi/access/certs`)).json()).keys;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const pub = await crypto.subtle.importKey('jwk', keys.find(k => k.kid === head.kid), alg, false, ['verify']);
    return await crypto.subtle.verify(alg, pub, unb64(s), enc.encode(`${h}.${p}`));
  } catch { return false; }
}

// Follows redirects by hand so we can explain what failed.
async function upstream(url, headers = {}) {
  let u = new URL(url);
  for (let i = 0; i < 5; i++) {
    if (/^(\d+\.){3}\d+$/.test(u.hostname) || u.hostname.startsWith('['))
      throw new Oops('Your provider uses a bare IP address, which this version can’t reach.');
    const res = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0', ...headers } });
    const to = res.headers.get('Location');
    if (res.status >= 300 && res.status < 400 && to) { u = new URL(to, u); continue; }
    if (!res.ok) throw new Oops(`Your provider answered HTTP ${res.status}.`);
    return { res, url: u };
  }
  throw new Oops('Your provider redirected too many times.');
}

async function list(env, params) {
  const u = new URL('/player_api.php', env.XTREAM_HOST);
  u.search = new URLSearchParams({ username: env.XTREAM_USER, password: env.XTREAM_PASS, ...params });
  const data = await (await upstream(u)).res.json().catch(() => null);
  if (!Array.isArray(data)) throw new Oops('Login failed. Check the three XTREAM secrets.');
  return data;
}

// Stream addresses are encrypted so the browser never sees your login.
async function aesKey(env) {
  const hash = await crypto.subtle.digest('SHA-256', enc.encode(env.TOKEN_KEY));
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function seal(url, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(url)));
  return '/api/s?t=' + b64(new Uint8Array([...iv, ...data]));
}
async function open(token, key) {
  const a = unb64(token);
  return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, key, a.slice(12)));
}

const isList = ({ res, url }) => /mpegurl/i.test(res.headers.get('Content-Type')) || url.pathname.endsWith('.m3u8');

async function playlist({ res, url }, key) {
  const link = v => seal(new URL(v, url).href, key);
  const lines = await Promise.all((await res.text()).split('\n').map(async raw => {
    const line = raw.trim();
    if (!line) return '';
    if (!line.startsWith('#')) return link(line);
    const m = line.match(/URI="([^"]+)"/);
    return m ? line.replace(m[0], `URI="${await link(m[1])}"`) : line;
  }));
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store' }
  });
}

export default {
  async fetch(req, env) {
    if (!await allowed(req, env))
      return new Response('Not allowed. Turn on Cloudflare Access and check TEAM_DOMAIN and POLICY_AUD.', { status: 403 });
    const { pathname, searchParams: q } = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      if (pathname === '/api/categories') {
        const data = await list(env, { action: 'get_live_categories' });
        return Response.json(data.map(c => ({ id: c.category_id, name: c.category_name })));
      }
      const id = q.get('id') || '';
      if (pathname === '/api/channels' && /^\d+$/.test(id)) {
        const data = await list(env, { action: 'get_live_streams', category_id: id });
        return Response.json(data.map(c => ({ id: c.stream_id, name: c.name })));
      }
      if (pathname === '/api/play' && /^\d+$/.test(id)) {
        const path = [env.XTREAM_USER, env.XTREAM_PASS].map(encodeURIComponent).join('/');
        const got = await upstream(new URL(`/live/${path}/${id}.m3u8`, env.XTREAM_HOST));
        if (!isList(got)) throw new Oops('Your provider didn’t send an HLS (.m3u8) stream.');
        return playlist(got, await aesKey(env));
      }
      if (pathname === '/api/s') {
        const key = await aesKey(env), range = req.headers.get('Range');
        const got = await upstream(await open(q.get('t'), key), range ? { Range: range } : {});
        if (isList(got)) return playlist(got, key);
        const headers = new Headers({ 'Cache-Control': 'no-store' });
        for (const h of ['Content-Type', 'Content-Length', 'Content-Range'])
          if (got.res.headers.has(h)) headers.set(h, got.res.headers.get(h));
        return new Response(got.res.body, { status: got.res.status, headers });
      }
      return new Response('Not found', { status: 404 });
    } catch (e) {
      // Never echo raw errors: they can contain your login.
      return new Response(e instanceof Oops ? e.message : 'Could not reach your provider.', { status: 502 });
    }
  }
};
