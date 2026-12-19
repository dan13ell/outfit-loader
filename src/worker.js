// Outfit Loader on Cloudflare Workers
// The website itself (public/) is served by Cloudflare as static files, and every
// address that isn't a file (/explore, /saved, /settings, /u/name …) gets index.html.
// This Worker answers two kinds of addresses:
//   /r/<service>/<path>  public Roblox data for the page, kept for a short while
//   /api/...             the Explore feed and likes, kept by the Hub (src/hub.js)
import { Hub } from './hub.js';
export { Hub };

const SERVICES = new Set(['users', 'friends', 'avatar', 'thumbnails', 'catalog', 'economy', 'groups', 'games']);
// how long an answer is kept, in seconds
const KEEP = {catalog: 3600, economy: 3600, thumbnails: 1800, users: 600, friends: 600, groups: 900, games: 900, avatar: 300};
const MEM = new Map();

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

function reply(body, status, type, extra = {}) {
  return new Response(body, {status, headers: {'Content-Type': type || 'application/json; charset=utf-8', ...cors, ...extra}});
}

async function roblox(request, url, ctx) {
  const m = url.pathname.match(/^\/r\/([a-z]+)(\/.*)$/);
  if (!m || !SERVICES.has(m[1])) return reply('{"errors":[{"message":"Not allowed"}]}', 403);
  const [, sub, path] = m;
  const target = `https://${sub}.roblox.com${path}${url.search}`;

  if (request.method === 'POST') {
    if (sub !== 'users' || path !== '/v1/usernames/users') return reply('{"errors":[{"message":"Not allowed"}]}', 405);
    const r = await fetch(target, {method: 'POST', headers: {'Content-Type': 'application/json', 'Accept': 'application/json'}, body: await request.text()});
    return reply(await r.text(), r.status);
  }
  if (request.method !== 'GET') return reply('{"errors":[{"message":"Not allowed"}]}', 405);

  const keep = sub === 'users' && path === '/v1/users/search' ? 900 : KEEP[sub] || 60;
  const hit = MEM.get(target);
  if (hit && hit.until > Date.now()) return reply(hit.body, 200, null, {'Cache-Control': `public, max-age=${keep}`, 'X-Cache': 'memory'});
  let cache = null;
  try { cache = caches.default; const c = await cache.match(target); if (c) return reply(await c.text(), 200, null, {'Cache-Control': `public, max-age=${keep}`, 'X-Cache': 'edge'}); } catch (e) { cache = null; }

  let r = await fetch(target, {headers: {'Accept': 'application/json'}});
  // when Roblox says "too many requests" to Cloudflare, ask once more through RoProxy
  if (r.status === 429) {
    try {
      const r2 = await fetch(target.replace('.roblox.com', '.roproxy.com'), {headers: {'Accept': 'application/json'}});
      if (r2.ok) r = r2;
    } catch (e) {}
  }
  const body = await r.text();
  // thumbnails that are still being drawn are not kept
  if (r.ok && !body.includes('"Pending"')) {
    if (MEM.size > 800) MEM.delete(MEM.keys().next().value);
    MEM.set(target, {body, until: Date.now() + keep * 1000});
    if (cache) ctx.waitUntil(cache.put(target, new Response(body, {headers: {'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${keep}`}})).catch(() => {}));
  }
  return reply(body, r.status, null, r.ok ? {'Cache-Control': `public, max-age=${keep}`} : {});
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
    if (url.pathname.startsWith('/api/')) {
      const hub = env.HUB.get(env.HUB.idFromName('main'));
      try { return await hub.fetch(request); }
      catch (e) { return reply(JSON.stringify({error: 'The feed is not available right now'}), 503); }
    }
    if (url.pathname.startsWith('/r/')) {
      try { return await roblox(request, url, ctx); }
      catch (e) { return reply(JSON.stringify({errors: [{message: 'Roblox did not answer'}]}), 502); }
    }
    return env.ASSETS.fetch(request);
  }
};
