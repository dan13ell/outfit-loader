/* ---------- likes: shared counts kept by a free counting service ---------- */
// On the website, likes are kept by the site's own Worker (/api/like): one like per visitor, shared by
// everyone, and "Most liked" comes from there. Opened as a file from disk, the free Abacus counter is used.
const LAPI = HOSTED_ && !!SELFP;
const CID = (() => {
  const ck = (document.cookie.match(/(?:^|;\s*)olcid=([\w-]{8,64})/) || [])[1];
  const c = store.get('cid', '') || ck || ((self.crypto && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  store.set('cid', c);
  if(ck !== c) try{ document.cookie = `olcid=${c}; max-age=63072000; path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; }catch{}
  return c;
})();
const LQ = {ids:new Set(), wait:new Map(), t:0};
// likes still being sent: id -> {conf: what the server has, run: request on its way, t: timer}
const LSEND = new Map();
// after a page of posts arrives (their counts come with it), ask which of them this visitor likes
async function syncMine(ids){
  ids = [...new Set(ids.map(String))].slice(0, 120);
  if(!LAPI || !ids.length) return;
  let d = null;
  try{ const r = await fetch(`/api/likes?client=${encodeURIComponent(CID)}&ids=${ids.map(encodeURIComponent).join(',')}`); if(r.ok) d = await r.json(); }catch{}
  if(!d) return;
  for(const id of ids){
    if(LSEND.has(id)) continue;
    if(d.n[id] != null) LIKE.c[id] = d.n[id];
    d.mine.includes(id) ? LIKE.mine.add(id) : LIKE.mine.delete(id);
    paintLike(id);
  }
  store.set('likes', [...LIKE.mine].slice(-3000));
}
async function flushLikes(){
  const ids = [...LQ.ids].slice(0, 100);
  ids.forEach(i => LQ.ids.delete(i));
  if(LQ.ids.size) LQ.t = setTimeout(flushLikes, 0);
  let d = null;
  try{ const r = await fetch(`/api/likes?client=${encodeURIComponent(CID)}&ids=${ids.map(encodeURIComponent).join(',')}`); if(r.ok) d = await r.json(); }catch{}
  for(const id of ids){
    if(d && !LSEND.has(id)){ LIKE.c[id] = d.n[id] || 0; d.mine.includes(id) ? LIKE.mine.add(id) : LIKE.mine.delete(id); }
    const res = LQ.wait.get(id); LQ.wait.delete(id); res && res(d ? LIKE.c[id] : null);
  }
}
const LIKE = {ns:'outfitloader-v1', c:{}, p:new Map(), mine:new Set(store.get('likes', []).map(String)), act:0, q:[]};
function lslot(){ return new Promise(r => { if(LIKE.act < 6){ LIKE.act++; r(); } else LIKE.q.push(r); }); }
function lfree(){ LIKE.act--; const n = LIKE.q.shift(); if(n){ LIKE.act++; n(); } }
async function abacus(op, key){
  await lslot();
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 7000);
  try{
    const r = await fetch(`https://abacus.jasoncameron.dev/${op}/${LIKE.ns}/${key}`, {signal:ctl.signal});
    if(r.status === 404) return 0;
    if(!r.ok) throw new Error('likes ' + r.status);
    return (await r.json()).value || 0;
  }finally{ clearTimeout(tm); lfree(); }
}
function likeGet(id){
  id = String(id);
  if(id in LIKE.c) return Promise.resolve(LIKE.c[id]);
  if(LIKE.p.has(id)) return LIKE.p.get(id);
  if(LAPI){
    const pr = new Promise(res => { LQ.wait.set(id, res); LQ.ids.add(id); clearTimeout(LQ.t); LQ.t = setTimeout(flushLikes, 40); });
    LIKE.p.set(id, pr); pr.finally(() => LIKE.p.delete(id));
    return pr;
  }
  // a like adds to "l", taking it back adds to "u"; the count is the difference
  const pr = Promise.all([abacus('get', 'l' + id), abacus('get', 'u' + id)])
    .then(([a, b]) => (LIKE.c[id] = Math.max(0, a - b, LIKE.mine.has(id) ? 1 : 0)))
    .catch(() => null).finally(() => LIKE.p.delete(id));
  LIKE.p.set(id, pr);
  return pr;
}
async function likeMany(ids){ const todo = [...new Set(ids.map(String))].filter(id => !(id in LIKE.c)); if(LAPI) await Promise.all(todo.map(likeGet)); else await pool(todo, 6, likeGet); }
function paintLike(id){
  const n = LIKE.c[id], on = LIKE.mine.has(id);
  $$(`[data-like="${CSS.escape(id)}"]`).forEach(b => {
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const s = b.querySelector('.lkn'); if(s){ const t = n > 0 ? fmtShort(n) : ''; if(s.textContent !== t){ s.textContent = t; s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); } }
    const hot = b.querySelector('.emo'); if(n >= 10 && !hot && b.classList.contains('lk')) b.insertAdjacentHTML('beforeend', emo('1f525')); else if(n < 10 && hot) hot.remove();
    if(b.classList.contains('lk2')){ const t = b.querySelector('span'); if(t) t.textContent = n > 0 ? `${fmtShort(n)} ${n === 1 ? 'like' : 'likes'}` : 'Like'; }
  });
}
const likeIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for(const en of es){ if(!en.isIntersecting) continue; likeIO.unobserve(en.target); const id = en.target.dataset.like; likeGet(id).then(() => paintLike(id)); }
}, {rootMargin:'300px 0px'}) : null;
function observeLikes(scope){
  scope.querySelectorAll('[data-like]').forEach(b => { const id = b.dataset.like; if(id in LIKE.c) paintLike(id); else if(likeIO) likeIO.observe(b); else likeGet(id).then(() => paintLike(id)); });
}
async function toggleLike(id, el){
  id = String(id);
  const on = !LIKE.mine.has(id);
  on ? LIKE.mine.add(id) : LIKE.mine.delete(id);
  store.set('likes', [...LIKE.mine].slice(-3000));
  if(on && el) burst(el);
  if(id in LIKE.c) LIKE.c[id] = Math.max(0, LIKE.c[id] + (on ? 1 : -1));
  paintLike(id);
  if(LAPI){
    // quick clicks are gathered: only the final state is sent, once the clicking stops
    let st = LSEND.get(id);
    if(!st){ st = {conf:!on, run:false, t:0}; LSEND.set(id, st); }
    clearTimeout(st.t); st.t = setTimeout(() => sendLike(id), 350);
    return;
  }
  const before = id in LIKE.c ? null : likeGet(id);
  try{
    await abacus('hit', (on ? 'l' : 'u') + id);
    if(before){ await before; paintLike(id); }
  }catch{ toast('Couldn’t count that like right now', 'info'); }
}
// outfits from a player's page bring a small card along, so "Most liked" can show them
function likeMeta(id){
  const o = findOutfit(id);
  return !id.startsWith('look-') && o ? {name:o.name, img:o.img, user:o.user || (S.user ? S.user.name : ''), dn:S.user ? (S.user.displayName || S.user.name) : '', uid:S.user ? String(S.user.id) : '', head:S.user && S.user.head || '', n:o.n, type:o.type} : null;
}
async function sendLike(id){
  const st = LSEND.get(id); if(!st) return;
  if(st.run) return;
  const on = LIKE.mine.has(id);
  if(on === st.conf){ LSEND.delete(id); return; }
  st.run = true;
  let d = null;
  try{
    const r = await fetch('/api/like', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, client:CID, on, meta:on ? likeMeta(id) : null})});
    if(r.ok) d = await r.json();
  }catch{}
  st.run = false;
  if(!d){ LSEND.delete(id); toast('Couldn’t count that like right now', 'info'); return; }
  st.conf = d.on;
  const now = LIKE.mine.has(id);
  // clicked again while this was on its way: show the count as it will be, then send that too
  LIKE.c[id] = Math.max(0, d.n + (now === d.on ? 0 : now ? 1 : -1));
  paintLike(id);
  if(now !== d.on){ clearTimeout(st.t); st.t = setTimeout(() => sendLike(id), 50); }
  else LSEND.delete(id);
}
async function likeList(list){
  if(S.liking || !list.some(o => !(o.id in LIKE.c))) return;
  S.liking = true; const tok = S.token;
  const pi = $('#fPill'); if(pi) pi.textContent = 'Counting likes…';
  try{ await likeMany(list.map(o => o.id)); }finally{ S.liking = false; }
  if(tok === S.token && S.sort === 'likes' && S.mode !== 'empty') renderFeed('up');
}
