// Outfit Loader's shared memory: the Explore feed and the likes.
// One Durable Object (with its own small SQLite database) keeps
//   - posts:  random Roblox players and what they're wearing, ready to show (pictures included)
//   - counts: how many likes anything has (feed posts and outfits liked on player pages)
//   - likes:  which anonymous visitor liked what, so a like counts once
// Every 10 minutes it adds new players to the feed by itself, so visitors never wait for that.
import { DurableObject } from 'cloudflare:workers';

const GROUPS = [2845568, 15102943, 255729870, 5120700, 4279202, 12034553, 34965376, 35797465, 32688328, 34301489,
  // groups around a style, so searching styles finds more
  5826271, 35251511, 8179310, 15403828, 5218018, 17208166, 934802175, 175661976, 289921005];
// words people search for, and the item names that usually go with them
const STYLES = {
  meme: ['meme', 'noob', 'troll', 'shrek', 'funny', 'derp', 'brainrot', 'skibidi', 'doge', 'cursed', 'sigma', 'rizz', 'silly', 'goofy', 'tralalero', 'bombardiro', 'tung', 'sahur', 'banana', 'hotdog', 'chicken', 'potato', 'bacon', 'mewing', 'cheese'],
  emo: ['emo', 'scene', 'punk', 'grunge', 'vkei', 'skull', 'studded', 'spike', 'chain', 'goth', 'black', 'tattoo', 'piercing', 'eyeliner'],
  goth: ['goth', 'gothic', 'vamp', 'bat', 'cross', 'lace', 'skull', 'corset', 'victorian', 'dark', 'black', 'demon'],
  cute: ['cute', 'kawaii', 'bunny', 'bow', 'heart', 'pink', 'bear', 'strawberry', 'ribbon', 'cat ears', 'kitty', 'bubble', 'pastel'],
  y2k: ['y2k', 'butterfly', 'star', 'baddie', 'clip', 'rhinestone', 'flare', 'bling', 'cyber'],
  anime: ['anime', 'ahoge', 'moe', 'uwu', 'kawaii', 'katana', 'cat ears', 'chibi', 'manga', 'blush'],
  preppy: ['preppy', 'tennis', 'polo', 'pearl', 'headband', 'pastel', 'cardigan', 'pleated', 'pink'],
  sporty: ['sport', 'jersey', 'football', 'soccer', 'basketball', 'sneaker', 'tracksuit', 'running', 'messi', 'ronaldo', 'cleats'],
  fantasy: ['fairy', 'wings', 'dragon', 'elf', 'horns', 'halo', 'angel', 'demon', 'crown', 'knight', 'wizard', 'magic', 'witch', 'mermaid'],
  rich: ['limited', 'korblox', 'headless', 'dominus', 'sparkle time', 'valkyrie', 'fedora', 'gold', 'diamond', 'crown', 'chain'],
  streetwear: ['hoodie', 'cargo', 'baggy', 'puffer', 'balaclava', 'chain', 'cap', 'sneaker', 'drip', 'jordan', 'shades'],
  cowboy: ['cowboy', 'western', 'sheriff', 'ranch', 'boots'],
  winter: ['christmas', 'santa', 'reindeer', 'snow', 'winter', 'gingerbread', 'scarf', 'earmuff', 'beanie', 'fur'],
  robot: ['robot', 'cyborg', 'mecha', 'cyber', 'android', 'visor', 'neon'],
  animal: ['cat', 'dog', 'fox', 'wolf', 'bunny', 'bear', 'tail', 'ears', 'paw', 'frog', 'duck', 'pig']
};
STYLES.memes = STYLES.meme; STYLES.kawaii = STYLES.cute; STYLES.gothic = STYLES.goth; STYLES.street = STYLES.streetwear; STYLES.christmas = STYLES.winter;
// accessories and layered clothing; a default free avatar has fewer than three of these
const DRESSED = new Set([8, 41, 42, 43, 44, 45, 46, 47, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
const SHOWN = [8, 42, 43, 44, 45, 46, 47, 41, 67, 68, 64, 65, 66, 69, 72, 70, 11, 12, 2];
const MAX_POSTS = 8000;
const REFILL_EVERY = 4 * 60 * 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function roblox(sub, path, init) {
  for (let a = 0; a < 3; a++) {
    const host = a === 1 ? 'roproxy.com' : 'roblox.com';
    try {
      const r = await fetch(`https://${sub}.${host}${path}`, {headers: {'Accept': 'application/json', ...(init && init.body ? {'Content-Type': 'application/json'} : {})}, ...init});
      if (r.status === 429 || r.status >= 500) { await sleep(400 * (a + 1)); continue; }
      if (!r.ok) return null;
      return JSON.parse((await r.text()).replace(/"(id|targetId|userId)":(\d{15,})/g, '"$1":"$2"'));
    } catch (e) { await sleep(300); }
  }
  return null;
}
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({length: Math.min(n, items.length)}, async () => { while (i < items.length) { const x = items[i++]; try { await fn(x); } catch (e) {} } }));
}
async function thumbs(kind, ids, size) {
  const path = {body: 'users/avatar', head: 'users/avatar-headshot', asset: 'assets'}[kind];
  const param = {body: 'userIds', head: 'userIds', asset: 'assetIds'}[kind];
  const out = {};
  for (let i = 0; i < ids.length; i += 100) {
    const d = await roblox('thumbnails', `/v1/${path}?${param}=${ids.slice(i, i + 100).join(',')}&size=${size}&format=Png&isCircular=false`);
    for (const t of (d && d.data) || []) if (t.state === 'Completed' && t.imageUrl) out[String(t.targetId)] = t.imageUrl;
  }
  return out;
}
function tagsOf(a) {
  return ' ' + ((a && a.assets) || []).map(x => String(x.name || '').toLowerCase()).join(' | ') + ' ';
}
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra}});

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.filling = null;
    this.rate = new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`CREATE TABLE IF NOT EXISTS posts (
        id TEXT PRIMARY KEY, uid TEXT, user TEXT, dn TEXT, ver INTEGER, type TEXT, n INTEGER, top TEXT,
        img TEXT, head TEXT, icons TEXT, avatar TEXT, rnd INTEGER, created INTEGER, pic INTEGER)`);
      this.sql.exec('CREATE INDEX IF NOT EXISTS posts_created ON posts(created)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS counts (id TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, meta TEXT, t INTEGER)');
      this.sql.exec('CREATE INDEX IF NOT EXISTS counts_n ON counts(n)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS likes (id TEXT, client TEXT, t INTEGER, PRIMARY KEY (id, client))');
      this.sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)');
      // words to search by: the names of everything a player wears
      try { this.sql.exec('ALTER TABLE posts ADD COLUMN tags TEXT'); } catch (e) {}
      for (const r of this.sql.exec('SELECT id, avatar FROM posts WHERE tags IS NULL LIMIT 5000').toArray()) {
        let a = null; try { a = JSON.parse(r.avatar || 'null'); } catch (e) {}
        this.sql.exec('UPDATE posts SET tags = ? WHERE id = ?', tagsOf(a), r.id);
      }
      if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + 3000);
    });
  }
  kv(k, v) {
    if (v === undefined) { const r = this.sql.exec('SELECT v FROM kv WHERE k = ?', k).toArray()[0]; return r ? JSON.parse(r.v) : null; }
    this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, JSON.stringify(v));
  }
  count() { return this.sql.exec('SELECT COUNT(*) AS c FROM posts WHERE img IS NOT NULL').one().c; }

  async alarm() {
    try { await this.refill(80); } finally { await this.ctx.storage.setAlarm(Date.now() + REFILL_EVERY); }
  }

  refill(want) {
    if (!this.filling) this.filling = this.doRefill(want).finally(() => { this.filling = null; });
    return this.filling;
  }
  async doRefill(want) {
    // 1. players: newest members of a few big public groups, walking further back each time
    const cur = this.kv('cursors') || {};
    const groups = GROUPS.slice().sort(() => Math.random() - .5).slice(0, 4);
    let users = [];
    await Promise.all(groups.map(async g => {
      const c = cur[g] || '';
      const d = await roblox('groups', `/v1/groups/${g}/users?limit=100&sortOrder=Desc${c ? '&cursor=' + encodeURIComponent(c) : ''}`);
      if (!d) return;
      cur[g] = d.nextPageCursor || '';
      users.push(...(d.data || []).map(x => x.user).filter(u => u && u.userId));
    }));
    this.kv('cursors', cur);
    const have = new Set(this.sql.exec('SELECT uid FROM posts').toArray().map(r => r.uid));
    users = users.filter(u => !have.has(String(u.userId))).sort(() => Math.random() - .5).slice(0, want * 2);

    // 2. what each of them wears right now; default free avatars are left out
    const fresh = [];
    await pool(users, 6, async u => {
      if (fresh.length >= want) return;
      const a = await roblox('avatar', `/v2/avatar/users/${u.userId}/avatar`);
      if (!a || (a.assets || []).filter(x => DRESSED.has(x.assetType.id)).length < 3) return;
      fresh.push({u, a});
    });

    // 3. pictures, asked for in bulk
    const uids = fresh.map(x => String(x.u.userId));
    const [bodies, heads] = await Promise.all([thumbs('body', uids, '420x420'), thumbs('head', uids, '150x150')]);
    const shownOf = a => (a.assets || []).slice().sort((x, y) => {
      const i = SHOWN.indexOf(x.assetType.id), j = SHOWN.indexOf(y.assetType.id);
      return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
    }).slice(0, 4);
    const iconIds = [...new Set(fresh.flatMap(x => shownOf(x.a).map(s => String(s.id))))];
    const icons = await thumbs('asset', iconIds, '150x150');

    const now = Date.now();
    for (const {u, a} of fresh) {
      const uid = String(u.userId), sh = shownOf(a);
      const top = (a.assets || []).find(x => [8, 42, 43, 44, 45, 46, 47].includes(x.assetType.id)) || sh[0];
      this.sql.exec(`INSERT OR REPLACE INTO posts (id, uid, user, dn, ver, type, n, top, img, head, icons, avatar, rnd, created, pic, tags)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        'look-' + uid, uid, u.username, u.displayName || u.username, u.hasVerifiedBadge ? 1 : 0, a.playerAvatarType || '',
        (a.assets || []).length, top ? top.name : 'Current look', bodies[uid] || null, heads[uid] || null,
        JSON.stringify(sh.map(s => ({id: String(s.id), name: s.name, img: icons[String(s.id)] || null}))),
        JSON.stringify({assets: a.assets, bodyColor3s: a.bodyColor3s, bodyColors: a.bodyColors, scales: a.scales, playerAvatarType: a.playerAvatarType}),
        Math.floor(Math.random() * 1e6), now, now, tagsOf(a));
    }

    // 4. posts whose picture wasn't ready get another try; pictures older than 20 days are renewed
    const old = this.sql.exec('SELECT uid FROM posts WHERE img IS NULL OR pic < ? LIMIT 200', now - 20 * 864e5).toArray().map(r => r.uid);
    if (old.length) {
      const b = await thumbs('body', old, '420x420');
      for (const uid of old) if (b[uid]) this.sql.exec('UPDATE posts SET img = ?, pic = ? WHERE uid = ?', b[uid], now, uid);
    }

    // 5. keep the feed from growing forever: the oldest posts nobody liked go first
    const total = this.sql.exec('SELECT COUNT(*) AS c FROM posts').one().c;
    if (total > MAX_POSTS) {
      this.sql.exec(`DELETE FROM posts WHERE id IN (SELECT p.id FROM posts p LEFT JOIN counts c ON c.id = p.id
        WHERE IFNULL(c.n, 0) = 0 ORDER BY p.created ASC LIMIT ?)`, total - MAX_POSTS);
    }
    this.trending();
    return fresh.length;
  }

  // the items worn most across the feed, with their pictures
  async trending() {
    const cnt = new Map();
    for (const r of this.sql.exec('SELECT icons FROM posts WHERE img IS NOT NULL ORDER BY created DESC LIMIT 600').toArray()) {
      for (const s of JSON.parse(r.icons || '[]')) {
        const x = cnt.get(s.id) || {id: s.id, name: s.name, img: s.img, n: 0};
        x.n++; if (!x.img && s.img) x.img = s.img; cnt.set(s.id, x);
      }
    }
    this.kv('trending', [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, 8));
  }

  post(r) {
    return {id: r.id, uid: r.uid, user: r.user, dn: r.dn, ver: !!r.ver, type: r.type, n: r.n, top: r.top, img: r.img, head: r.head,
      icons: JSON.parse(r.icons || '[]'), avatar: JSON.parse(r.avatar || 'null'), likes: r.likes || 0, created: r.created};
  }

  async fetch(request) {
    const url = new URL(request.url), p = url.pathname, q = url.searchParams;

    if (p === '/api/feed') {
      const sort = q.get('sort') || 'foryou';
      const limit = Math.min(30, Math.max(1, +q.get('limit') || 20));
      const offset = Math.max(0, +q.get('offset') || 0);
      // the very first visit waits for a first batch; later the feed grows on its own
      if (this.count() < 20) await this.refill(30);
      else if (this.count() < 400 && !this.filling) this.refill(40);
      if (sort === 'top') {
        const rows = this.sql.exec('SELECT id, n, meta FROM counts WHERE n > 0 ORDER BY n DESC, t DESC LIMIT ? OFFSET ?', limit, offset).toArray();
        const ids = rows.map(r => r.id);
        const posts = ids.length ? this.sql.exec(`SELECT p.*, c.n AS likes FROM posts p JOIN counts c ON c.id = p.id WHERE p.id IN (${ids.map(() => '?').join(',')})`, ...ids).toArray() : [];
        const byId = new Map(posts.map(r => [r.id, this.post(r)]));
        const out = rows.map(r => byId.get(r.id) || (r.meta ? {...JSON.parse(r.meta), id: r.id, likes: r.n} : null)).filter(Boolean);
        return json({posts: out, next: rows.length === limit ? offset + limit : null});
      }
      const seed = Math.abs(+q.get('seed') || 1) % 1000003;
      // looking for a style: posts that wear the most matching items come first
      const word = (q.get('q') || '').toLowerCase().trim().slice(0, 40);
      if (word) {
        const terms = [...new Set([word, ...(STYLES[word] || [])])].slice(0, 26);
        const score = terms.map(() => '(p.tags LIKE ?)').join(' + ');
        const args = terms.map(t => '%' + t.replace(/[%_]/g, '') + '%');
        const rows = this.sql.exec(`SELECT p.*, IFNULL(c.n, 0) AS likes, (${score}) AS sc FROM posts p LEFT JOIN counts c ON c.id = p.id
          WHERE p.img IS NOT NULL AND (${score}) > 0 ORDER BY sc DESC, ((p.rnd * 7919 + ${seed}) % 1000003) LIMIT ? OFFSET ?`, ...args, ...args, limit, offset).toArray();
        return json({posts: rows.map(r => this.post(r)), next: rows.length === limit ? offset + limit : null, styles: Object.keys(STYLES)});
      }
      const order = sort === 'new' ? 'p.created DESC' : `((p.rnd * 7919 + ${seed}) % 1000003)`;
      const rows = this.sql.exec(`SELECT p.*, IFNULL(c.n, 0) AS likes FROM posts p LEFT JOIN counts c ON c.id = p.id
        WHERE p.img IS NOT NULL ORDER BY ${order} LIMIT ? OFFSET ?`, limit, offset).toArray();
      return json({posts: rows.map(r => this.post(r)), next: rows.length === limit ? offset + limit : null});
    }

    if (p === '/api/likes') {
      const ids = (q.get('ids') || '').split(',').filter(Boolean).slice(0, 120);
      const client = (q.get('client') || '').slice(0, 64);
      const n = {}, mine = [];
      if (ids.length) {
        const marks = ids.map(() => '?').join(',');
        for (const r of this.sql.exec(`SELECT id, n FROM counts WHERE id IN (${marks})`, ...ids).toArray()) n[r.id] = r.n;
        if (client) for (const r of this.sql.exec(`SELECT id FROM likes WHERE client = ? AND id IN (${marks})`, client, ...ids).toArray()) mine.push(r.id);
      }
      return json({n, mine});
    }

    if (p === '/api/like' && request.method === 'POST') {
      let b; try { b = await request.json(); } catch (e) { return json({error: 'bad request'}, 400); }
      const id = String(b.id || '').slice(0, 64), client = String(b.client || '').slice(0, 64);
      if (!/^(look-)?\d{1,20}$/.test(id) || client.length < 8) return json({error: 'bad request'}, 400);
      // a light brake against one address spamming likes
      const ip = request.headers.get('CF-Connecting-IP') || 'x', now = Date.now();
      const rt = (this.rate.get(ip) || []).filter(t => t > now - 60000);
      if (rt.length >= 60) return json({error: 'slow down'}, 429);
      rt.push(now); this.rate.set(ip, rt);
      if (this.rate.size > 5000) this.rate.clear();
      let changed = 0;
      if (b.on) changed = this.sql.exec('INSERT OR IGNORE INTO likes (id, client, t) VALUES (?, ?, ?)', id, client, now).rowsWritten;
      else changed = this.sql.exec('DELETE FROM likes WHERE id = ? AND client = ?', id, client).rowsWritten;
      if (changed) {
        // outfits liked on a player's page bring a small card with them, so "Most liked" can show them too
        const meta = b.on && b.meta ? JSON.stringify({name: String(b.meta.name || '').slice(0, 80), img: String(b.meta.img || '').slice(0, 300),
          user: String(b.meta.user || '').slice(0, 40), dn: String(b.meta.dn || b.meta.user || '').slice(0, 40), uid: String(b.meta.uid || '').slice(0, 20),
          n: +b.meta.n || 0, type: String(b.meta.type || '').slice(0, 4), top: String(b.meta.name || '').slice(0, 80)}) : null;
        this.sql.exec(`INSERT INTO counts (id, n, meta, t) VALUES (?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET n = MAX(0, n + excluded.n), meta = IFNULL(excluded.meta, meta), t = excluded.t`, id, b.on ? 1 : -1, meta, now);
      }
      const r = this.sql.exec('SELECT n FROM counts WHERE id = ?', id).toArray()[0];
      return json({n: r ? r.n : 0, on: !!b.on});
    }

    if (p === '/api/trending') {
      if (!this.kv('trending')) await this.trending();
      return json({items: this.kv('trending') || []});
    }

    if (p === '/api/stats') {
      const posts = this.count();
      const likes = this.sql.exec('SELECT IFNULL(SUM(n), 0) AS s FROM counts').one().s;
      const items = this.sql.exec('SELECT IFNULL(SUM(n), 0) AS s FROM posts WHERE img IS NOT NULL').one().s;
      const heads = this.sql.exec('SELECT user, head FROM posts WHERE head IS NOT NULL ORDER BY RANDOM() LIMIT 40').toArray();
      return json({posts, likes, items, heads});
    }

    return json({error: 'not found'}, 404);
  }
}
