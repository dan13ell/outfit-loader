/* ================= search results: every account with a name ================= */
// Pressing Search (or Enter) with a display name opens this page: the players whose display name
// is exactly that come first, then the ones that start with it or contain it. More load as you scroll.
const RES = {q:'', items:[], cursor:'', more:true, busy:false, tok:0, map:{}};

function openResults(q){
  q = String(q || '').trim().replace(/^@/, '').slice(0, 50);
  if(!q) return;
  S.token++; S.mode = 'search'; S.user = null; S.view = [];
  closeDrop(); if(S.panel) closePanel();
  vt(() => showView('search'));
  go('/search/' + encodeURIComponent(q)); document.title = `“${q}” · Search · Outfit Loader`;
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
  RES.q = q; RES.items = []; RES.cursor = ''; RES.more = true; RES.tok++; RES.map = {};
  $('#resHead').innerHTML = `<span class="hbadge">${ic('search')}Search</span><h1>Players called “${esc(q)}”</h1>
    <p id="resSub">Looking through Roblox…</p>
    <div class="smodes rsmodes">${SMODES.map(([k, l]) => `<button type="button" class="smode ${SMODE === k ? 'on' : ''}" data-rmode="${k}">${l}</button>`).join('')}</div>`;
  $('#resExact').innerHTML = ''; $('#resList').innerHTML = resSkel(); $('#resMore').innerHTML = '';
  loadResults();
}
const resSkel = () => Array.from({length:8}, (_, i) => `<div class="rcard skc" style="--d:${i * 35}ms"><div class="av"></div><div class="skl" style="width:60%"></div><div class="skl" style="width:40%"></div></div>`).join('');
// how close a name is to what was typed (0 = the same)
function resScore(u, q){
  q = q.toLowerCase();
  const d = (u.displayName || '').toLowerCase(), n = u.name.toLowerCase();
  const by = SMODE === 'user' ? [n] : SMODE === 'dn' ? [d] : [d, n];
  return Math.min(...by.map(k => k === q ? 0 : k.startsWith(q) ? 1 : k.includes(q) ? 2 : 3));
}
async function loadResults(){
  if(RES.busy || !RES.more) return;
  RES.busy = true;
  const tok = RES.tok, q = RES.q;
  let got = null, err = false;
  try{ got = await rb('users', `/v1/users/search?keyword=${encodeURIComponent(q)}&limit=100${RES.cursor ? '&cursor=' + encodeURIComponent(RES.cursor) : ''}`); }catch{ err = true; }
  // a name with spaces or symbols: the same words written together are searched as well
  if(!RES.cursor && /[^A-Za-z0-9_]/.test(q) && tok === RES.tok){
    const alt = q.replace(/[^A-Za-z0-9_]+/g, '');
    if(alt.length >= 3){ const g2 = await rb('users', `/v1/users/search?keyword=${encodeURIComponent(alt)}&limit=100`).catch(() => null); if(g2 && g2.data){ got = got || {data:[]}; got.data = (got.data || []).concat(g2.data); } }
  }
  RES.busy = false;
  if(tok !== RES.tok || S.mode !== 'search') return;
  $$('#resList .skc').forEach(x => x.remove());
  if(!got){ $('#resMore').innerHTML = `<div class="fend">Roblox search is busy right now.&nbsp;<button class="lnk" data-rmore>Try again</button></div>`; if(!RES.items.length) $('#resSub').textContent = 'Roblox didn’t answer.'; return; }
  const fresh = (got.data || []).filter(u => u && u.id && !RES.map[u.id]);
  for(const u of fresh){ RES.map[u.id] = u; u.sc = resScore(u, q); }
  RES.items.push(...fresh);
  RES.cursor = got.nextPageCursor || ''; RES.more = !!got.nextPageCursor;
  drawResults(fresh);
}
function resCard(u, i){
  return `<div class="rcard" style="--d:${Math.min(i, 20) * 30}ms">
    <button class="rmain rp" data-open="${esc(u.name)}">${avHtml(u.displayName || u.name, u.img, `data-uid="${esc(u.id)}"`)}
      <b>${hl(u.displayName || u.name, SMODE === 'user' ? '' : RES.q)}${u.hasVerifiedBadge ? VER : ''}</b><small>@${hl(u.name, SMODE === 'dn' ? '' : RES.q)}</small></button>
    ${followBtn({id:u.id, name:u.name, displayName:u.displayName})}</div>`;
}
function drawResults(fresh){
  const exact = RES.items.filter(u => u.sc === 0), rest = RES.items.filter(u => u.sc > 0 && (SMODE === 'all' || u.sc < 3)).sort((a, b) => a.sc - b.sc);
  const label = SMODE === 'user' ? 'username' : SMODE === 'dn' ? 'display name' : 'name';
  $('#resSub').textContent = exact.length ? `${pl(exact.length, 'player')} with exactly this ${label}${RES.more ? ' so far' : ''}, and ${pl(rest.length, 'similar name')}.`
    : RES.items.length ? `Nobody has exactly this ${label}${RES.more ? ' yet, more are loading' : ''}. Here are the closest names.` : RES.more ? 'Looking through Roblox…' : `Nobody on Roblox is called “${RES.q}”.`;
  $('#resExact').innerHTML = exact.length ? `<div class="rtitle"><h2>Exactly “${esc(RES.q)}”</h2><span>${exact.length}</span></div><div class="rgrid">${exact.map(resCard).join('')}</div>` : '';
  $('#resList').innerHTML = rest.length ? `<div class="rtitle"><h2>${exact.length ? 'Similar names' : 'Closest names'}</h2><span>${rest.length}</span></div><div class="rgrid">${rest.map(resCard).join('')}</div>`
    : (!RES.items.length && !RES.more ? `<div class="card ecard"><div class="efig">${mascot('sad')}</div><h3>No players found</h3><p>Check the spelling. Roblox finds display names best when they’re typed in full.</p></div>` : '');
  $('#resMore').innerHTML = RES.more ? '<div class="spin-row"><span class="spin"></span></div>' : (RES.items.length ? `<div class="fend">That’s everyone Roblox found.</div>` : '');
  const need = RES.items.filter(u => !u.img);
  if(need.length) fillHeads($('#results'), need);
  else RES.items.forEach(u => { const av = document.querySelector(`#results [data-uid="${CSS.escape(String(u.id))}"]`); if(av && u.img && !av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(u.img)}" alt="">`); });
  reveal($('#results'));
}
const resIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if(es.some(e => e.isIntersecting) && S.mode === 'search') loadResults(); }, {rootMargin:'600px'}) : null;
if(resIO) resIO.observe($('#resMore'));
document.addEventListener('click', e => {
  const t = e.target;
  const m = t.closest && t.closest('[data-rmode]');
  if(m){ e.stopPropagation(); SMODE = m.dataset.rmode; store.set('smode', SMODE); $$('[data-rmode]').forEach(b => b.classList.toggle('on', b === m)); for(const u of RES.items) u.sc = resScore(u, RES.q); drawResults([]); return; }
  if(t.closest && t.closest('[data-rmore]')){ e.stopPropagation(); loadResults(); }
}, true);
