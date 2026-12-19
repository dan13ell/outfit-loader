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
    const lc = p.name.toLowerCase();
    const known = recents.find(r => r.id && (r.name.toLowerCase() === lc || (r.dn || '').toLowerCase() === lc));
    if(known) return String(known.id);
    const fp = FEED.pool.find(x => x.uid && x.user && x.user.toLowerCase() === lc);
    if(fp) return String(fp.uid);
    // a username is 3–20 letters, digits or _; anything else (spaces, dots, emoji) can only be a display name
    const canBeUser = /^[A-Za-z0-9_]{3,20}$/.test(p.name);
    let d = null, s = null;
    const ask = kw => rb('users', `/v1/users/search?keyword=${encodeURIComponent(kw)}&limit=10`).catch(() => null);
    // both questions go out together
    const [dd, ss] = await Promise.all([
      canBeUser ? rb('users', '/v1/usernames/users', {method:'POST', body:JSON.stringify({usernames:[p.name], excludeBannedUsers:false}), once:true}).catch(() => null) : null,
      ask(p.name)
    ]);
    d = dd; s = ss;
    if(d && d.data && d.data[0]) return String(d.data[0].id);
    // Roblox refuses some search words; then try the name without spaces and symbols
    if(!s || !(s.data || []).length){ const alt = p.name.replace(/[^A-Za-z0-9_]+/g, ''); if(alt.length >= 3 && alt !== p.name) s = await ask(alt) || s; }
    const list = (s && s.data) || [];
    const exact = list.find(u => u.name.toLowerCase() === lc);
    if(exact) return String(exact.id);
    const byDn = list.filter(u => (u.displayName || '').toLowerCase() === lc);
    if(byDn.length === 1) return String(byDn[0].id);
    if(!d && !s && canBeUser) throw new Error('Roblox didn’t answer. Try again in a moment.');
    const e = new Error(byDn.length > 1 ? `${byDn.length} players are called “${p.name}”. Pick the one you mean.` :
      list.length ? `No player is called exactly “${p.name}”. Maybe one of these?` : `We couldn’t find a Roblox player called “${p.name}”. Check the spelling, or paste their profile link.`);
    e.sugg = byDn.length > 1 ? byDn.concat(list.filter(u => !byDn.includes(u))) : list;
    e.notFound = true; e.many = byDn.length > 1;
    throw e;
  }
  try{ await rb('users', `/v1/users/${p.id}`); return p.id; }
  catch(e){
    if(p.maybeName){ const d = await rb('users', '/v1/usernames/users', {method:'POST', body:JSON.stringify({usernames:[v.trim()], excludeBannedUsers:false})}).catch(() => null); if(d && d.data && d.data[0]) return String(d.data[0].id); }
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
  const st = styleFor(v);
  let h = st ? `<button class="ci rp sty" role="option" data-style="${st.k}"><div class="av av-ic">${st.e}</div><div class="cb"><div class="top2"><span class="nm">${esc(st.label)} avatars</span></div><div class="sub">Browse looks in this style</div></div></button>` : '';
  h += `<button class="ci rp" role="option" data-open="${esc(v)}"><div class="av av-ic">${ic(p.id ? 'hash' : 'at')}</div><div class="cb"><div class="top2"><span class="nm">${p.id ? `User ID ${esc(p.id)}` : `@${esc(p.name)}`}</span></div><div class="sub">Press Enter to load this exact account</div></div></button>`;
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
