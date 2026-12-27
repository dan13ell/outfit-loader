// Outfit Loader's shared memory: the Explore feed and the likes.
// One Durable Object (with its own small SQLite database) keeps
//   - posts:  random Roblox players and what they're wearing, ready to show (pictures included)
//   - counts: how many likes anything has (feed posts and outfits liked on player pages)
//   - likes:  which anonymous visitor liked what, so a like counts once
//   - styles: which posts fit a style (meme, emo…), so style search never reads the whole table
// Every 2 minutes it adds new players to the feed by itself, so visitors never wait for that.
// Nothing is ever deleted: the feed only grows. Every query below reads only the rows it shows
// (through an index), so it stays fast and cheap with millions of posts.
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
const REFILL_EVERY = 2 * 60 * 1000;
// items that go in the catalog (accessories, clothing, faces, heads); body parts and animations come in bundles
const ITEM_TYPES = new Set([2, 8, 11, 12, 18, 41, 42, 43, 44, 45, 46, 47, 64, 65, 66, 67, 68, 69, 70, 71, 72, 79]);
const STYLE_KEYS = ['meme', 'emo', 'goth', 'cute', 'y2k', 'anime', 'preppy', 'sporty', 'fantasy', 'rich', 'streetwear', 'cowboy', 'winter', 'robot', 'animal'];
const ALIAS = {memes: 'meme', kawaii: 'cute', gothic: 'goth', street: 'streetwear', christmas: 'winter', funny: 'meme', noob: 'meme', scene: 'emo', punk: 'emo', sport: 'sporty', sports: 'sporty', fairy: 'fantasy'};
const sleep = ms => new Promise(r => setTimeout(r, ms));

// how many requests went out and how many Roblox refused (429), to find the fastest safe pace
const NET = {req: 0, r429: 0};
async function roblox(sub, path, init) {
  for (let a = 0; a < 3; a++) {
    NET.req++;
    const host = a === 1 ? 'roproxy.com' : 'roblox.com';
    try {
      const r = await fetch(`https://${sub}.${host}${path}`, {headers: {'Accept': 'application/json', ...(init && init.body ? {'Content-Type': 'application/json'} : {})}, ...init});
      if (r.status === 429 || r.status >= 500) { if (r.status === 429) NET.r429++; await sleep(400 * (a + 1)); continue; }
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
  const path = {body: 'users/avatar', head: 'users/avatar-headshot', asset: 'assets', outfit: 'users/outfits'}[kind];
  const param = {body: 'userIds', head: 'userIds', asset: 'assetIds', outfit: 'userOutfitIds'}[kind];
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
// how well a post fits each style: the number of the style's words found in its item names
function stylesOf(tags) {
  const out = [];
  for (const k of STYLE_KEYS) { const sc = STYLES[k].filter(w => tags.includes(w)).length; if (sc) out.push([k, sc]); }
  return out;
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
      // one like per post per internet connection: a visitor who comes back in another browser, a private
      // window or with cleared data gets a new visitor id, but the like still counts once. Addresses are
      // stored only as salted hashes. cnt says whether a like was counted.
      try { this.sql.exec('ALTER TABLE likes ADD COLUMN cnt INTEGER DEFAULT 1'); } catch (e) {}
      try { this.sql.exec('ALTER TABLE likes ADD COLUMN ip TEXT'); } catch (e) {}
      this.sql.exec('CREATE TABLE IF NOT EXISTS likeip (id TEXT, ip TEXT, t INTEGER, PRIMARY KEY (id, ip))');
      // words to search by: the names of everything a player wears
      try { this.sql.exec('ALTER TABLE posts ADD COLUMN tags TEXT'); } catch (e) {}
      this.sql.exec('CREATE INDEX IF NOT EXISTS posts_rnd ON posts(rnd)');
      this.sql.exec('CREATE INDEX IF NOT EXISTS posts_pic ON posts(pic)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS styles (style TEXT, id TEXT, sc INTEGER, rnd INTEGER, PRIMARY KEY (style, id))');
      this.sql.exec('CREATE INDEX IF NOT EXISTS styles_order ON styles(style, sc DESC, rnd)');
      // a post is a player's current look ('look') or one of their saved outfits ('fit')
      try { this.sql.exec("ALTER TABLE posts ADD COLUMN kind TEXT DEFAULT 'look'"); } catch (e) {}
      try { this.sql.exec('ALTER TABLE posts ADD COLUMN name TEXT'); } catch (e) {}
      // players already looked at, so nobody is fetched twice
      this.sql.exec('CREATE TABLE IF NOT EXISTS seen (uid TEXT PRIMARY KEY)');
      // follows: who follows whom (anonymous visitor ids), and how many followers each player has here
      this.sql.exec('CREATE TABLE IF NOT EXISTS follows (uid TEXT, client TEXT, t INTEGER, PRIMARY KEY (uid, client))');
      this.sql.exec('CREATE TABLE IF NOT EXISTS fcount (uid TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, name TEXT, dn TEXT, head TEXT)');
      this.sql.exec('CREATE INDEX IF NOT EXISTS posts_uid ON posts(uid, created)');
      // the catalog: how many players wear each item, and who
      this.sql.exec('CREATE TABLE IF NOT EXISTS items (aid TEXT PRIMARY KEY, name TEXT, type INTEGER, n INTEGER NOT NULL DEFAULT 0, img TEXT)');
      this.sql.exec('CREATE INDEX IF NOT EXISTS items_n ON items(n DESC)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS wear (aid TEXT, id TEXT, rnd INTEGER, PRIMARY KEY (aid, id))');
      this.sql.exec('CREATE INDEX IF NOT EXISTS wear_order ON wear(aid, rnd)');
      // what an item costs, as visitors' pages found out (0 = free or a default item that isn't sold)
      try { this.sql.exec('ALTER TABLE items ADD COLUMN price INTEGER'); } catch (e) {}
      // once: fill in what older posts didn't have yet, and start the counters
      if (!this.kv('v2')) {
        for (const r of this.sql.exec('SELECT id, avatar, tags, rnd FROM posts').toArray()) {
          let tags = r.tags;
          if (tags == null) { let a = null; try { a = JSON.parse(r.avatar || 'null'); } catch (e) {} tags = tagsOf(a); this.sql.exec('UPDATE posts SET tags = ? WHERE id = ?', tags, r.id); }
          for (const [k, sc] of stylesOf(tags)) this.sql.exec('INSERT OR REPLACE INTO styles (style, id, sc, rnd) VALUES (?, ?, ?, ?)', k, r.id, sc, r.rnd);
        }
        this.sql.exec('UPDATE posts SET pic = 0 WHERE img IS NULL');
        const c = this.sql.exec('SELECT COUNT(*) AS c, IFNULL(SUM(n), 0) AS s FROM posts WHERE img IS NOT NULL').one();
        this.kv('npost', c.c); this.kv('nitems', c.s); this.kv('v2', 1);
      }
      if (!this.kv('v3')) {
        for (const r of this.sql.exec('SELECT id, avatar, icons, rnd FROM posts').toArray()) {
          let a = null, ic = []; try { a = JSON.parse(r.avatar || 'null'); ic = JSON.parse(r.icons || '[]'); } catch (e) {}
          this.wearing(r.id, a, ic, r.rnd);
        }
        this.kv('v3', 1);
      }
      // switched off (PAUSED = "1"): the feed stops filling; it starts again on the first visit after switching on
      if (env.PAUSED === '1') await ctx.storage.deleteAlarm();
      else if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + 3000);
    });
  }
  // a salted hash of a visitor's address, so the address itself is never stored
  async ipHash(ip) {
    if (!this.salt) { this.salt = this.kv('salt'); if (!this.salt) { this.salt = crypto.randomUUID(); this.kv('salt', this.salt); } }
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.salt + '|' + ip));
    return [...new Uint8Array(d)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  kv(k, v) {
    if (v === undefined) { const r = this.sql.exec('SELECT v FROM kv WHERE k = ?', k).toArray()[0]; return r ? JSON.parse(r.v) : null; }
    this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, JSON.stringify(v));
  }
  // remember who wears what, for the catalog
  wearing(id, a, icons, rnd) {
    const pic = new Map((icons || []).map(x => [String(x.id), x.img]));
    for (const x of (a && a.assets) || []) {
      if (!ITEM_TYPES.has(x.assetType.id)) continue;
      const aid = String(x.id);
      if (!this.sql.exec('INSERT OR IGNORE INTO wear (aid, id, rnd) VALUES (?, ?, ?)', aid, id, rnd).rowsWritten) continue;
      this.sql.exec(`INSERT INTO items (aid, name, type, n, img) VALUES (?, ?, ?, 1, ?)
        ON CONFLICT(aid) DO UPDATE SET n = n + 1, img = IFNULL(items.img, excluded.img)`, aid, String(x.name || '').slice(0, 120), x.assetType.id, pic.get(aid) || null);
    }
  }
  // kept as running totals, because counting millions of rows on every visit would be slow
  count() { return this.kv('npost') || 0; }
  bump(posts, items) { this.kv('npost', this.count() + posts); this.kv('nitems', (this.kv('nitems') || 0) + items); }

  // the feed fills itself all the time, as fast as Roblox lets it (the pace adapts to Roblox's 429 answers)
  async alarm() {
    if (this.env && this.env.PAUSED === '1') return;   // switched off: no new alarm, so the refill loop stops
    let next = REFILL_EVERY;
    try { const r = await this.refill(); next = r && r.slow ? 30000 : 4000; }
    finally { await this.ctx.storage.setAlarm(Date.now() + next); }
  }

  refill(want) {
    if (!this.filling) this.filling = this.doRefill(want).finally(() => { this.filling = null; });
    return this.filling;
  }
  async doRefill(wantIn) {
    const t0 = Date.now();
    NET.req = 0; NET.r429 = 0;
    let conc = this.kv('conc') || 8;
    // players per run grow with the pace, but one run stays well under Cloudflare's request limit
    const want = wantIn || Math.min(220, conc * 8);
    // 1. players: newest members of a few big public groups, walking further back each time
    const cur = this.kv('cursors') || {};
    const groups = GROUPS.slice().sort(() => Math.random() - .5).slice(0, Math.min(GROUPS.length, Math.ceil(want / 70) + 2));
    let users = [];
    await Promise.all(groups.map(async g => {
      const c = cur[g] || '';
      const d = await roblox('groups', `/v1/groups/${g}/users?limit=100&sortOrder=Desc${c ? '&cursor=' + encodeURIComponent(c) : ''}`);
      if (!d) return;
      cur[g] = d.nextPageCursor || '';
      users.push(...(d.data || []).map(x => x.user).filter(u => u && u.userId));
    }));
    this.kv('cursors', cur);
    // only the players just found are looked up, not the whole table
    const have = new Set();
    const uidsAll = [...new Set(users.map(u => String(u.userId)))];
    for (let i = 0; i < uidsAll.length; i += 90) {
      const ch = uidsAll.slice(i, i + 90);
      for (const r of this.sql.exec(`SELECT uid FROM seen WHERE uid IN (${ch.map(() => '?').join(',')})`, ...ch).toArray()) have.add(r.uid);
      const lk = ch.map(u => 'look-' + u);
      for (const r of this.sql.exec(`SELECT uid FROM posts WHERE id IN (${lk.map(() => '?').join(',')})`, ...lk).toArray()) have.add(r.uid);
    }
    const seenU = new Set();
    users = users.filter(u => { const k = String(u.userId); if (have.has(k) || seenU.has(k)) return false; seenU.add(k); return true; }).sort(() => Math.random() - .5).slice(0, want);
    for (const u of users) this.sql.exec('INSERT OR IGNORE INTO seen (uid) VALUES (?)', String(u.userId));

    const {fresh, fits, addP, addI} = await this.ingest(users, conc, false);
    const now = Date.now();
    this.bump(addP, addI);

    // 4. Roblox picture links expire after about 30 days: the oldest ones (and missing ones) are renewed
    const old = this.sql.exec('SELECT id, uid, img, kind FROM posts WHERE pic < ? ORDER BY pic LIMIT 400', now - 20 * 864e5).toArray();
    if (old.length) {
      const looks = old.filter(r => r.kind !== 'fit'), fitsOld = old.filter(r => r.kind === 'fit');
      const [b, fb] = await Promise.all([thumbs('body', looks.map(r => r.uid), '420x420'), thumbs('outfit', fitsOld.map(r => r.id), '420x420')]);
      let got = 0;
      for (const r of old) {
        const img = r.kind === 'fit' ? fb[r.id] : b[r.uid];
        // a picture still being drawn by Roblox is asked for again in a few hours
        if (img) { this.sql.exec('UPDATE posts SET img = ?, pic = ? WHERE id = ?', img, now, r.id); if (!r.img) got++; }
        else this.sql.exec('UPDATE posts SET pic = ? WHERE id = ?', r.img ? now - 19 * 864e5 : now - 20 * 864e5 + 3 * 36e5, r.id);
      }
      if (got) this.bump(got, 0);
    }
    if (now - (this.kv('trendT') || 0) > 10 * 60e3) { this.kv('trendT', now); this.trending(); }
    // the pace for next time: slower after many 429s, a little faster otherwise
    const ratio = NET.r429 / Math.max(1, NET.req), made = fresh.length + fits.length;
    conc = ratio > 0.08 ? Math.max(2, Math.floor(conc / 2)) : made ? Math.min(40, conc + 2) : conc;
    this.kv('conc', conc);
    const run = {t: now, ms: Date.now() - t0, users: users.length, looks: fresh.length, fits: fits.length, req: NET.req, r429: NET.r429, conc};
    this.kv('lastRun', run);
    const hr = this.kv('hour') || {t: now, n: 0};
    if (now - hr.t > 36e5) { hr.t = now; hr.n = 0; }
    hr.n += made; this.kv('hour', hr);
    return {made, slow: ratio > 0.08 || !users.length};
  }

  // what players wear right now (default free avatars are left out) and all their saved outfits, stored as posts
  async ingest(users, conc, everyLook) {
    // 2. what each of them wears right now (default free avatars are left out), and all their saved outfits
    const fresh = [], fits = [];
    let k = 0;
    await pool(users, conc, async u => {
      // saved outfits give the most looks per request, so the current look (needed for the catalog) is asked for every other player only
      const [a, o] = await Promise.all([
        everyLook || k++ % 2 === 0 ? roblox('avatar', `/v2/avatar/users/${u.userId}/avatar`) : null,
        roblox('avatar', `/v2/avatar/users/${u.userId}/outfits?itemsPerPage=50&isEditable=true`)
      ]);
      if (a && (a.assets || []).filter(x => DRESSED.has(x.assetType.id)).length >= 3) fresh.push({u, a});
      for (const f of (o && o.data) || []) if (f.id && f.name && f.isEditable !== false) fits.push({u, f});
    });

    // 3. pictures, asked for in bulk
    const uids = fresh.map(x => String(x.u.userId));
    const headIds = [...new Set([...uids, ...fits.map(x => String(x.u.userId))])];
    const [bodies, heads, fitPics] = await Promise.all([thumbs('body', uids, '420x420'), thumbs('head', headIds, '150x150'), thumbs('outfit', fits.map(x => String(x.f.id)), '420x420')]);
    const shownOf = a => (a.assets || []).slice().sort((x, y) => {
      const i = SHOWN.indexOf(x.assetType.id), j = SHOWN.indexOf(y.assetType.id);
      return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
    }).slice(0, 4);
    const iconIds = [...new Set(fresh.flatMap(x => shownOf(x.a).map(s => String(s.id))))];
    const icons = await thumbs('asset', iconIds, '150x150');

    const now = Date.now();
    let addP = 0, addI = 0;
    for (const {u, a} of fresh) {
      const uid = String(u.userId), sh = shownOf(a), tags = tagsOf(a), rnd = Math.floor(Math.random() * 1e6);
      const top = (a.assets || []).find(x => [8, 42, 43, 44, 45, 46, 47].includes(x.assetType.id)) || sh[0];
      this.sql.exec(`INSERT OR REPLACE INTO posts (id, uid, user, dn, ver, type, n, top, img, head, icons, avatar, rnd, created, pic, tags)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        'look-' + uid, uid, u.username, u.displayName || u.username, u.hasVerifiedBadge ? 1 : 0, a.playerAvatarType || '',
        (a.assets || []).length, top ? top.name : 'Current look', bodies[uid] || null, heads[uid] || null,
        JSON.stringify(sh.map(s => ({id: String(s.id), name: s.name, img: icons[String(s.id)] || null}))),
        JSON.stringify({assets: (a.assets || []).map(x => ({id: x.id, name: x.name, assetType: {id: x.assetType.id, name: x.assetType.name}})), bodyColor3s: a.bodyColor3s, bodyColors: a.bodyColors, scales: a.scales, playerAvatarType: a.playerAvatarType}),
        rnd, now, bodies[uid] ? now : 0, tags);
      for (const [k, sc] of stylesOf(tags)) this.sql.exec('INSERT OR REPLACE INTO styles (style, id, sc, rnd) VALUES (?, ?, ?, ?)', k, 'look-' + uid, sc, rnd);
      this.wearing('look-' + uid, a, sh.map(x => ({id: String(x.id), img: icons[String(x.id)] || null})), rnd);
      if (bodies[uid]) { addP++; addI += (a.assets || []).length; }
    }
    // saved outfits: a picture and a name; what they're made of is fetched when someone opens one
    for (const {u, f} of fits) {
      const uid = String(u.userId), id = String(f.id), rnd = Math.floor(Math.random() * 1e6), tags = ' ' + String(f.name).toLowerCase() + ' ';
      this.sql.exec(`INSERT OR IGNORE INTO posts (id, uid, user, dn, ver, type, n, top, img, head, icons, avatar, rnd, created, pic, tags, kind, name)
        VALUES (?, ?, ?, ?, ?, '', 0, NULL, ?, ?, '[]', NULL, ?, ?, ?, ?, 'fit', ?)`,
        id, uid, u.username, u.displayName || u.username, u.hasVerifiedBadge ? 1 : 0, fitPics[id] || null, heads[uid] || null, rnd, now, fitPics[id] ? now : 0, tags, String(f.name).slice(0, 80));
      for (const [k, sc] of stylesOf(tags)) this.sql.exec('INSERT OR REPLACE INTO styles (style, id, sc, rnd) VALUES (?, ?, ?, ?)', k, id, sc, rnd);
      if (fitPics[id]) addP++;
    }
    return {fresh, fits, addP, addI};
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
    return {id: r.id, kind: r.kind || 'look', name: r.name || undefined, uid: r.uid, user: r.user, dn: r.dn, ver: !!r.ver, type: r.type, n: r.n, top: r.top, img: r.img, head: r.head,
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
      const cols = `p.id, p.kind, p.name, p.uid, p.user, p.dn, p.ver, p.type, p.n, p.top, p.img, p.head, p.icons, p.avatar, p.created, IFNULL(c.n, 0) AS likes`;
      const out = rows => rows.map(r => this.post(r));
      // the looks of the players someone follows, newest first
      if (sort === 'following') {
        const uids = (q.get('uids') || '').split(',').filter(x => /^\d{1,20}$/.test(x)).slice(0, 200);
        if (!uids.length) return json({posts: [], next: null});
        const rows = this.sql.exec(`SELECT ${cols} FROM posts p LEFT JOIN counts c ON c.id = p.id
          WHERE p.uid IN (${uids.map(() => '?').join(',')}) AND p.img IS NOT NULL ORDER BY p.created DESC LIMIT ? OFFSET ?`, ...uids, limit, offset).toArray();
        return json({posts: out(rows), next: rows.length === limit ? offset + limit : null});
      }
      // everyone wearing one catalog item
      const item = q.get('item');
      if (item && /^\d{1,20}$/.test(item)) {
        const rows = this.sql.exec(`SELECT ${cols} FROM wear w JOIN posts p ON p.id = w.id LEFT JOIN counts c ON c.id = p.id
          WHERE w.aid = ? AND p.img IS NOT NULL ORDER BY w.rnd LIMIT ? OFFSET ?`, item, limit, offset).toArray();
        return json({posts: out(rows), next: rows.length === limit ? offset + limit : null});
      }
      // looking for a style: posts that wear the most matching items come first
      let word = (q.get('q') || '').toLowerCase().trim().slice(0, 40);
      word = ALIAS[word] || word;
      if (word && STYLE_KEYS.includes(word)) {
        const rows = this.sql.exec(`SELECT ${cols} FROM styles s JOIN posts p ON p.id = s.id LEFT JOIN counts c ON c.id = p.id
          WHERE s.style = ? AND p.img IS NOT NULL ORDER BY s.sc DESC, s.rnd LIMIT ? OFFSET ?`, word, limit, offset).toArray();
        return json({posts: out(rows), next: rows.length === limit ? offset + limit : null});
      }
      if (word) {
        // any other word: item names that contain it, newest first (stops reading once the page is full)
        const rows = this.sql.exec(`SELECT ${cols} FROM posts p LEFT JOIN counts c ON c.id = p.id
          WHERE p.img IS NOT NULL AND p.tags LIKE ? ORDER BY p.created DESC LIMIT ? OFFSET ?`, '%' + word.replace(/[%_]/g, '') + '%', limit, offset).toArray();
        return json({posts: out(rows), next: rows.length === limit ? offset + limit : null});
      }
      if (sort === 'new') {
        const rows = this.sql.exec(`SELECT ${cols} FROM posts p LEFT JOIN counts c ON c.id = p.id
          WHERE p.img IS NOT NULL ORDER BY p.created DESC LIMIT ? OFFSET ?`, limit, offset).toArray();
        return json({posts: out(rows), next: rows.length === limit ? offset + limit : null});
      }
      // For you: each page starts at a random place in the shuffled order, so it reads only the rows it shows
      const start = Math.floor(((seed * 7919 + (offset / limit + 1) * 104729) % 1000003) / 1000003 * 1e6);
      let rows = this.sql.exec(`SELECT ${cols} FROM posts p LEFT JOIN counts c ON c.id = p.id
        WHERE p.rnd >= ? AND p.img IS NOT NULL ORDER BY p.rnd LIMIT ?`, start, limit).toArray();
      if (rows.length < limit) rows = rows.concat(this.sql.exec(`SELECT ${cols} FROM posts p LEFT JOIN counts c ON c.id = p.id
        WHERE p.rnd < ? AND p.img IS NOT NULL ORDER BY p.rnd LIMIT ?`, start, limit - rows.length).toArray());
      const total = this.count();
      return json({posts: out(rows), next: offset + limit < Math.max(total * 3, limit * 3) ? offset + limit : null});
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
      const iph = await this.ipHash(ip);
      let changed = 0;
      if (b.on) {
        if (this.sql.exec('INSERT OR IGNORE INTO likes (id, client, t, cnt, ip) VALUES (?, ?, ?, 0, ?)', id, client, now, iph).rowsWritten) {
          // counted only if nobody on this connection has liked it already
          if (this.sql.exec('INSERT OR IGNORE INTO likeip (id, ip, t) VALUES (?, ?, ?)', id, iph, now).rowsWritten) {
            this.sql.exec('UPDATE likes SET cnt = 1 WHERE id = ? AND client = ?', id, client);
            changed = 1;
          }
        }
      } else {
        const row = this.sql.exec('SELECT cnt, ip FROM likes WHERE id = ? AND client = ?', id, client).toArray()[0];
        if (row) {
          this.sql.exec('DELETE FROM likes WHERE id = ? AND client = ?', id, client);
          if (row.cnt) {
            changed = 1;
            if (row.ip) {
              this.sql.exec('DELETE FROM likeip WHERE id = ? AND ip = ?', id, row.ip);
              // someone else on the same connection still likes it: their like takes over the count
              const other = this.sql.exec('SELECT client FROM likes WHERE id = ? AND ip = ? AND cnt = 0 LIMIT 1', id, row.ip).toArray()[0];
              if (other) { this.sql.exec('UPDATE likes SET cnt = 1 WHERE id = ? AND client = ?', id, other.client); this.sql.exec('INSERT OR IGNORE INTO likeip (id, ip, t) VALUES (?, ?, ?)', id, row.ip, now); changed = 0; }
            }
          }
        }
      }
      if (changed) {
        // outfits liked on a player's page bring a small card with them, so "Most liked" can show them too
        const meta = b.on && b.meta ? JSON.stringify({name: String(b.meta.name || '').slice(0, 80), img: /^https:\/\/[a-z0-9.]*rbxcdn\.com\//.test(b.meta.img || '') ? String(b.meta.img).slice(0, 300) : '',
          user: String(b.meta.user || '').slice(0, 40), dn: String(b.meta.dn || b.meta.user || '').slice(0, 40), uid: String(b.meta.uid || '').slice(0, 20), head: /^https:\/\/[a-z0-9.]*rbxcdn\.com\//.test(b.meta.head || '') ? String(b.meta.head).slice(0, 300) : '',
          n: +b.meta.n || 0, type: String(b.meta.type || '').slice(0, 4), top: String(b.meta.name || '').slice(0, 80)}) : null;
        this.sql.exec(`INSERT INTO counts (id, n, meta, t) VALUES (?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET n = MAX(0, n + excluded.n), meta = IFNULL(excluded.meta, meta), t = excluded.t`, id, b.on ? 1 : -1, meta, now);
      }
      const r = this.sql.exec('SELECT n FROM counts WHERE id = ?', id).toArray()[0];
      return json({n: r ? r.n : 0, on: !!b.on});
    }

    if (p === '/api/follow' && request.method === 'POST') {
      let b; try { b = await request.json(); } catch (e) { return json({error: 'bad request'}, 400); }
      const uid = String(b.uid || ''), client = String(b.client || '').slice(0, 64);
      if (!/^\d{1,20}$/.test(uid) || client.length < 8) return json({error: 'bad request'}, 400);
      const ip = request.headers.get('CF-Connecting-IP') || 'x', now = Date.now();
      const rt = (this.rate.get(ip) || []).filter(t => t > now - 60000);
      if (rt.length >= 60) return json({error: 'slow down'}, 429);
      rt.push(now); this.rate.set(ip, rt);
      let changed = 0;
      if (b.on) changed = this.sql.exec('INSERT OR IGNORE INTO follows (uid, client, t) VALUES (?, ?, ?)', uid, client, now).rowsWritten;
      else changed = this.sql.exec('DELETE FROM follows WHERE uid = ? AND client = ?', uid, client).rowsWritten;
      if (changed) this.sql.exec(`INSERT INTO fcount (uid, n) VALUES (?, ?) ON CONFLICT(uid) DO UPDATE SET n = MAX(0, n + excluded.n)`, uid, b.on ? 1 : -1);
      // a followed player who isn't in the feed yet is added now, so their looks show up under Following
      if (b.on && !this.sql.exec('SELECT uid FROM seen WHERE uid = ?', uid).toArray().length) {
        this.sql.exec('INSERT OR IGNORE INTO seen (uid) VALUES (?)', uid);
        this.ctx.waitUntil((async () => {
          const u = await roblox('users', `/v1/users/${uid}`);
          if (!u || !u.id) return;
          const r = await this.ingest([{userId: u.id, username: u.name, displayName: u.displayName, hasVerifiedBadge: u.hasVerifiedBadge}], 1, true);
          this.bump(r.addP, r.addI);
        })().catch(() => {}));
      }
      const r = this.sql.exec('SELECT n FROM fcount WHERE uid = ?', uid).toArray()[0];
      return json({n: r ? r.n : 0, on: !!b.on});
    }
    if (p === '/api/followers') {
      const ids = (q.get('ids') || '').split(',').filter(x => /^\d{1,20}$/.test(x)).slice(0, 100);
      const n = {};
      if (ids.length) for (const r of this.sql.exec(`SELECT uid, n FROM fcount WHERE uid IN (${ids.map(() => '?').join(',')})`, ...ids).toArray()) n[r.uid] = r.n;
      return json({n});
    }

    if (p === '/api/items') {
      const types = (q.get('t') || '').split(',').map(Number).filter(t => ITEM_TYPES.has(t)).slice(0, 24);
      const limit = Math.min(60, Math.max(1, +q.get('limit') || 40)), offset = Math.max(0, +q.get('offset') || 0);
      // free and default items are left out unless asked for
      const paid = q.get('free') === '1' ? '' : ' AND (price IS NULL OR price > 0)';
      const rows = types.length
        ? this.sql.exec(`SELECT aid, name, type, n, img, price FROM items WHERE type IN (${types.map(() => '?').join(',')})${paid} ORDER BY n DESC LIMIT ? OFFSET ?`, ...types, limit, offset).toArray()
        : this.sql.exec(`SELECT aid, name, type, n, img, price FROM items WHERE 1${paid} ORDER BY n DESC LIMIT ? OFFSET ?`, limit, offset).toArray();
      return json({items: rows, next: rows.length === limit ? offset + limit : null});
    }
    if (p === '/api/item') {
      const id = q.get('id') || '';
      const r = /^\d{1,20}$/.test(id) ? this.sql.exec('SELECT aid, name, type, n, img FROM items WHERE aid = ?', id).toArray()[0] : null;
      return r ? json(r) : json({error: 'not found'}, 404);
    }
    if (p === '/api/item-pic' && request.method === 'POST') {
      // the page found pictures the feed didn't have; only Roblox's own picture links are kept
      let b; try { b = await request.json(); } catch (e) { return json({error: 'bad request'}, 400); }
      let n = 0;
      for (const [aid, v] of Object.entries((b && b.prices) || {}).slice(0, 60)) {
        if (/^\d{1,20}$/.test(aid) && Number.isInteger(v) && v >= 0 && v < 1e9) n += this.sql.exec('UPDATE items SET price = ? WHERE aid = ?', v, aid).rowsWritten;
      }
      for (const [aid, img] of Object.entries((b && b.pics) || (b && !b.prices ? b : {})).slice(0, 60)) {
        if (/^\d{1,20}$/.test(aid) && /^https:\/\/[a-z0-9.]*rbxcdn\.com\/[\w\-\/.]+$/.test(String(img))) n += this.sql.exec('UPDATE items SET img = ? WHERE aid = ? AND img IS NULL', String(img).slice(0, 300), aid).rowsWritten;
      }
      return json({ok: n});
    }

    if (p === '/api/trending') {
      if (!this.kv('trending')) await this.trending();
      return json({items: this.kv('trending') || []});
    }

    if (p === '/api/stats') {
      const posts = this.count();
      const likes = this.sql.exec('SELECT IFNULL(SUM(n), 0) AS s FROM counts').one().s;
      const items = this.kv('nitems') || 0;
      const heads = this.sql.exec('SELECT user, head FROM posts WHERE rnd >= ? AND head IS NOT NULL ORDER BY rnd LIMIT 40', Math.floor(Math.random() * 9e5)).toArray();
      const run = this.kv('lastRun'), hour = this.kv('hour');
      return json({posts, likes, items, heads, run, perHour: hour ? Math.round(hour.n / Math.max(1, (Date.now() - hour.t) / 36e5)) : 0});
    }

    return json({error: 'not found'}, 404);
  }
}
