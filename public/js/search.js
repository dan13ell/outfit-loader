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
function openDrop(){ renderSearch('top'); $('#sdrop').classList.add('on'); }
function closeDrop(){ $('#sdrop').classList.remove('on'); kbI = -1; setTimeout(() => { if(document.activeElement !== sq && !sq.value) $('#top').classList.remove('sf'); }, 0); }
function recentRow(r){
  return `<div class="ci rp" role="option" data-open="${esc(r.name)}" data-recent="${esc(r.name)}">${avHtml(r.dn || r.name, r.head)}
    <div class="cb"><div class="top2"><span class="nm">${esc(r.dn || r.name)}</span>${r.ver ? VER : ''}</div><div class="sub">@${esc(r.name)}${r.saved != null ? ' · ' + pl(r.saved, 'saved outfit') : ''}</div></div>
    <button class="x" data-rm="${esc(r.name)}" aria-label="Remove from recent">${ic('close')}</button></div>`;
}
/* search by username, by display name, or both (the filter lives on the results page) */
let SMODE = store.get('smode', 'all');
const SMODES = [['all', 'All'], ['dn', 'Display name'], ['user', 'Username']];
// the matching part of a name is drawn in the accent colour
function hl(t, v){
  t = String(t || ''); const i = v ? t.toLowerCase().indexOf(v.toLowerCase()) : -1;
  return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + v.length)) + '</mark>' + esc(t.slice(i + v.length));
}
// a picture that is still loading shows a soft grey circle, not a coloured letter
const HIMG = {};
const avWait = u => { if(u.img === undefined && String(u.id) in HIMG) u.img = HIMG[String(u.id)]; return avHtml(u.displayName || u.name, u.img, `data-uid="${esc(u.id)}"` + (u.img === undefined ? ' data-wait' : '')); };
function userRow(u, v){
  const un = u.name.toLowerCase() === v.toLowerCase().replace(/^@/, '');
  return `<button class="ci rp" role="option" data-open="${esc(u.name)}">${avWait(u)}<div class="cb"><div class="top2"><span class="nm">${hl(u.displayName || u.name, v)}</span>${u.hasVerifiedBadge ? VER : ''}${un ? '<span class="utag">Username</span>' : ''}</div><div class="sub">@${hl(u.name, v)}</div></div></button>`;
}
// closest names first: exact username, exact display name, starts with, contains
function nameScore(u, q){
  q = q.toLowerCase().replace(/^@/, '');
  const n = u.name.toLowerCase(), d = (u.displayName || '').toLowerCase();
  if(n === q) return 0;
  if(d === q) return 1;
  if(n.startsWith(q) || d.startsWith(q)) return 2;
  if(n.includes(q) || d.includes(q)) return 3;
  return 4;
}
function srPick(items, v){
  return items.map((u, i) => ({u, s:nameScore(u, v) * 1000 + i})).sort((a, b) => a.s - b.s).map(x => x.u).slice(0, 6);
}
function renderSearch(src = 'top'){
  const inp = src === 'hero' ? $('#hq') : sq, L = $(src === 'hero' ? '#hdrop' : '#sdrop');
  if(!inp || !L) return;
  const v = inp.value.trim();
  kbI = -1;
  if(!v){
    L.innerHTML = src === 'top' && recents.length ? `<div class="stitle"><span>Recent</span><button class="lnk" data-clear-recent>Clear all</button></div>${recents.slice(0, 8).map(recentRow).join('')}` :
      `<div class="hint">Type a username or a display name, then press Enter to see every player with it. A user ID or a profile link works too.</div>`;
    return;
  }
  const p = parseInput(v);
  if(p.id){ L.innerHTML = `<button class="ci rp" role="option" data-open="${esc(v)}"><div class="av av-ic">${ic('hash')}</div><div class="cb"><div class="top2"><span class="nm">User ID ${esc(p.id)}</span></div><div class="sub">Open this account</div></div></button>`; return; }
  let h = '';
  if(p.name && v.length >= 2){
    if(SR.q !== v){ SR = {q:v, items:[], loading:true}; clearTimeout(srT); srT = setTimeout(() => fetchSR(v, src), 220); }
    const list = srPick(SR.items, v);
    const hasUser = list.some(u => u.name.toLowerCase() === p.name.toLowerCase());
    h += SR.loading && !SR.items.length ? Array.from({length:4}, () => `<div class="ci csk"><div class="av" data-wait></div><div class="cb"><div class="skl" style="width:46%"></div><div class="skl" style="width:30%"></div></div></div>`).join('') :
      list.length ? list.map(u => userRow(u, v)).join('') :
      `<div class="hint">${SR.err ? 'Roblox search is busy right now. Press Enter to try again.' : `Nobody found for “${esc(v)}”. Display names are found best when typed in full.`}</div>`;
    if(!hasUser && !SR.loading && /^[A-Za-z0-9_]{3,20}$/.test(p.name)) h += `<button class="ci rp" role="option" data-open="@${esc(p.name)}"><div class="av av-ic">${ic('at')}</div><div class="cb"><div class="top2"><span class="nm">@${esc(p.name)}</span></div><div class="sub">Open this exact username</div></div></button>`;
    h += `<button class="ci sall rp" role="option" data-results="${esc(v)}">${ic('search')}<span>See all players called “<b>${esc(v)}</b>”</span><kbd>Enter</kbd></button>`;
  } else h = `<button class="ci rp" role="option" data-open="${esc(v)}"><div class="av av-ic">${ic('at')}</div><div class="cb"><div class="top2"><span class="nm">@${esc(p.name || v)}</span></div><div class="sub">Open this exact username</div></div></button>`;
  L.innerHTML = h;
  fillHeads(L, list0(L));
}
// the accounts in a list whose picture is not on screen yet
const list0 = L => [...L.querySelectorAll('[data-wait][data-uid]')].map(a => SR.items.find(u => String(u.id) === a.dataset.uid)).filter(Boolean);
// the dropdown asks for the same 100 names as the results page, so pressing Enter shows them at once
const searchUrl = (q, cursor) => `/v1/users/search?keyword=${encodeURIComponent(q)}&limit=100${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`;
async function fetchSR(v, src = 'top'){
  const t = ++srTok;
  let items = [], err = false;
  try{
    const d = await rb('users', searchUrl(v));
    items = d.data || [];
    if(/[^A-Za-z0-9_]/.test(v)){
      const alt = v.replace(/[^A-Za-z0-9_]+/g, '');
      if(alt.length >= 3 && t === srTok){ const d2 = await rb('users', searchUrl(alt)).catch(() => null); for(const u of (d2 && d2.data) || []) if(!items.some(x => x.id === u.id)) items.push(u); }
    }
  }catch{ err = true; }
  if(t !== srTok) return;
  SR = {q:v, items, loading:false, err: err && !items.length};
  const inp = src === 'hero' ? $('#hq') : sq;
  if(inp.value.trim() !== v) return;
  renderSearch(src);
  const L = $(src === 'hero' ? '#hdrop' : '#sdrop');
  if(L && !reduced){ L.classList.remove('fresh'); void L.offsetWidth; L.classList.add('fresh'); clearTimeout(L._fr); L._fr = setTimeout(() => L.classList.remove('fresh'), 700); }
}
// profile pictures: each one is drawn the moment Roblox has it, not when the whole batch is ready
function paintHead(scope, u){
  for(const av of scope.querySelectorAll(`[data-uid="${CSS.escape(String(u.id))}"]`)){
    if(u.img && !av.querySelector('img')){
      const im = new Image(); im.alt = ''; im.onload = () => av.removeAttribute('data-wait'); im.onerror = () => { im.remove(); av.removeAttribute('data-wait'); };
      im.src = u.img; av.append(im);
    } else if(u.img === null) av.removeAttribute('data-wait');
  }
}
// a picture already being fetched is not asked for twice; every list waiting for it gets it
const HWAIT = {};
function fillHeads(scope, users){
  users = users.filter(u => u && u.id);
  const by = {}, ask = [];
  for(const u of users){
    const id = String(u.id); by[id] = u;
    if(id in HIMG){ u.img = HIMG[id]; paintHead(scope, u); continue; }
    if(HWAIT[id]) HWAIT[id].push(scope); else { HWAIT[id] = [scope]; ask.push(id); }
  }
  if(!ask.length) return;
  const done = got => { for(const id in got){ const u = by[id], sc = HWAIT[id] || []; delete HWAIT[id]; HIMG[id] = got[id] || null; if(!u) continue; u.img = HIMG[id]; for(const s of new Set(sc)) paintHead(s, u); } };
  thumbs('head', ask, '150x150', done).then(() => { const left = {}; for(const id of ask) if(HWAIT[id]) left[id] = null; done(left); }).catch(() => { const left = {}; for(const id of ask) left[id] = null; done(left); });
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

// what Search / Enter does with what was typed: an ID, a link or an exact @username opens that player,
// a name opens the list of every player called that
function submitSearch(v){
  v = String(v || '').trim(); if(!v) return;
  const p = parseInput(v);
  if(p.id || v.startsWith('@') || /roblox\.com\//i.test(v)) return openUser(v);
  openResults(v);
}
