/* ================= Roblox API through a proxy ================= */
const HOSTED_ = /^https?:$/.test(location.protocol);
const BASE = [
  {name:'RoProxy',    url:(s, p) => `https://${s}.roproxy.com${p}`, post:true},
  {name:'AllOrigins', url:(s, p) => `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://${s}.roblox.com${p}`)}`, post:false, slow:true}
];
const SELFP = HOSTED_ ? ((document.querySelector('meta[name=ol-proxy]') || {}).content || '') : '';
function proxies(){
  const c = (store.get('proxy', '') || '').trim();
  const list = c ? [{name:'Custom proxy', url:(s, p) => c.replace('{sub}', s).replace('{path}', p), post:true}, ...BASE] : BASE;
  return SELFP ? [{name:'This site', url:(s, p) => `${SELFP}/${s}${p}`, post:true}, ...list] : list;
}
let pref = 0;
const NET = {name:null, ok:null};
function pstate(name, ok){
  NET.name = name; NET.ok = ok;
  const el = $('#setNet');
  if(el) el.innerHTML = `<span class="dot ${ok ? 'ok' : 'bad'}"></span>${ok ? 'Connected via ' + esc(name) : 'No connection right now'}`;
}
// Roblox slows the shared proxy down when too many requests arrive, so requests are paced:
// about five a second, urgent work first, and a short pause for everything after a "too many requests" answer.
const GATE = {tok:8, cap:8, rate:.005, last:performance.now(), cool:{}, back:{}, q:[], t:0, fly:0, lowFly:0};
// the page's own Worker (or your own proxy) isn't shared with anyone, so it can go much faster
function tuneGate(){
  const own = !!SELFP || !!(store.get('proxy', '') || '').trim();
  GATE.rate = own ? .025 : .005; GATE.cap = own ? 24 : 8; GATE.tok = Math.min(GATE.tok, GATE.cap);
}
tuneGate();
// each Roblox service has its own limit, so a pause only holds back requests to that service
const coolLeft = sub => (GATE.cool[sub] || 0) - performance.now();
function gate(low, sub, bg){ return new Promise((res, rej) => { GATE.q.push({low, sub, bg, res, rej}); pump(); }); }
function pump(){
  clearTimeout(GATE.t); GATE.t = 0;
  const now = performance.now();
  GATE.tok = Math.min(GATE.cap, GATE.tok + (now - GATE.last) * GATE.rate); GATE.last = now;
  let wake = Infinity;
  for(let pass = 0; pass < 2 && GATE.fly < 10; pass++){
    for(let i = 0; i < GATE.q.length && GATE.fly < 10; i++){
      const x = GATE.q[i];
      if((pass === 0) === x.low) continue;            // urgent requests first, background ones after
      // Explore's background search stops the moment you leave Explore
      if(x.bg && S.mode !== 'empty'){ GATE.q.splice(i--, 1); const er = new Error('cancelled'); er.cancel = true; x.rej(er); continue; }
      if(x.low && GATE.lowFly >= 3) continue;          // background work never takes more than three lanes
      const cl = coolLeft(x.sub);
      if(cl > 0){ wake = Math.min(wake, cl + 10); continue; }
      if(GATE.tok < (x.low ? GATE.cap / 3 : 1)) break; // part of the budget always stays free for what's on screen
      GATE.q.splice(i--, 1); GATE.tok--; GATE.fly++; if(x.low) GATE.lowFly++; x.res();
    }
  }
  if(GATE.q.length) wake = Math.min(wake, Math.max(25, (2 - GATE.tok) / GATE.rate));
  if(GATE.q.length && wake < Infinity) GATE.t = setTimeout(pump, wake);
}
function ungate(low){ GATE.fly--; if(low) GATE.lowFly--; if(GATE.q.length) pump(); }
function coolDown(sub){ const b = GATE.back[sub] = Math.min(20000, GATE.back[sub] ? GATE.back[sub] * 1.7 : 2500); GATE.cool[sub] = performance.now() + b; }
const BK = {act:0};
async function viaBackup(sub, path){
  while(BK.act >= 4) await sleep(150);
  BK.act++;
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 14000);
  try{
    const r = await fetch(BASE[1].url(sub, path), {signal:ctl.signal});
    const t = await r.text();
    if(r.status === 404 || r.status === 400){ const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    if(!r.ok) throw new Error('Backup proxy answered ' + r.status);
    pstate(BASE[1].name, true);
    return J(t);
  }finally{ clearTimeout(tm); BK.act--; }
}
// short-lived cache in memory and in this browser, so revisits are instant
const MC = new Map(), inflight = new Map();
function ttlFor(sub, path){
  if(sub === 'catalog' || sub === 'economy') return 864e5;
  if(/\/outfits\/\d+\/details/.test(path)) return 3 * 864e5;
  if(sub === 'avatar' && /\/outfits\?/.test(path)) return 6e5;
  if(sub === 'avatar') return 3e5;
  if(sub === 'users' && /^\/v1\/users\/\d+$/.test(path)) return 18e5;
  if(sub === 'users' && /username-history/.test(path)) return 864e5;
  if(sub === 'users' && path.startsWith('/v1/users/search')) return 6e5;
  if(sub === 'groups' || sub === 'games' || sub === 'friends') return 18e5;
  return 0;
}
function cget(k){
  const m = MC.get(k); if(m && m.e > Date.now()) return m.v;
  try{ const s = localStorage.getItem('olc:' + k); if(s){ const o = JSON.parse(s); if(o.e > Date.now()){ MC.set(k, o); return o.v; } localStorage.removeItem('olc:' + k); } }catch{}
}
function cset(k, v, ttl){
  const o = {v, e:Date.now() + ttl}; MC.set(k, o);
  try{ localStorage.setItem('olc:' + k, JSON.stringify(o)); }
  catch{ try{ const ks = []; for(let i = 0; i < localStorage.length; i++){ const x = localStorage.key(i); if(x && x.startsWith('olc:')) ks.push(x); } ks.slice(0, Math.ceil(ks.length / 2)).forEach(x => localStorage.removeItem(x)); }catch{} }
}
let slowN = 0;
function netSlow(d){ slowN = Math.max(0, slowN + d); $('#net').classList.toggle('on', slowN > 0); }
async function rb(sub, path, {method = 'GET', body, low = false, once = false, bg = false} = {}){
  const key = sub + path, ttl = method === 'GET' ? ttlFor(sub, path) : 0;
  if(ttl){ const c = cget(key); if(c !== undefined) return c; }
  if(method === 'GET' && inflight.has(key)) return inflight.get(key);
  const run = (async () => {
    // only urgent requests show the "Roblox is slow" note, and only after a moment
    let shown = false;
    const st = low ? 0 : setTimeout(() => { shown = true; netSlow(1); }, 1800);
    try{ const v = await rbRaw(sub, path, method, body, low, once, bg); if(ttl) cset(key, v, ttl); return v; }
    finally{ clearTimeout(st); if(shown) netSlow(-1); }
  })();
  if(method === 'GET'){ inflight.set(key, run); run.catch(() => {}).finally(() => inflight.delete(key)); }
  return run;
}
async function rbRaw(sub, path, method, body, low, once, bg){
  // Several routes lead to Roblox: this site's own Worker, then RoProxy straight from your browser,
  // then the slow AllOrigins backup. A route that answers "too many requests" rests for a while
  // for that Roblox service only, and the next route is used at once instead of waiting.
  // Explore's background search never uses the site's Worker, so it can't slow anyone else down.
  let list = proxies().filter(px => method === 'GET' || px.post);
  // Explore's requests are spread between this site's Worker and RoProxy, so neither gets all of them
  if(bg && list[0].name === 'This site' && list.length > 2 && Math.random() < .5) list = [list[1], list[0], ...list.slice(2)];
  let lastErr;
  for(let a = 0; a < (low ? 7 : 6); a++){
    let px = null, wait = Infinity;
    for(const p of list){
      if(p.slow && low && BK.act >= 2) continue;
      const l = coolLeft(p.name + ':' + sub);
      if(l <= 0){ px = p; break; }
      wait = Math.min(wait, l);
    }
    if(!px){ if(once) break; await sleep(Math.min(wait === Infinity ? 600 : wait, 6000) + 20); continue; }
    const key = px.name + ':' + sub;
    if(px.slow){
      try{ return await viaBackup(sub, path); }
      catch(e){ if(e.status) throw e; lastErr = e; coolDown(key); continue; }
    }
    await gate(low, key, bg);
    let r;
    try{
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 9000);
      try{ r = await fetch(px.url(sub, path), {method, body, signal:ctl.signal}); } finally{ clearTimeout(tm); }
    }catch(e){ ungate(low); lastErr = e; coolDown(key); continue; }
    ungate(low);
    if(r.status === 429){ lastErr = new Error('Roblox is busy right now (too many requests).'); coolDown(key); continue; }
    if(r.status >= 500){ lastErr = new Error('HTTP ' + r.status); coolDown(key); continue; }
    const t = await r.text();
    if(!r.ok){ const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    GATE.back[key] = Math.max(0, (GATE.back[key] || 0) * .6 - 400);
    pstate(px.name, true);
    return J(t);
  }
  pstate(null, false);
  throw lastErr || new Error('No proxy responded');
}

/* ================= thumbnails ================= */
const TK = {
  outfit:{path:'users/outfits', param:'userOutfitIds'},
  asset:{path:'assets', param:'assetIds', extra:'&returnPolicy=PlaceHolder'},
  head:{path:'users/avatar-headshot', param:'userIds'},
  body:{path:'users/avatar', param:'userIds'},
  group:{path:'groups/icons', param:'groupIds'},
  game:{path:'games/icons', param:'universeIds'},
  bundle:{path:'bundles/thumbnails', param:'bundleIds'}
};
const thumbCache = {};
async function thumbs(kind, ids, size, onChunk){
  const k = TK[kind], out = {}, todo = [];
  for(const id of ids){ const key = kind + size + id; if(!(key in thumbCache)){ const c = cget('t:' + key); if(c !== undefined) thumbCache[key] = c; } if(key in thumbCache) out[id] = thumbCache[key]; else todo.push(String(id)); }
  // pictures already known are handed over straight away
  if(onChunk && Object.keys(out).length) onChunk({...out});
  const chunks = []; for(let i = 0; i < todo.length; i += 100) chunks.push(todo.slice(i, i + 100));
  await pool(chunks, 2, async ch => {
    let pending = ch;
    for(let a = 0; a < 6 && pending.length; a++){
      if(a) await sleep(1200 * a);
      const d = await rb('thumbnails', `/v1/${k.path}?${k.param}=${pending.join(',')}&size=${size}&format=Png&isCircular=false${k.extra || ''}`, {low: kind === 'asset' || kind === 'group' || kind === 'game' || kind === 'bundle'});
      const next = [], got = {};
      for(const x of d.data || []){
        const id = String(x.targetId);
        if(x.state === 'Completed' && x.imageUrl) got[id] = x.imageUrl;
        else if(x.state === 'Pending' && a < 5){ next.push(id); continue; }
        else got[id] = null;
      }
      for(const id in got){ out[id] = got[id]; thumbCache[kind + size + id] = got[id]; if(got[id]) cset('t:' + kind + size + id, got[id], 6 * 36e5); }
      onChunk && onChunk(got);
      pending = next;
    }
  });
  return out;
}
