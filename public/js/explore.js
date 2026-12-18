/* ---------- Explore: outfits worth R$ 500 or more from real players ---------- */
const MINV = 150;   // lowest value kept; the feed shows outfits from the chosen minimum up
const DGROUPS = [12034553, 34965376, 33786388, 982472910, 17388136, 2845568, 15102943];
const ACCT = new Set([8, 41, 42, 43, 44, 45, 46, 47, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
const FEED = {items:[], pool:[], order:[], shown:0, cap:36, min:store.get('fmin', 500), tab:store.get('ftab', 'foryou'), tok:0, busy:false, bg:0, d:{users:[], gi:0, cur:{}, seen:new Set()}};
(function initPool(){
  const bad = new Set(store.get('fbad', []).map(String)), seen = new Set();
  for(const x of [...store.get('fpool', []), ...SEEDS]){
    if(!x || seen.has(x.id) || bad.has(x.id) || !(x.v >= MINV)) continue;
    seen.add(x.id); FEED.pool.push(x);
  }
})();
function savePool(){ store.set('fpool', FEED.pool.filter(x => x.ts).slice(-150)); }
function shuffleArr(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function feedOrder(){
  const p = FEED.pool.filter(x => x.v >= FEED.min);
  if(FEED.tab === 'value') return p.sort((a, b) => b.v - a.v);
  if(FEED.tab === 'top') return p.sort((a, b) => ((LIKE.c[b.id] ?? -1) - (LIKE.c[a.id] ?? -1)) || (b.v - a.v));
  return shuffleArr(p);
}
const FNOTE = {foryou:'Random outfits from players on Roblox, default free avatars left out.', top:'The outfits people liked most on Outfit Loader.', value:'The most valuable outfits in Explore, by today’s prices.'};
function paintFtabs(){
  $$('#ftabs [data-ftab]').forEach(b => { b.classList.toggle('on', b.dataset.ftab === FEED.tab); b.setAttribute('aria-selected', b.dataset.ftab === FEED.tab); });
  const on = $('#ftabs .on'), ind = $('#sind');
  if(on && on.offsetWidth){ ind.style.width = on.offsetWidth + 'px'; ind.style.transform = `translateX(${on.offsetLeft}px)`; }
  $('#fnote').textContent = FNOTE[FEED.tab];
  $('#fMin').innerHTML = `${ic('tag')}R$ ${fmt(FEED.min)}+`;
}
function postHtml(o, i){
  const img = o.img ? `<img src="${esc(o.img)}" alt="" class="ld">` : '<div class="sk"></div>';
  const meta = [`<span class="vchip">R$ ${fmt(o.v)}</span>`, pl(o.n || 0, 'item'), o.type].filter(Boolean).join(' · ');
  return `<article class="msg post rv" data-id="${esc(o.id)}" tabindex="0" aria-label="${esc(o.name)} by @${esc(o.user)}" style="transition-delay:${(i % 6) * 40}ms">
    <div class="phd"><button class="pu" data-open="${esc(o.user)}" title="See all outfits of @${esc(o.user)}">${avHtml(o.dn || o.user, o.head, `data-puid="${esc(o.uid)}"`)}<span style="min-width:0"><b>${esc(o.dn || o.user)}${o.ver ? VER : ''}</b><small>@${esc(o.user)}</small></span></button><button class="ib sm rp" data-pmenu="${esc(o.id)}" aria-label="More">${ic('more')}</button></div>
    <div class="ph">${img}</div>
    <div class="pact"><button class="lk" data-like="${esc(o.id)}" aria-label="Like">${ic('heart')}<span class="lkn"></span></button><button class="ib sm rp" data-share="${esc(o.user)}" aria-label="Copy link" title="Copy link">${ic('share')}</button><span class="sp"></span><button class="react ${isFav(o.id) ? 'on' : ''}" data-fav="${esc(o.id)}" aria-label="Save outfit">${ic('bookmark')}</button></div>
    <div class="pcap"><b title="${esc(o.name)}">${esc(o.name)}</b><small>${meta}</small></div></article>`;
}
function addPosts(list){
  const grid = $('#pfeed'), base = FEED.items.length;
  FEED.items.push(...list);
  if(S.mode === 'empty') S.view = FEED.items;
  grid.insertAdjacentHTML('beforeend', list.map((o, i) => postHtml(o, base + i)).join(''));
  reveal(grid); observeLikes(grid);
  const need = list.filter(o => !o.img);
  if(need.length) thumbs('outfit', need.map(o => o.id), '420x420', got => {
    for(const id in got){
      const o = FEED.items.find(x => x.id === id); if(!o) continue;
      if(got[id]){ o.img = got[id]; paintThumb(o); } else dropPost(id, false);
    }
  }).catch(() => {});
  const heads = list.filter(o => !o.head);
  if(heads.length) thumbs('head', [...new Set(heads.map(o => o.uid))], '150x150').then(r => {
    for(const o of list){
      if(!r[o.uid]) continue;
      o.head = r[o.uid];
      grid.querySelectorAll(`[data-puid="${CSS.escape(o.uid)}"]`).forEach(av => { if(!av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(o.head)}" alt="" onerror="this.remove()">`); });
    }
  }).catch(() => {});
}
function dropPost(id, bad){
  FEED.items = FEED.items.filter(x => x.id !== id);
  if(S.mode === 'empty') S.view = FEED.items;
  if(bad){ FEED.pool = FEED.pool.filter(x => x.id !== id); const b = store.get('fbad', []); b.push(id); store.set('fbad', b.slice(-400)); savePool(); }
  const c = $('#pfeed').querySelector(`.msg[data-id="${CSS.escape(id)}"]`);
  if(c){ if(reduced) c.remove(); else { c.classList.add('out'); setTimeout(() => c.remove(), 300); } }
}
function showMorePosts(){
  const next = FEED.order.slice(FEED.shown, FEED.shown + 12);
  FEED.shown += next.length;
  if(next.length) addPosts(next);
  updateMore();
}
function updateMore(){
  const m = $('#fmore'), left = FEED.order.length - FEED.shown;
  if(!FEED.pool.length && !FEED.busy){ m.innerHTML = ''; discover(6); return; }
  if(left > 0){ m.innerHTML = FEED.shown >= FEED.cap ? '<button class="btng rp" id="feedMore">Show more outfits</button>' : '<span class="spin"></span>'; refeed(); return; }
  const lower = FEED.min > MINV ? `<button class="btng rp" data-fmin="${MINV}">Show outfits from R$ ${MINV}</button>` : '';
  if(FEED.tab === 'foryou'){
    m.innerHTML = `<div class="fdisc">${emo('1f440')}Looking for more outfits worth R$ ${fmt(FEED.min)}+…</div>${FEED.min > MINV ? `<div class="fend" style="margin-top:12px">Only a few players wear outfits this valuable.&nbsp;</div>${lower}` : ''}`;
    discover(4);
  }
  else m.innerHTML = `<div class="fend">${emo('1fae0')}That’s everything worth R$ ${fmt(FEED.min)}+ for now.</div>${lower}`;
}
function refeed(){ if(feedIO){ feedIO.unobserve($('#fmore')); feedIO.observe($('#fmore')); } }
const feedIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  if(es.some(e => e.isIntersecting) && S.mode === 'empty' && FEED.shown < FEED.cap && FEED.order.length > FEED.shown) showMorePosts();
}, {rootMargin:'600px 0px'}) : null;
function feedMore(){
  if(FEED.order.length > FEED.shown){ FEED.cap = FEED.shown + 36; showMorePosts(); }
  else discover(4);
}
function homeFeed(reset){
  if(S.mode !== 'empty') return;
  if(reset || !FEED.order.length || !FEED.items.length){
    FEED.tok++; FEED.order = feedOrder(); FEED.shown = 0; FEED.cap = 36; FEED.items = []; $('#pfeed').innerHTML = '';
    if(!FEED.pool.length) $('#pfeed').innerHTML = feedSkeletonCards(4);
  }
  S.view = FEED.items;
  paintFtabs();
  if(!FEED.shown) showMorePosts(); else updateMore();
  drawTrending();
}
function setMin(v){ FEED.min = v; store.set('fmin', v); vt(() => homeFeed(true)); toast(`Showing outfits worth R$ ${fmt(v)}+`, 'tag'); }
function setFtab(t){
  if(t === FEED.tab && FEED.items.length) return;
  FEED.tab = t; store.set('ftab', t);
  vt(() => homeFeed(true));
  if(t === 'top') rankTop();
}
async function rankTop(){
  const tok = FEED.tok;
  const missing = FEED.pool.filter(x => !(x.id in LIKE.c));
  if(!missing.length) return;
  $('#fnote').innerHTML = '<span class="ldl"><span class="spin"></span>Counting likes…</span>';
  await likeMany(missing.map(x => x.id));
  if(FEED.tab !== 'top' || S.mode !== 'empty' || tok !== FEED.tok) return;
  vt(() => homeFeed(true));
}
async function discoverOne(){
  const D = FEED.d;
  if(!D.users.length){
    const g = DGROUPS[D.gi++ % DGROUPS.length], c = D.cur[g] || '';
    const d = await rb('groups', `/v1/groups/${g}/users?limit=100&sortOrder=Desc${c ? '&cursor=' + encodeURIComponent(c) : ''}`, {low:true, bg:true});
    D.cur[g] = d.nextPageCursor || '';
    D.users.push(...shuffleArr((d.data || []).map(x => x.user).filter(u => u && u.userId && !D.seen.has(u.userId))));
  }
  const u = D.users.shift(); if(!u) return null;
  D.seen.add(u.userId);
  if(FEED.pool.some(x => x.uid === String(u.userId))) return null;
  const os = (await rb('avatar', `/v2/avatar/users/${u.userId}/outfits?itemsPerPage=50&isEditable=true`, {low:true, bg:true})).data || [];
  if(!os.length) return null;
  const o = os[Math.floor(Math.random() * os.length)], id = String(o.id);
  const d = await getDetail(id, true, true);
  const as = d.assets || [];
  // default avatars wear only a few things, so they're skipped before any prices are looked up
  if(as.filter(a => ACCT.has(a.assetType.id)).length < 3) return null;
  let v = 0, miss = 0;
  // prices already known from earlier runs are used first, so most free starter items cost no request
  await pool(as, 3, async a => { const k = ITEMS[a.id]; if(k){ v += k.p; return; } const c = await getCat(a.id, true, true); if(!c) miss++; v += priceOf(c, a.assetType.id).val; });
  if(miss > 1) return null;
  if(v < MINV) return null;
  return {id, name:o.name, uid:String(u.userId), user:u.username, dn:u.displayName || u.username, ver:!!u.hasVerifiedBadge, total:os.length, v, n:as.length, type:d.playerAvatarType, a:as.map(a => String(a.id)), ts:Date.now()};
}
async function discover(want, quiet){
  if(FEED.busy) return;
  FEED.busy = true;
  const tok = FEED.tok; let got = 0, tries = 0;
  try{
    while(got < want && tries < (quiet ? 10 : 30)){
      if(S.mode !== 'empty' || tok !== FEED.tok) break;
      if(document.hidden){ await sleep(1000); continue; }
      tries++;
      const x = await discoverOne().catch(() => null);
      if(!x || FEED.pool.some(y => y.id === x.id)) continue;
      FEED.pool.push(x); savePool();
      if(x.v < FEED.min) continue;
      got++;
      if(tok !== FEED.tok || FEED.tab !== 'foryou') continue;
      FEED.order.push(x);
      if(!quiet || FEED.shown >= FEED.order.length - 1){ FEED.shown = FEED.order.length; $$('#pfeed .skc').forEach(s => s.remove()); addPosts([x]); }
    }
  }finally{ FEED.busy = false; }
  if(tok !== FEED.tok || S.mode !== 'empty') return;
  drawTrending();
  if(!quiet && FEED.order.length <= FEED.shown){
    $$('#pfeed .skc').forEach(s => s.remove());
    $('#fmore').innerHTML = got ? '<button class="btng rp" id="feedMore">Find more outfits</button>' : `<div class="fend">${emo('1f62e')}Roblox is busy right now.&nbsp;<button class="lnk" id="feedMore">Try again</button></div>`;
  }
}
let trendKey = '';
function drawTrending(){
  const el = $('#trend'); if(!el) return;
  const cnt = {};
  for(const x of FEED.pool) for(const a of (x.a || [])) cnt[a] = (cnt[a] || 0) + 1;
  const meta = id => ITEMS[id] || (S.cat[id] && S.cat[id].name ? {n:S.cat[id].name, p:priceOf(S.cat[id], S.cat[id].assetType).val, l:priceOf(S.cat[id], 0).lim ? 1 : 0} : null);
  const top = Object.entries(cnt).map(([id, n]) => ({id, n, m:meta(id)})).filter(x => x.m && x.m.n && x.m.p > 0)
    .sort((a, b) => (b.m.p - a.m.p) || (b.n - a.n)).slice(0, 6);
  const key = top.map(x => x.id + ':' + x.n).join(',');
  if(key === trendKey) return;
  trendKey = key;
  $('#trendN').textContent = FEED.pool.length ? `from ${pl(FEED.pool.length, 'outfit')}` : '';
  if(!top.length){ el.innerHTML = '<p class="muted" style="margin:0">Shows up once outfits load.</p>'; return; }
  el.innerHTML = top.map((x, i) => `<a class="trow" href="https://www.roblox.com/catalog/${x.id}" target="_blank" rel="noopener" style="animation-delay:${i * 50}ms"><span class="ti" data-tid="${x.id}"></span><span class="tb"><b title="${esc(x.m.n)}">${esc(x.m.n)}</b><small>${x.n > 1 ? `in ${x.n} outfits` : 'in 1 outfit'}${x.m.l ? ' · Limited' : ''}</small></span><span class="tp">R$ ${fmtShort(x.m.p)}</span></a>`).join('');
  thumbs('asset', top.map(x => x.id), '150x150').then(r => { for(const x of top){ const e = el.querySelector(`[data-tid="${x.id}"]`); if(e && r[x.id] && !e.firstChild) e.innerHTML = `<img src="${esc(r[x.id])}" alt="">`; } }).catch(() => {});
}
const linkTo = user => HOSTED ? location.origin + userRoute(user) : location.href.split('#')[0] + '#' + userRoute(user);
function postMenu(btn){
  const o = FEED.items.find(x => x.id === btn.dataset.pmenu); if(!o) return;
  const r = btn.getBoundingClientRect();
  showPop([{head:true, label:'@' + o.user}, {icon:'grid', label:'See all their outfits', act:() => openUser(o.user)}, {icon:'link', label:'Copy link to this player', act:() => copy(linkTo(o.user), 'Link copied')},
    {icon:'ext', label:'Open profile on Roblox', act:() => open(`https://www.roblox.com/users/${o.uid}/profile`, '_blank', 'noopener')}, '-', {icon:'eye', label:'Hide this outfit', act:() => { dropPost(o.id, true); toast('Outfit hidden', 'eye'); }}], r.right, r.bottom + 6, true);
}
function feedSkeletonCards(n){ return Array.from({length:n}, (_, i) => `<div class="msg skc post" style="animation-delay:${i * 60}ms"><div class="phd"><div class="av" style="width:36px;height:36px;border-radius:50%;background:var(--chip)"></div><div style="flex:1"><div class="skl" style="width:50%"></div></div></div><div class="ph"><div class="sk"></div></div><div class="pcap"><b style="opacity:.2">&nbsp;</b></div></div>`).join(''); }
const PF = new Set();
function knownId(name){
  const n = String(name).toLowerCase();
  const r = recents.find(x => x.id && x.name.toLowerCase() === n); if(r) return String(r.id);
  const f = FEED.pool.find(x => x.user.toLowerCase() === n); return f ? f.uid : null;
}
document.addEventListener('pointerover', e => {
  const op = e.target.closest && e.target.closest('[data-open]');
  if(!op || e.pointerType === 'touch') return;
  const name = op.dataset.open;
  clearTimeout(PF.t);
  PF.t = setTimeout(() => {
    const id = knownId(name);
    if(!id || PF.has(id)) return;
    PF.add(id);
    rb('users', `/v1/users/${id}`).catch(() => {});
    rb('avatar', `/v2/avatar/users/${id}/outfits?itemsPerPage=50&isEditable=true`).then(d => {
      const ids = (d.data || []).slice(0, 30).map(o => String(o.id));
      if(ids.length) thumbs('outfit', ids, '420x420').catch(() => {});
    }).catch(() => {});
  }, 140);
});
// these clicks are handled before the general click handler
document.addEventListener('click', e => {
  const t = e.target;
  if(t.closest('#pop')) return;
  const lk = t.closest('[data-like]');
  if(lk){ e.stopPropagation(); e.preventDefault(); const m = lk.closest('.msg'); toggleLike(lk.dataset.like, m ? m.querySelector('.ph') : null); return; }
  const sh = t.closest('[data-share]');
  if(sh){ e.stopPropagation(); copy(linkTo(sh.dataset.share), 'Link to @' + sh.dataset.share + ' copied'); return; }
  const pm = t.closest('[data-pmenu]');
  if(pm){ e.stopPropagation(); postMenu(pm); return; }
  const ft = t.closest('[data-ftab]');
  if(ft){ e.stopPropagation(); setFtab(ft.dataset.ftab); return; }
  const nv = t.closest('[data-nav]');
  if(nv){ e.stopPropagation(); const k = nv.dataset.nav; if(k === 'home'){ if(S.panel) closePanel(); if(S.mode === 'empty') scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'}); else goHome(); } else if(k === 'favs') openFavs(); else if(k === 'search'){ scrollTo({top:0}); sq.focus(); } else openSettings(); return; }
  if(t.closest('#feedMore')){ e.stopPropagation(); feedMore(); return; }
  const fm = t.closest('[data-fmin]');
  if(fm){ e.stopPropagation(); setMin(+fm.dataset.fmin); return; }
  if(t.closest('#fMin')){
    e.stopPropagation();
    const r = t.closest('#fMin').getBoundingClientRect();
    showPop([{head:true, label:'Show outfits worth at least'}, ...[150, 500, 1000, 5000].map(v => ({icon:'none', label:`R$ ${fmt(v)}`, check:FEED.min === v, act:() => setMin(v)}))], r.right, r.bottom + 8, true);
    return;
  }
}, true);
addEventListener('resize', () => { if(S.mode === 'empty') paintFtabs(); });
