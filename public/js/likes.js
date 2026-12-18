/* ---------- likes: shared counts kept by a free counting service ---------- */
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
  // a like adds to "l", taking it back adds to "u"; the count is the difference
  const pr = Promise.all([abacus('get', 'l' + id), abacus('get', 'u' + id)])
    .then(([a, b]) => (LIKE.c[id] = Math.max(0, a - b, LIKE.mine.has(id) ? 1 : 0)))
    .catch(() => null).finally(() => LIKE.p.delete(id));
  LIKE.p.set(id, pr);
  return pr;
}
async function likeMany(ids){ await pool([...new Set(ids.map(String))].filter(id => !(id in LIKE.c)), 6, likeGet); }
function paintLike(id){
  const n = LIKE.c[id], on = LIKE.mine.has(id);
  $$(`[data-like="${CSS.escape(id)}"]`).forEach(b => {
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const s = b.querySelector('.lkn'); if(s) s.textContent = n > 0 ? fmtShort(n) : '';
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
  const before = id in LIKE.c ? null : likeGet(id);
  try{
    await abacus('hit', (on ? 'l' : 'u') + id);
    if(before){ await before; paintLike(id); }
  }catch{ toast('Couldn’t count that like right now', 'info'); }
}
async function likeList(list){
  if(S.liking || !list.some(o => !(o.id in LIKE.c))) return;
  S.liking = true; const tok = S.token;
  const pi = $('#fPill'); if(pi) pi.textContent = 'Counting likes…';
  try{ await likeMany(list.map(o => o.id)); }finally{ S.liking = false; }
  if(tok === S.token && S.sort === 'likes' && S.mode !== 'empty') renderFeed('up');
}
