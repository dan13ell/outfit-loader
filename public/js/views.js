/* ================= views ================= */
function showView(v){
  $('#extra').classList.toggle('hide', v !== 'user' || S.mode !== 'user');
  $('#welcome').classList.toggle('hide', v !== 'home');
  $('#catalog').classList.toggle('hide', v !== 'catalog');
  $('#results').classList.toggle('hide', v !== 'search');
  document.body.classList.toggle('oncat', v === 'catalog');
  if(typeof drawPeople === 'function') drawPeople();
  document.body.classList.toggle('onhome', v === 'home');
  const page = v === 'home' || v === 'catalog' || v === 'search';
  $('#prof').classList.toggle('hide', page);
  $('#feed').classList.toggle('hide', page);
  if(page) $('#bar').classList.add('hide');
}
function chrome(tabs, bar){
  $('#bar').classList.toggle('hide', !bar);
  $('#tabs').classList.toggle('hide', !tabs);
  if(tabs) requestAnimationFrame(moveInd);
}
function moveInd(){
  const on = $('.tab.on'), ind = $('#tind');
  if(!on || $('#tabs').classList.contains('hide') || $('#bar').classList.contains('hide')) return;
  ind.style.width = on.offsetWidth + 'px';
  ind.style.transform = `translateX(${on.offsetLeft}px)`;
}
function updateTabs(){
  $('#nSaved').textContent = S.lists.saved ? fmt(S.lists.saved.length) : '';
  $('#nBundles').textContent = S.lists.bundles ? fmt(S.lists.bundles.length) : '';
  $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  moveInd();
}
function spinWall(){ S.wa += 135; $('#wall').style.setProperty('--wa', S.wa + 'deg'); }
// On a website the address is a real path (/explore, /saved, /settings, /u/name).
// Opened as a file from disk, the same paths live after # instead (file.html#/settings).
const HOSTED = HOSTED_;
let routeLock = false;
function curRoute(){
  let r;
  if(HOSTED) r = decodeURIComponent(location.pathname);
  else{ const hs = decodeURIComponent(location.hash.slice(1)); r = hs.startsWith('/') ? hs : hs ? '/u/' + hs : '/'; }
  r = r.replace(/\/+$/, '') || '/';
  return r === '/' ? '/explore' : r;
}
function routeUrl(r){ return HOSTED ? r : (r === '/explore' ? location.pathname + location.search : location.pathname + location.search + '#' + r); }
function go(r, replace){
  if(routeLock) replace = true;
  if(curRoute() !== r || replace){ try{ history[replace ? 'replaceState' : 'pushState']({r}, '', routeUrl(r)); }catch{} }
  paintNav();
}
const userRoute = n => '/u/' + encodeURIComponent(n);
// items and bundles open on this site's Catalog page; key is an asset id or 'b' + bundle id
const catLink = key => routeUrl('/catalog/' + key);
function setHash(n){ go(n ? userRoute(n) : '/explore', true); }
function paintNav(){
  const k = S.panel === 'settings' ? 'settings' : S.mode === 'favs' ? 'favs' : S.mode === 'empty' ? 'home' : S.mode === 'catalog' ? 'catalog' : '';
  $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === k));
  const un = S.mode === 'user' && S.user ? S.user.name.toLowerCase() : '';
  $$('#lRecent .lr').forEach(b => b.classList.toggle('on', !!un && b.dataset.open.toLowerCase() === un));
}
function handleRoute(){
  const r = curRoute();
  routeLock = true;
  try{
    let m;
    if(r === '/settings'){ if(S.panel !== 'settings') openSettings(); }
    else if((m = r.match(/^\/catalog(?:\/(b?\d+))?$/))){ if(S.panel) closePanel(); m[1] ? openCatItem(m[1]) : openCatalog(); }
    else if((m = r.match(/^\/search\/(.+)$/))){ const q = decodeURIComponent(m[1]); if(!(S.mode === 'search' && RES.q === q)) openResults(q); }
    else if(r === '/saved'){ if(S.panel) closePanel(); if(S.mode !== 'favs') openFavs(); }
    else if((m = r.match(/^\/(?:u\/|@)(.+)$/))){
      if(S.panel) closePanel();
      const n = m[1];
      if(!(S.mode === 'user' && S.user && S.user.name.toLowerCase() === n.toLowerCase())) openUser(n);
    }
    else{ if(S.panel) closePanel(); if(S.mode !== 'empty') goHome(); }
  }finally{ routeLock = false; }
  paintNav();
}
addEventListener('popstate', handleRoute);
const typing = t => `<span class="typing"><i></i><i></i><i></i></span>${esc(t)}`;
const fmtShort = n => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : fmt(n);
function replay(el){ el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
function goHome(){
  S.token++; S.mode = 'empty'; S.user = null;
  closePanel(); closeDrop(); sq.value = ''; $('#sclear').classList.remove('on');
  vt(() => { showView('home'); renderPeers(); }); go('/explore');
  homeFeed(false); reveal($('#welcome'));
  document.title = 'Outfit Loader – every saved Roblox outfit';
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
}

/* ================= profile card ================= */
function profLoading(name, rec){
  const p = $('#prof'), n = rec ? (rec.dn || rec.name) : name;
  p.innerHTML = `<div class="pav">${avHtml(n, rec && rec.head)}</div><div><div class="pname">${esc(n)}${rec && rec.ver ? VER : ''}</div><div class="psub act">${'<span class="ldl"><span class="spin"></span>Loading profile…</span>'}</div></div>`;
  replay(p);
}
function drawProfile(anim){
  const u = S.user, p = $('#prof');
  if(!u) return;
  const sv = S.lists.saved, bu = S.lists.bundles, yr = new Date(u.created).getFullYear();
  const stat = (id, n, l, tab, raw) => tab ? `<button class="stat rp" data-tab="${tab}"><b id="${id}" ${raw != null ? `data-to="${raw}"` : ''}>${raw != null ? 0 : n}</b><span>${l}</span></button>` : `<div class="stat"><b ${raw != null ? `data-to="${raw}" data-f="s"` : ''}>${raw != null ? 0 : n}</b><span>${l}</span></div>`;
  p.innerHTML = `<div class="pbg" aria-hidden="true">${u.body ? `<img src="${esc(u.body)}" alt="">` : ''}</div><div class="pav" ${u.body || u.head ? 'data-viewer-user' : ''} title="View avatar">${avHtml(u.displayName, u.head)}</div>
    <div><div class="pname">${esc(u.displayName)}${u.hasVerifiedBadge ? VER : ''}</div>
      <div class="psub ${sv ? '' : 'act'}" id="pSub">${sv ? `@${esc(u.name)} · joined ${yr}` : '<span class="ldl"><span class="spin"></span>Loading outfits…</span>'}</div>
      ${u.description ? `<div class="pbio">${esc(u.description)}</div>` : ''}
      <div class="stats">${stat('sSaved', '…', 'saved outfits', 'saved', sv ? sv.length : null)}${stat('sBund', '…', 'from bundles', 'bundles', bu ? bu.length : null)}${u.friends != null ? stat('', '', 'friends', '', u.friends) : ''}${u.followers != null ? stat('', '', 'followers', '', u.followers) : ''}${S.worth ? `<div class="stat sworth"><b>R$ ${fmt(S.worth)}</b><span>priciest outfit</span></div>` : ''}</div></div>
    <div class="pside">${u.body ? `<div class="pbody" data-viewer-user title="View current avatar"><img src="${esc(u.body)}" alt="Current avatar"><span>Wearing now</span></div>` : ''}
      <div class="pbtns">${followBtn(u)}<button class="btng rp" data-act="uinfo">${ic('info')}Info</button><a class="btng rp" href="https://www.roblox.com/users/${encodeURIComponent(u.id)}/profile" target="_blank" rel="noopener">${ic('ext')}Roblox</a></div></div>`;
  $$('#prof [data-to]').forEach(b => countUp(b, +b.dataset.to, b.dataset.f === 's' ? fmtShort : fmt, 1300));
  if(anim) replay(p);
}
function updateProfStats(){
  if(S.mode !== 'user' || !S.user) return;
  const sv = S.lists.saved, bu = S.lists.bundles, a = $('#sSaved'), b = $('#sBund'), s = $('#pSub');
  if(a && sv && +a.dataset.v !== sv.length) countUp(a, sv.length);
  if(b && bu && +b.dataset.v !== bu.length) countUp(b, bu.length);
  if(s && sv){ s.classList.remove('act'); s.textContent = `@${S.user.name} · joined ${new Date(S.user.created).getFullYear()}`; }
}
function drawFavProf(anim){
  const p = $('#prof');
  p.innerHTML = `<div class="pav saved"><div class="av">${ic('bookmark')}</div></div>
    <div><div class="pname">Saved</div><div class="psub" id="pSub">${savedSub()}</div>
      <div class="pbio">Outfits you bookmarked and players you follow, kept in this browser.</div></div>
    <div class="pside"><div class="pbtns">${favs.length ? `<button class="btng rp" data-act="clearfavs">${ic('trash')}Clear all</button>` : ''}</div></div>`;
  if(anim) replay(p);
}

/* ================= opening an account ================= */
async function openUser(input){
  input = String(input || '').trim();
  if(!input) return;
  const tok = ++S.token;
  closePanel(); closeDrop(); sq.blur(); sq.value = ''; $('#sclear').classList.remove('on');
  go(userRoute(input.replace(/^@/, '')));
  S.mode = 'user'; S.user = null; S.worth = 0; S.lists = {}; S.tab = 'saved'; S.q = ''; $('#fq').value = ''; $('#fqClear').classList.add('hide');
  const known = recents.find(r => r.name.toLowerCase() === input.replace(/^@/, '').toLowerCase());
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
  // the account lookup starts right away, while the page is still switching over
  const idP = resolveUser(input);
  idP.catch(() => {});
  const early = idP.then(id => {
    if(tok !== S.token) return;
    // everything this page will need is asked for at once; later calls reuse these answers
    rb('avatar', `/v2/avatar/users/${id}/outfits?itemsPerPage=50&isEditable=true`).then(d => {
      const ids = (d.data || []).map(o => String(o.id));
      if(ids.length && tok === S.token) thumbs('outfit', ids, '420x420').catch(() => {});
    }).catch(() => {});
    rb('avatar', `/v2/avatar/users/${id}/outfits?itemsPerPage=50&isEditable=false`).catch(() => {});
    rb('users', `/v1/users/${id}`).catch(() => {});
    rb('avatar', `/v2/avatar/users/${id}/avatar`).catch(() => {});
    thumbs('head', [id], '150x150').catch(() => {});
    thumbs('body', [id], '420x420').catch(() => {});
  }).catch(() => {});
  await vt(() => { showView('user'); $('#extra').classList.add('hide'); chrome(false, false); profLoading(input.replace(/^@/, ''), known); feedSkeleton(); });
  if(tok !== S.token) return;
  try{
    const id = await idP;
    if(tok !== S.token) return;
    const [u, fr, fo] = await Promise.all([
      rb('users', `/v1/users/${id}`),
      rb('friends', `/v1/users/${id}/friends/count`, {low:true}).catch(() => null),
      rb('friends', `/v1/users/${id}/followers/count`, {low:true}).catch(() => null)
    ]);
    if(tok !== S.token) return;
    const rec = recents.find(r => r.name.toLowerCase() === u.name.toLowerCase());
    S.user = {...u, id:String(u.id), friends:fr && fr.count, followers:fo && fo.count, head:rec && rec.head};
    upsertRecent({id:S.user.id, name:u.name, dn:u.displayName, ver:!!u.hasVerifiedBadge, ts:Date.now()});
    await vt(() => { drawProfile(false); chrome(true, true); updateTabs(); });
    loadFollowers(S.user.id);
    // a followed player's name and picture stay fresh in the list
    { const f = follows.find(x => String(x.id) === String(S.user.id)); if(f){ f.name = S.user.name; f.dn = S.user.displayName; if(S.user.head){ f.head = S.user.head; f.ht = Date.now(); } store.set('follows', follows); drawFollowRail(); } }
    setHash(u.name);
    document.title = `${u.displayName} – outfits · Outfit Loader`;
    loadExtras(tok);
    thumbs('head', [id], '150x150').then(r => {
      if(tok !== S.token || !r[S.user.id]) return;
      S.user.head = r[S.user.id];
      upsertRecent({name:u.name, head:S.user.head});
      const av = $('#prof .pav .av');
      if(av && !av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(S.user.head)}" alt="" onerror="this.remove()">`);
      $('#prof .pav').setAttribute('data-viewer-user', '');
    }).catch(() => {});
    thumbs('body', [id], '420x420').then(r => {
      if(tok !== S.token || !S.user || !r[S.user.id]) return;
      S.user.body = r[S.user.id];
      if(S.curOutfit) S.curOutfit.img = S.user.body;
      const ci = $('#cImg'); if(ci && !ci.querySelector('img')) ci.innerHTML = `<img src="${esc(S.user.body)}" alt="Current avatar">`;
      const bg = $('#prof .pbg'); if(bg && !bg.querySelector('img')) bg.innerHTML = `<img src="${esc(S.user.body)}" alt="">`;
      if(!$('#prof .pbody')) $('#prof .pside').insertAdjacentHTML('afterbegin', `<div class="pbody" data-viewer-user title="View current avatar" style="animation:upIn .5s var(--ease)"><img src="${esc(S.user.body)}" alt="Current avatar"><span>Wearing now</span></div>`);
      if(S.panel === 'user') drawUser();
    }).catch(() => {});
    const pSaved = loadList('saved', tok);
    loadList('bundles', tok).catch(() => {});
    await pSaved;
    if(tok === S.token) scheduleStats();
    // every outfit gets its price tag in the background, and the profile shows what the whole wardrobe is worth
    S.worth = 0;
    if(tok === S.token && S.lists.saved && S.lists.saved.length && S.lists.saved.length <= 60) setTimeout(() => { if(tok === S.token) priceList(S.lists.saved).then(() => showWorth(tok)).catch(() => {}); }, 1800);
  }catch(e){
    if(tok !== S.token) return;
    console.warn(e);
    S.mode = 'error';
    showError(e, input);
  }
}
async function loadList(tab, tok = S.token){
  if(!S.user) return;
  if(S.lists[tab]){ if(S.tab === tab) renderFeed(); updateProfStats(); return; }
  const key = tab + S.user.id;
  if(S.busy[key]) return;
  S.busy[key] = 1;
  try{ await fetchList(tab, tok); }
  catch(e){ if(tok === S.token && S.tab === tab) showError(e, S.user.name); }
  finally{
    delete S.busy[key];
    const s = $('#pSub');
    if(tok === S.token && S.user && s && s.querySelector('.ldl')){ s.classList.remove('act'); s.textContent = `@${S.user.name} · joined ${new Date(S.user.created).getFullYear()}`; }
  }
}
async function fetchList(tab, tok){
  if(S.tab === tab) feedSkeleton();
  const uid = S.user.id, all = [], seen = new Set();
  let token = '';
  for(let page = 0; page < 40; page++){
    const d = await rb('avatar', `/v2/avatar/users/${uid}/outfits?itemsPerPage=50&isEditable=${tab === 'saved'}${token ? '&paginationToken=' + encodeURIComponent(token) : ''}`);
    if(tok !== S.token) return;
    for(const o of d.data || []){ const id = String(o.id); if(!seen.has(id)){ seen.add(id); all.push({id, name:o.name, type:o.outfitType, n:all.length + 1}); } }
    if(!d.paginationToken || d.paginationToken === token) break;
    token = d.paginationToken;
  }
  S.lists[tab] = all;
  upsertRecent(tab === 'saved' ? {name:S.user.name, saved:all.length} : {name:S.user.name, bundles:all.length});
  updateTabs(); updateProfStats();
  if(S.tab === tab){ renderFeed('up'); ensureDetails(tab); }
  if(!all.length) return;
  thumbs('outfit', all.map(o => o.id), '420x420', got => {
    for(const id in got){ const o = all.find(x => x.id === id); if(o){ o.img = got[id]; paintThumb(o); } }
  }).catch(e => console.warn(e));
}
function ensureDetails(tab){
  const list = S.lists[tab], tok = S.token, key = tab + (S.user && S.user.id);
  if(!list || S.detRun[key]) return;
  S.detRun[key] = 1;
  pool(list.slice(), 5, async o => { if(tok !== S.token) return; await getDetail(o.id, true); paintMeta(o); if(tab === 'saved') scheduleStats(); });
}
async function getDetail(id, low, bg){
  if(S.det[id]) return S.det[id];
  // a post from Explore is what that player wears right now
  if(String(id).startsWith('look-')) return (S.det[id] = await rb('avatar', `/v2/avatar/users/${String(id).slice(5)}/avatar`, {low:!!low}));
  const d = await rb('avatar', `/v3/outfits/${id}/details`, {low:!!low, bg:!!bg});
  S.det[id] = d;
  return d;
}
function setTab(t){
  if(S.mode !== 'user' || t === S.tab) return;
  const dir = t === 'bundles' ? 'anR' : 'anL';
  S.tab = t; S.q = ''; $('#fq').value = ''; $('#fqClear').classList.add('hide');
  updateTabs();
  if(S.lists[t]){ renderFeed(dir); ensureDetails(t); }
  else loadList(t);
}

function showWorth(tok){
  if(tok !== S.token || !S.user || !S.lists.saved) return;
  const vals = S.lists.saved.map(o => S.val[o.id]).filter(v => v != null);
  if(!vals.length) return;
  S.worth = Math.max(...vals);
  const st = $('#prof .stats'); if(!st) return;
  let el = st.querySelector('.sworth');
  if(!el){ st.insertAdjacentHTML('beforeend', '<div class="stat sworth"><b>R$ 0</b><span>priciest outfit</span></div>'); el = st.querySelector('.sworth'); }
  el.querySelector('span').textContent = 'priciest outfit';
  countUp(el.querySelector('b'), S.worth, n => `R$ ${fmt(n)}`, 1300);
}

function savedSub(){ return `${pl(favs.length, 'outfit')} · following ${follows.length}`; }
