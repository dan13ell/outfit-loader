/* ================= search results: every account with a name ================= */
// Pressing Search (or Enter) with a name opens this page. It is a plain list: the account whose
// username is exactly that comes first, then everyone with exactly that display name, then the
// rest. The tabs filter by display name or username. More load as you scroll.
const RES = {q:'', items:[], cursor:'', more:true, busy:false, tok:0, map:{}, alt:false, shown:new Set()};

function openResults(q){
  q = String(q || '').trim().replace(/^@/, '').slice(0, 50);
  if(!q) return;
  S.token++; S.mode = 'search'; S.user = null; S.view = [];
  closeDrop(); if(S.panel) closePanel();
  vt(() => showView('search'));
  go('/search/' + encodeURIComponent(q)); document.title = `“${q}” · Search · Outfit Loader`;
  scrollTo({top:0, behavior:'auto'});
  if(sq && document.activeElement !== sq){ sq.value = q; $('#sclear').classList.add('on'); }
  RES.q = q; RES.items = []; RES.cursor = ''; RES.more = true; RES.tok++; RES.map = {}; RES.alt = false; RES.shown = new Set();
  $('#resHead').innerHTML = `<div class="rhrow"><h1>Results for “${esc(q)}”</h1><span class="rcount" id="resSub"></span></div>
    <div class="rtabs" role="tablist" id="resTabs"></div>`;
  $('#resExact').innerHTML = ''; $('#resList').innerHTML = `<div class="rlist">${resSkel(10)}</div>`; $('#resMore').innerHTML = '';
  drawTabs();
  loadResults();
}
const resSkel = n => Array.from({length:n}, () => `<div class="rrow rsk"><div class="av" data-wait></div><div class="rtx"><div class="skl" style="width:42%"></div><div class="skl" style="width:28%"></div></div></div>`).join('');

// which group a player falls in for the chosen tab: 0 exact username, 1 exact display name, 2 starts with, 3 contains, 9 not shown
function resGroup(u, q){
  q = q.toLowerCase();
  const n = u.name.toLowerCase(), d = (u.displayName || '').toLowerCase();
  if(SMODE === 'user') return n === q ? 0 : n.startsWith(q) ? 2 : n.includes(q) ? 3 : 9;
  if(SMODE === 'dn') return d === q ? 1 : d.startsWith(q) ? 2 : d.includes(q) ? 3 : 9;
  return n === q ? 0 : d === q ? 1 : (n.startsWith(q) || d.startsWith(q)) ? 2 : 3;
}
async function loadResults(){
  if(RES.busy || !RES.more) return;
  RES.busy = true;
  const tok = RES.tok, q = RES.q;
  let got = null;
  try{ got = await rb('users', searchUrl(q, RES.cursor), RES.cursor ? {low:true} : {}); }catch{}
  if(tok !== RES.tok){ RES.busy = false; return; }
  // a name with spaces or symbols: the same words written together are searched as well
  if(!RES.alt && /[^A-Za-z0-9_]/.test(q)){
    RES.alt = true;
    const alt = q.replace(/[^A-Za-z0-9_]+/g, '');
    if(alt.length >= 3){ const g2 = await rb('users', searchUrl(alt)).catch(() => null); if(g2 && g2.data){ got = got ? {...got, data:(got.data || []).concat(g2.data)} : {data:g2.data}; } }
  }
  RES.busy = false;
  if(tok !== RES.tok || S.mode !== 'search') return;
  if(!got){
    if(!RES.items.length) $('#resList').innerHTML = '';
    $('#resMore').innerHTML = `<div class="fend">Roblox search is busy right now.&nbsp;<button class="lnk" data-rmore>Try again</button></div>`;
    if(!RES.items.length) $('#resSub').textContent = '';
    return;
  }
  const fresh = (got.data || []).filter(u => u && u.id && !RES.map[u.id]);
  fresh.forEach((u, i) => { RES.map[u.id] = u; u.ord = RES.items.length + i; });
  RES.items.push(...fresh);
  RES.cursor = got.nextPageCursor || ''; RES.more = !!got.nextPageCursor;
  drawResults();
}
function resRow(u, top){
  const q = RES.q, un = u.name.toLowerCase() === q.toLowerCase();
  const fresh = !RES.shown.has(u.id); RES.shown.add(u.id);
  const d = fresh ? RES.nfresh++ : 0;
  return `<div class="rrow${top ? ' um' : ''}${fresh ? ' rin' : ''}" style="--d:${Math.min(d, 24) * 22}ms">
    <button class="rmain rp" data-open="${esc(u.name)}">${avWait(u)}
      <span class="rtx"><b>${hl(u.displayName || u.name, SMODE === 'user' ? '' : q)}${u.hasVerifiedBadge ? VER : ''}</b><small>@${hl(u.name, SMODE === 'dn' ? '' : q)}${un && !top ? ' · username match' : ''}</small></span></button>
    ${followBtn({id:u.id, name:u.name, displayName:u.displayName})}</div>`;
}
function drawTabs(){
  const q = RES.q.toLowerCase(), it = RES.items;
  const n = {all:it.length, dn:it.filter(u => (u.displayName || '').toLowerCase().includes(q)).length, user:it.filter(u => u.name.toLowerCase().includes(q)).length};
  $('#resTabs').innerHTML = SMODES.map(([k, l]) => `<button type="button" class="rtab ${SMODE === k ? 'on' : ''}" data-rmode="${k}" role="tab" aria-selected="${SMODE === k}">${l}${it.length ? `<span>${n[k]}${RES.more ? '+' : ''}</span>` : ''}</button>`).join('');
}
function drawResults(){
  const q = RES.q, list = RES.items.map(u => ({u, g:resGroup(u, q)})).filter(x => x.g < 9).sort((a, b) => a.g - b.g || a.u.ord - b.u.ord);
  RES.nfresh = 0;
  const top = list.filter(x => x.g === 0), same = list.filter(x => x.g === 1), rest = list.filter(x => x.g > 1);
  drawTabs();
  $('#resSub').textContent = RES.items.length ? `${pl(list.length, 'player')}${RES.more ? ' so far' : ''}` : '';
  const sec = (title, n, rows) => rows.length ? `<div class="rsec"><h2>${title}</h2><span>${n}</span></div><div class="rlist">${rows.join('')}</div>` : '';
  $('#resExact').innerHTML = (top.length ? `<div class="rsec"><h2>Username match</h2></div><div class="rlist one">${top.map(x => resRow(x.u, true)).join('')}</div>` : '')
    + sec(`Display name “${esc(q)}”`, same.length, same.map(x => resRow(x.u)));
  $('#resList').innerHTML = rest.length ? sec(top.length || same.length ? 'Similar names' : 'Closest names', rest.length + (RES.more ? '+' : ''), rest.map(x => resRow(x.u)))
    : (!list.length && !RES.more ? `<div class="card ecard"><div class="efig">${mascot('sad')}</div><h3>No players found</h3><p>${RES.items.length ? 'Nobody here matches this filter. Try “All”.' : 'Check the spelling. Display names are found best when they’re typed in full.'}</p></div>` : '');
  $('#resMore').innerHTML = RES.more ? `<div class="rlist">${resSkel(4)}</div>` : (list.length > 8 ? `<div class="fend">That’s everyone Roblox found.</div>` : '');
  fillHeads($('#results'), list.map(x => x.u).filter(u => u.img === undefined));
}
const resIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if(es.some(e => e.isIntersecting) && S.mode === 'search') loadResults(); }, {rootMargin:'800px'}) : null;
if(resIO) resIO.observe($('#resMore'));
document.addEventListener('click', e => {
  const t = e.target;
  const m = t.closest && t.closest('[data-rmode]');
  if(m){ e.stopPropagation(); if(SMODE === m.dataset.rmode) return; SMODE = m.dataset.rmode; store.set('smode', SMODE); RES.shown = new Set(); drawResults(); return; }
  if(t.closest && t.closest('[data-rmore]')){ e.stopPropagation(); loadResults(); }
}, true);
