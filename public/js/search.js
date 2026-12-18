/* ================= input parsing & account lookup ================= */
function parseInput(v){
  v = v.trim();
  const m = v.match(/roblox\.com\/(?:[a-z-]+\/)?users\/(\d+)/i);
  if(m) return {id:m[1]};
  if(/^\d{1,12}$/.test(v)) return {id:v, maybeName:true};
  return {name:v.replace(/^@/, '')};
}
async function resolveUser(v){
  const p = parseInput(v);
  if(!p.id && !p.name) throw new Error('Type a username first.');
  if(p.name){
    const known = recents.find(r => r.id && r.name.toLowerCase() === p.name.toLowerCase());
    if(known) return String(known.id);
    const fp = FEED.pool.find(x => x.user.toLowerCase() === p.name.toLowerCase());
    if(fp) return fp.uid;
    let d = null, s = null;
    try{ d = await rb('users', '/v1/usernames/users', {method:'POST', body:JSON.stringify({usernames:[p.name], excludeBannedUsers:false}), once:true}); }catch{}
    if(d && d.data && d.data[0]) return String(d.data[0].id);
    try{ s = await rb('users', `/v1/users/search?keyword=${encodeURIComponent(p.name)}&limit=10`); }catch{}
    const exact = s && (s.data || []).find(u => u.name.toLowerCase() === p.name.toLowerCase());
    if(exact) return String(exact.id);
    if(!d && !s) throw new Error('Roblox didn’t answer. Try again in a moment.');
    const e = new Error(`There is no Roblox account with the username “${p.name}”.`);
    e.sugg = (s && s.data) || [];
    e.notFound = true;
    throw e;
  }
  try{ await rb('users', `/v1/users/${p.id}`); return p.id; }
  catch(e){
    if(p.maybeName){ const d = await rb('users', '/v1/usernames/users', {method:'POST', body:JSON.stringify({usernames:[v.trim()], excludeBannedUsers:false})}); if(d.data && d.data[0]) return String(d.data[0].id); }
    const er = new Error('There is no Roblox account with this ID.'); er.notFound = true; throw er;
  }
}

/* ================= top bar search ================= */
const sq = $('#sq');
let SR = {q:'', items:[], loading:false}, srT, srTok = 0, kbI = -1;
const dropOpen = () => $('#sdrop').classList.contains('on');
function openDrop(){ renderSearch(); $('#sdrop').classList.add('on'); }
function closeDrop(){ $('#sdrop').classList.remove('on'); kbI = -1; setTimeout(() => { if(document.activeElement !== sq && !sq.value) $('#top').classList.remove('sf'); }, 0); }
function recentRow(r){
  return `<div class="ci rp" role="option" data-open="${esc(r.name)}" data-recent="${esc(r.name)}">${avHtml(r.dn || r.name, r.head)}
    <div class="cb"><div class="top2"><span class="nm">${esc(r.dn || r.name)}</span>${r.ver ? VER : ''}</div><div class="sub">@${esc(r.name)}${r.saved != null ? ' · ' + pl(r.saved, 'saved outfit') : ''}</div></div>
    <button class="x" data-rm="${esc(r.name)}" aria-label="Remove from recent">${ic('close')}</button></div>`;
}
function userRow(u){
  return `<button class="ci rp" role="option" data-open="${esc(u.name)}">${avHtml(u.displayName || u.name, u.img, `data-uid="${esc(u.id)}"`)}<div class="cb"><div class="top2"><span class="nm">${esc(u.displayName || u.name)}</span>${u.hasVerifiedBadge ? VER : ''}</div><div class="sub">@${esc(u.name)}</div></div></button>`;
}
function renderSearch(){
  const v = sq.value.trim(), L = $('#sdrop');
  kbI = -1;
  if(!v){
    L.innerHTML = recents.length ? `<div class="stitle"><span>Recent</span><button class="lnk" data-clear-recent>Clear all</button></div>${recents.slice(0, 8).map(recentRow).join('')}` :
      '<div class="hint">Type a Roblox username, display name, user ID or a profile link, then press Enter.</div>';
    return;
  }
  const p = parseInput(v);
  let h = `<button class="ci rp" role="option" data-open="${esc(v)}"><div class="av av-ic">${ic(p.id ? 'hash' : 'at')}</div><div class="cb"><div class="top2"><span class="nm">${p.id ? `User ID ${esc(p.id)}` : `@${esc(p.name)}`}</span></div><div class="sub">Press Enter to load this exact account</div></div></button>`;
  if(p.name && v.length >= 3){
    if(SR.q !== v){ SR = {q:v, items:[], loading:true}; clearTimeout(srT); srT = setTimeout(() => fetchSR(v), 380); }
    h += '<div class="stitle"><span>Accounts</span></div>' + (SR.loading ? '<div class="spin-row"><span class="spin"></span></div>' :
      SR.items.length ? `<div style="animation:fadeIn .3s">${SR.items.map(userRow).join('')}</div>` :
      `<div class="hint">${SR.err ? 'Search is busy right now. Press Enter to load the exact username instead.' : `No accounts found for “${esc(v)}”.`}</div>`);
  }
  L.innerHTML = h;
}
async function fetchSR(v){
  const t = ++srTok;
  try{
    const d = await rb('users', `/v1/users/search?keyword=${encodeURIComponent(v)}&limit=10`);
    if(t !== srTok) return;
    SR = {q:v, items:(d.data || []).slice(0, 8), loading:false};
  }catch{ if(t !== srTok) return; SR = {q:v, items:[], loading:false, err:true}; }
  if(sq.value.trim() !== v) return;
  renderSearch();
  fillHeads($('#sdrop'), SR.items);
}
function fillHeads(scope, users){
  const ids = users.map(u => u.id).filter(Boolean);
  if(!ids.length) return;
  thumbs('head', ids, '150x150').then(r => {
    for(const u of users){
      u.img = r[String(u.id)];
      const av = scope.querySelector(`[data-uid="${CSS.escape(String(u.id))}"]`);
      if(av && u.img && !av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(u.img)}" alt="" onerror="this.remove()">`);
    }
  }).catch(() => {});
}
function removeRecent(name){
  recents = recents.filter(r => r.name !== name); saveRecents();
  if(dropOpen()) renderSearch();
  renderPeers();
  toast('Removed from recent accounts', 'trash');
}
function renderPeers(){
  const r = recents.slice(0, 8);
  const pick = r.length ? r : [{name:'builderman', dn:'builderman', ver:true}, {name:'Roblox', dn:'Roblox', ver:true}];
  $('#peers').innerHTML = `<span class="sl">${r.length ? 'Recent' : 'Try'}</span>` + pick.slice(0, 5).map((x, i) => `<button class="chipu rp" data-open="${esc(x.name)}" ${r.length ? `data-recent="${esc(x.name)}"` : ''} style="animation-delay:${120 + i * 50}ms">${avHtml(x.dn || x.name, x.head)}${esc(x.dn || x.name)}</button>`).join('');
  $('#lrTitle').textContent = r.length ? 'Recent players' : 'Popular';
  setTimeout(paintNav, 0);
  $('#lRecent').innerHTML = pick.map((x, i) => `<button class="lr rp" data-open="${esc(x.name)}" ${r.length ? `data-recent="${esc(x.name)}"` : ''} style="animation-delay:${i * 40}ms">${avHtml(x.dn || x.name, x.head)}<span><b>${esc(x.dn || x.name)}${x.ver ? VER : ''}</b><small>@${esc(x.name)}${x.saved != null ? ' · ' + pl(x.saved, 'outfit') : ''}</small></span></button>`).join('');
}
function updateFavBadge(bump){
  const b = $('#favN');
  const t = favs.length ? (favs.length > 99 ? '99+' : String(favs.length)) : '';
  b.textContent = t; b.classList.toggle('one', t.length === 1);
  const ln = $('#lnFav'); if(ln) ln.textContent = favs.length ? fmt(favs.length) : '';
  if(bump && !reduced){ b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
}
