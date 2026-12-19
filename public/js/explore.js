/* ---------- Explore: random players and what they're wearing, loaded like posts ---------- */
// Players come from the newest members of big public groups. For each one the page asks what they
// are wearing right now (one request), skips default free avatars, and shows the rest as posts,
// 20 at a time. Scrolling to the end loads the next 20.
const DGROUPS = [2845568, 15102943, 255729870, 5120700, 4279202, 12034553, 34965376, 35797465, 32688328, 34301489];
const ACCT = new Set([8, 41, 42, 43, 44, 45, 46, 47, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
const ACCESSORY = new Set([8, 42, 43, 44, 45, 46, 47]);
const BATCH = 20;
function shuffleArr(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const FEED = {items:[], pool:[], tab:store.get('ftab', 'foryou') === 'top' ? 'top' : 'foryou', tok:0, busy:false,
  src:{groups:shuffleArr(DGROUPS.slice()), gi:0, cur:{}, users:[], seen:new Set()}};
const FNOTE = {foryou:'Random players on Roblox and what they’re wearing right now. Default free avatars are left out.', top:'The looks people liked most, from everything you’ve loaded so far.'};
function paintFtabs(){
  $$('#ftabs [data-ftab]').forEach(b => { b.classList.toggle('on', b.dataset.ftab === FEED.tab); b.setAttribute('aria-selected', b.dataset.ftab === FEED.tab); });
  const on = $('#ftabs .on'), ind = $('#sind');
  if(on && on.offsetWidth){ ind.style.width = on.offsetWidth + 'px'; ind.style.transform = `translateX(${on.offsetLeft}px)`; }
  $('#fnote').textContent = FNOTE[FEED.tab];
}
function postHtml(o, i){
  const img = o.img ? `<img src="${esc(o.img)}" alt="" class="ld">` : '<div class="sk"></div>';
  const meta = [pl(o.n || 0, 'item'), o.type].filter(Boolean).join(' · ');
  return `<article class="msg post rv" data-id="${esc(o.id)}" tabindex="0" aria-label="${esc(o.name)}" style="transition-delay:${(i % 4) * 40}ms">
    <div class="phd"><button class="pu" data-open="${esc(o.user)}" title="See all outfits of @${esc(o.user)}">${avHtml(o.dn || o.user, o.head, `data-puid="${esc(o.uid)}"`)}<span style="min-width:0"><b>${esc(o.dn || o.user)}${o.ver ? VER : ''}</b><small>@${esc(o.user)}</small></span></button><button class="ib sm rp" data-pmenu="${esc(o.id)}" aria-label="More">${ic('more')}</button></div>
    <div class="ph">${img}</div>
    <div class="pact"><button class="lk" data-like="${esc(o.id)}" aria-label="Like">${ic('heart')}<span class="lkn"></span></button><button class="ib sm rp" data-share="${esc(o.user)}" aria-label="Copy link" title="Copy link">${ic('share')}</button><span class="sp"></span><button class="react ${isFav(o.id) ? 'on' : ''}" data-fav="${esc(o.id)}" aria-label="Save outfit">${ic('bookmark')}</button></div>
    <div class="pcap"><b title="${esc(o.top)}">${esc(o.top)}</b><small>${meta}</small></div></article>`;
}
function makePost(u, d){
  const as = d.assets || [];
  const top = as.find(a => ACCESSORY.has(a.assetType.id)) || as.find(a => ACCT.has(a.assetType.id)) || as[0];
  const dn = u.displayName || u.username;
  return {id:'look-' + u.userId, uid:String(u.userId), user:u.username, dn, ver:!!u.hasVerifiedBadge,
    name:`${dn}’s look`, top:top ? top.name : 'Current look', n:as.length, type:d.playerAvatarType || ''};
}
// pictures for new posts are asked for together, a few posts at a time
const TQ = {list:[], t:0};
function queuePics(o){ TQ.list.push(o); clearTimeout(TQ.t); if(TQ.list.length >= 6) flushPics(); else TQ.t = setTimeout(flushPics, 180); }
function flushPics(){
  const l = TQ.list.splice(0); if(!l.length) return;
  const uids = [...new Set(l.map(o => o.uid))];
  thumbs('body', uids, '420x420', got => {
    for(const o of l){ if(!(o.uid in got)) continue; if(got[o.uid]){ o.img = got[o.uid]; paintThumb(o); } else dropPost(o.id); }
  }).catch(() => {});
  thumbs('head', uids, '150x150').then(r => {
    for(const o of l){
      if(!r[o.uid]) continue;
      o.head = r[o.uid];
      $('#pfeed').querySelectorAll(`[data-puid="${CSS.escape(o.uid)}"]`).forEach(av => { if(!av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(o.head)}" alt="" onerror="this.remove()">`); });
    }
  }).catch(() => {});
}
function addPosts(list){
  const grid = $('#pfeed'), base = FEED.items.length;
  FEED.items.push(...list);
  if(S.mode === 'empty') S.view = FEED.items;
  const sk = grid.querySelector('.skc');
  const html = list.map((o, i) => postHtml(o, base + i)).join('');
  // new posts take the place of the grey placeholders at the end
  if(sk){ sk.insertAdjacentHTML('beforebegin', html); sk.remove(); } else grid.insertAdjacentHTML('beforeend', html);
  reveal(grid); observeLikes(grid);
  for(const o of list){ if(!o.img) queuePics(o); }
}
function dropPost(id){
  FEED.items = FEED.items.filter(x => x.id !== id);
  FEED.pool = FEED.pool.filter(x => x.id !== id);
  if(S.mode === 'empty') S.view = FEED.items;
  const c = $('#pfeed').querySelector(`.msg[data-id="${CSS.escape(id)}"]`);
  if(c){ if(reduced) c.remove(); else { c.classList.add('out'); setTimeout(() => c.remove(), 300); } }
}
async function moreUsers(n){
  const D = FEED.src;
  let guard = 0;
  while(D.users.length < n && guard++ < D.groups.length * 2){
    // two groups at once, so the first posts come from different places
    const pick = [];
    for(let k = 0; k < 2 && pick.length < 2; k++){
      for(let j = 0; j < D.groups.length; j++){
        const g = D.groups[D.gi++ % D.groups.length];
        if(D.cur[g] !== null && !pick.includes(g)){ pick.push(g); break; }
      }
    }
    if(!pick.length) break;
    const got = await Promise.all(pick.map(g => rb('groups', `/v1/groups/${g}/users?limit=100&sortOrder=Desc${D.cur[g] ? '&cursor=' + encodeURIComponent(D.cur[g]) : ''}`, {bg:true})
      .then(d => { D.cur[g] = d.nextPageCursor || null; return (d.data || []).map(x => x.user); }).catch(e => { if(e.cancel) throw e; return []; })));
    D.users.push(...got.flat().filter(u => u && u.userId && !D.seen.has(u.userId)));
    shuffleArr(D.users);
  }
}
async function loadBatch(){
  if(FEED.busy || S.mode !== 'empty' || FEED.tab !== 'foryou') return;
  FEED.busy = true;
  const tok = FEED.tok, grid = $('#pfeed');
  grid.insertAdjacentHTML('beforeend', feedSkeletonCards(FEED.items.length ? 2 : 4));
  $('#fmore').innerHTML = '';
  let found = 0;
  try{
    await moreUsers(BATCH * 3);
    const queue = FEED.src.users.splice(0, BATCH * 3);
    await pool(queue, 6, async u => {
      if(found >= BATCH || tok !== FEED.tok || S.mode !== 'empty') return;
      FEED.src.seen.add(u.userId);
      let d;
      try{ d = await rb('avatar', `/v2/avatar/users/${u.userId}/avatar`, {bg:true}); }catch{ return; }
      if(found >= BATCH || tok !== FEED.tok || S.mode !== 'empty') return;
      // default avatars wear next to nothing, so they're left out
      if((d.assets || []).filter(a => ACCT.has(a.assetType.id)).length < 3) return;
      found++;
      const o = makePost(u, d);
      S.det[o.id] = d;
      FEED.pool.push(o);
      addPosts([o]);
    });
  }catch(e){ if(!e.cancel) console.warn(e); }
  finally{ FEED.busy = false; }
  if(tok !== FEED.tok || S.mode !== 'empty') return;
  $$('#pfeed .skc').forEach(x => x.remove());
  drawTrending();
  updateMore(found);
}
function updateMore(found){
  const m = $('#fmore');
  if(FEED.tab === 'top'){ m.innerHTML = ''; return; }
  if(found === 0 && !FEED.items.length){
    m.innerHTML = `<div class="fend">${emo('1f62e')}Roblox is busy right now.&nbsp;<button class="lnk" id="feedMore">Try again</button></div>`;
    return;
  }
  m.innerHTML = '<button class="btng rp" id="feedMore">Load more</button>';
  refeed();
}
function refeed(){ if(feedIO){ feedIO.unobserve($('#fmore')); feedIO.observe($('#fmore')); } }
const feedIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  if(es.some(e => e.isIntersecting) && S.mode === 'empty' && FEED.tab === 'foryou' && !FEED.busy && FEED.items.length) loadBatch();
}, {rootMargin:'900px 0px'}) : null;
function feedMore(){ if(FEED.tab === 'foryou') loadBatch(); }
function homeFeed(reset){
  if(S.mode !== 'empty') return;
  if(reset){ FEED.tok++; FEED.busy = false; FEED.items = []; $('#pfeed').innerHTML = ''; }
  S.view = FEED.items;
  paintFtabs();
  if(FEED.tab === 'top'){ if(reset || !FEED.items.length) rankTop(); return; }
  if(!FEED.items.length){ if(reset) FEED.pool = []; loadBatch(); } else updateMore();
  drawTrending();
}
function setFtab(t){
  if(t === FEED.tab) return;
  FEED.tab = t; store.set('ftab', t);
  if(t === 'foryou'){
    // back to the feed: show everything loaded so far, newest batch at the end
    FEED.tok++; FEED.items = []; $('#pfeed').innerHTML = '';
    vt(() => { paintFtabs(); if(FEED.pool.length){ addPosts(FEED.pool.slice()); updateMore(); } else loadBatch(); });
  } else vt(() => homeFeed(true));
}
async function rankTop(){
  const tok = FEED.tok, grid = $('#pfeed');
  if(!FEED.pool.length){ grid.innerHTML = `<div class="card ecard" style="grid-column:1/-1"><div class="efig">${mascot('eyes')}</div><h3>Nothing here yet</h3><p>Scroll through For you first, then come back to see the most liked looks.</p></div>`; return; }
  $('#fnote').innerHTML = '<span class="ldl"><span class="spin"></span>Counting likes…</span>';
  await likeMany(FEED.pool.map(x => x.id));
  if(FEED.tab !== 'top' || S.mode !== 'empty' || tok !== FEED.tok) return;
  paintFtabs();
  const list = FEED.pool.slice().sort((a, b) => (LIKE.c[b.id] || 0) - (LIKE.c[a.id] || 0));
  if(!(LIKE.c[list[0].id] > 0)){ grid.innerHTML = `<div class="card ecard" style="grid-column:1/-1"><div class="efig">${mascot('love')}</div><h3>No likes yet</h3><p>Double-tap a look you like, or tap its heart.</p></div>`; return; }
  FEED.items = []; grid.innerHTML = '';
  addPosts(list);
}
// what players in the feed wear most, worked out from the posts on the page
let trendKey = '';
function drawTrending(){
  const el = $('#trend'); if(!el) return;
  const cnt = new Map();
  for(const o of FEED.pool){
    const d = S.det[o.id]; if(!d) continue;
    for(const a of d.assets || []){
      if(!ACCT.has(a.assetType.id)) continue;
      const x = cnt.get(a.id) || {id:String(a.id), name:a.name, n:0}; x.n++; cnt.set(a.id, x);
    }
  }
  const top = [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  const key = top.map(x => x.id + ':' + x.n).join(',');
  if(key === trendKey) return;
  trendKey = key;
  $('#trendN').textContent = FEED.pool.length ? `from ${pl(FEED.pool.length, 'player')}` : '';
  if(!top.length){ el.innerHTML = '<p class="muted" style="margin:0">Shows up once posts load.</p>'; return; }
  el.innerHTML = top.map((x, i) => `<a class="trow" href="https://www.roblox.com/catalog/${x.id}" target="_blank" rel="noopener" style="animation-delay:${i * 50}ms"><span class="ti" data-tid="${x.id}"></span><span class="tb"><b title="${esc(x.name)}">${esc(x.name)}</b><small>worn by ${pl(x.n, 'player')}</small></span></a>`).join('');
  thumbs('asset', top.map(x => x.id), '150x150').then(r => { for(const x of top){ const e = el.querySelector(`[data-tid="${x.id}"]`); if(e && r[x.id] && !e.firstChild) e.innerHTML = `<img src="${esc(r[x.id])}" alt="">`; } }).catch(() => {});
}
const linkTo = user => HOSTED ? location.origin + userRoute(user) : location.href.split('#')[0] + '#' + userRoute(user);
function postMenu(btn){
  const o = FEED.items.find(x => x.id === btn.dataset.pmenu); if(!o) return;
  const r = btn.getBoundingClientRect();
  showPop([{head:true, label:'@' + o.user}, {icon:'grid', label:'See all their outfits', act:() => openUser(o.user)}, {icon:'link', label:'Copy link to this player', act:() => copy(linkTo(o.user), 'Link copied')},
    {icon:'ext', label:'Open profile on Roblox', act:() => open(`https://www.roblox.com/users/${o.uid}/profile`, '_blank', 'noopener')}, '-', {icon:'eye', label:'Hide this post', act:() => { dropPost(o.id); toast('Post hidden', 'eye'); }}], r.right, r.bottom + 6, true);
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
}, true);
addEventListener('resize', () => { if(S.mode === 'empty') paintFtabs(); });
// the tab marker follows its tab whenever the bar changes size (fonts loading, phone rotating)
if('ResizeObserver' in window) new ResizeObserver(() => { if(S.mode === 'empty') paintFtabs(); }).observe($('#ftabs'));
if(document.fonts) document.fonts.ready.then(() => { if(S.mode === 'empty') paintFtabs(); });
