/* ================= controls ================= */
const SORTS = [['def', 'Roblox order'], ['likes', 'Most liked'], ['value', 'Most expensive'], ['items', 'Most items first'], ['az', 'Name A–Z'], ['za', 'Name Z–A'], ['r15', 'R15 first'], ['r6', 'R6 first']];
const sortItems = () => SORTS.map(([k, l]) => ({icon:'none', label:l, check:S.sort === k, act:() => { S.sort = k; store.set('sort', k); renderFeed('up'); toast('Sorted: ' + l, 'sort'); }}));
$('#home').addEventListener('click', e => { e.preventDefault(); goHome(); });
$('#favBtn').addEventListener('click', openFavs);
$('#hForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#hq').value.trim();
  if(!v){ $('#hq').focus(); return; }
  $('#hq').value = ''; $('#hq').blur(); $('#hdrop').classList.remove('on');
  submitSearch(v);
});
$('#themeBtn').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); toggleTheme(r.left + r.width / 2, r.top + r.height / 2); setTimeout(drawThemeBtn, 30); });
function drawThemeBtn(){ $('#themeBtn').innerHTML = ic(root.dataset.theme === 'dark' ? 'sun' : 'moon'); }
drawThemeBtn();
addEventListener('scroll', () => $('#top').classList.toggle('scr', scrollY > 4), {passive:true});
$('#menuBtn').addEventListener('click', () => {
  if(popOpen()){ hidePop(); return; }
  const r = $('#menuBtn').getBoundingClientRect();
  showPop([
    {icon:'heart', label:'Saved outfits', act:openFavs},
    {icon:'gear', label:'Settings', act:() => openSettings()},
    {icon:'moon', label:'Night mode', sw:root.dataset.theme === 'dark', themeSw:true, keep:true, act:e => toggleTheme(e.clientX, e.clientY)},
    '-',
    {icon:'info', label:'About Outfit Loader', act:() => openSettings('about')}
  ], r.right, r.bottom + 8, true);
});
$('#fq').addEventListener('input', e => { S.q = e.target.value; $('#fqClear').classList.toggle('hide', !S.q); renderFeed(); });
$('#fq').addEventListener('keydown', e => { if(e.key === 'Escape'){ e.stopPropagation(); clearFilter(); $('#fq').blur(); } });
$('#fqClear').addEventListener('click', e => { e.preventDefault(); clearFilter(); $('#fq').focus(); });
function clearFilter(){ const had = !!S.q; S.q = ''; $('#fq').value = ''; $('#fqClear').classList.add('hide'); if(had) renderFeed(); return had; }
$('#cSort').addEventListener('click', () => { if(popOpen()){ hidePop(); return; } const r = $('#cSort').getBoundingClientRect(); showPop([{head:true, label:'Sort outfits by'}, ...sortItems()], r.right, r.bottom + 8, true); });
$('#cRand').addEventListener('click', () => { const b = $('#cRand'); b.classList.remove('spin1'); void b.offsetWidth; b.classList.add('spin1'); randomOutfit(); });
$('#cCol').addEventListener('click', collage);
$('#cView').addEventListener('click', toggleLayout);
drawViewBtn();
$('#feedShuffle').addEventListener('click', () => { const b = $('#feedShuffle'); b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); if(FEED.tab !== 'foryou'){ setFtab('foryou'); return; } vt(() => homeFeed(true)); scrollTo({top: Math.max(0, $('#ftabs').getBoundingClientRect().top + scrollY - 90), behavior: reduced ? 'auto' : 'smooth'}); });
// smooth open and close for the questions
document.addEventListener('click', e => {
  const s = e.target.closest('.faq summary'); if(!s) return;
  e.preventDefault();
  const d = s.parentElement, fa = d.querySelector('.fa');
  if(reduced){ d.open = !d.open; return; }
  if(d.open){
    const hh = fa.offsetHeight;
    fa.animate([{height:hh + 'px', opacity:1}, {height:'0px', opacity:0}], {duration:300, easing:'cubic-bezier(.4,0,.2,1)'}).onfinish = () => { d.open = false; };
  } else {
    d.open = true;
    const hh = fa.offsetHeight;
    fa.animate([{height:'0px', opacity:0}, {height:hh + 'px', opacity:1}], {duration:420, easing:'cubic-bezier(.16,1,.3,1)'});
    fa.firstElementChild.animate([{transform:'translateY(-6px)'}, {transform:'none'}], {duration:420, easing:'cubic-bezier(.16,1,.3,1)'});
  }
});
$('#fab').addEventListener('click', () => scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'}));
addEventListener('scroll', () => $('#fab').classList.toggle('on', scrollY > 700), {passive:true});
$('#iClose').addEventListener('click', closePanel);
$('#scrim').addEventListener('click', () => { if(Date.now() - (S.panelAt || 0) > 450) closePanel(); });
$('#iPrev').addEventListener('click', () => navOutfit(-1));
$('#iNext').addEventListener('click', () => navOutfit(1));

/* ================= search box events ================= */
sq.addEventListener('focus', () => { $('#top').classList.add('sf'); openDrop(); });
sq.addEventListener('blur', () => setTimeout(() => { if(!dropOpen() && !sq.value) $('#top').classList.remove('sf'); }, 150));
sq.addEventListener('input', () => { $('#top').classList.add('sf'); $('#sclear').classList.toggle('on', !!sq.value); renderSearch('top'); if(!dropOpen()) $('#sdrop').classList.add('on'); });
sq.addEventListener('keydown', e => {
  const items = [...$('#sdrop').querySelectorAll('.ci')];
  if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
    if(!items.length) return;
    e.preventDefault();
    kbI = e.key === 'ArrowDown' ? (kbI + 1) % items.length : (kbI - 1 + items.length) % items.length;
    items.forEach((x, i) => x.classList.toggle('kb', i === kbI));
    items[kbI].scrollIntoView({block:'nearest'});
  } else if(e.key === 'Enter'){
    e.preventDefault();
    const it = items[kbI];
    closeDrop(); sq.blur();
    if(it && it.dataset.results){ openResults(it.dataset.results); return; }
    if(it && it.dataset.open){ openUser(it.dataset.open); return; }
    submitSearch(sq.value);
  } else if(e.key === 'Escape'){ e.stopPropagation(); closeDrop(); sq.blur(); }
});
$('#sclear').addEventListener('click', e => { e.preventDefault(); sq.value = ''; $('#sclear').classList.remove('on'); renderSearch(); sq.focus(); });
document.addEventListener('pointerdown', e => { if(dropOpen() && !e.target.closest('#sbox')) closeDrop(); });

/* ================= settings (in the side panel) ================= */
const BGS = [['soft', 'radial-gradient(circle at 50% 38%,#2c2c31,#1b1b1f)'], ['studs', 'radial-gradient(circle at 50% 35%,#34415f,#1b1f27)'], ['sky', 'linear-gradient(#7fb8ff,#cfe6ff 68%,#9fd28a 68.5%)'], ['dark', 'radial-gradient(circle at 50% 40%,#3a3f47,#1c1f24)']];
function openSettings(section){
  closeDrop();
  if(S.panel !== 'settings') S.backRoute = curRoute() === '/settings' ? (S.mode === 'favs' ? '/saved' : S.mode === 'user' && S.user ? userRoute(S.user.name) : '/explore') : curRoute();
  go('/settings');
  S.panel = 'settings'; markSel(); openPanel();
  $('#iTitle').textContent = 'Settings';
  $('#iNav').classList.add('hide');
  const dark = root.dataset.theme === 'dark';
  $('#iScroll').scrollTop = 0;
  $('#iScroll').innerHTML = `<div class="ibody">
    <div class="sec" style="border-top:0"><div class="st">Appearance</div>
      <button class="row rp" id="setTheme">${ic('moon')}<div class="rb"><div class="t">Night mode</div></div><span class="sw ${dark ? 'on' : ''}" data-theme-sw></span></button>
      <button class="row rp" id="setCalm">${ic('motion')}<div class="rb"><div class="t">Turn off animations</div><div class="s">Animations play even when they’re off in Windows</div></div><span class="sw ${reduced ? 'on' : ''}" id="swCalm"></span></button>
      <div class="row nh">${ic('size')}<div class="rb"><div class="lab"><span>Outfit card size</span><b id="szV">${S.size}px</b></div><input type="range" id="szR" min="140" max="300" step="10" value="${S.size}" aria-label="Outfit card size"></div></div>
      <div class="row nh">${ic('palette')}<div class="rb"><div class="t">Outfit background</div><div class="bgpick">${BGS.map(([k, c]) => `<button data-bg="${k}" class="${S.bg === k ? 'on' : ''}" style="background:${c}" aria-label="${k} background"></button>`).join('')}</div></div></div>
    </div>
    <div class="sec"><div class="st">Connection</div>
      <div class="row nh">${ic('wifi')}<div class="rb"><div class="t" id="setNet"><span class="dot ${NET.ok ? 'ok' : NET.ok === false ? 'bad' : ''}"></span>${NET.ok ? 'Connected via ' + esc(NET.name) : NET.ok === false ? 'No connection right now' : 'Not connected yet'}</div><div class="s">Roblox doesn’t let other websites read its API directly, so requests go through a proxy: RoProxy first, AllOrigins as a slower backup.</div></div></div>
      <div class="field"><label for="proxyIn">Your own proxy (optional)</label><input id="proxyIn" placeholder="https://my-proxy.workers.dev/{sub}{path}" spellcheck="false" value="${esc(store.get('proxy', ''))}"></div>
      <div class="brow"><button class="btnp rp" id="pxSave">Save</button><button class="btng rp" id="pxReset">Use default</button><button class="btng rp" id="pxTest">Test connection</button></div>
      <div class="hint" id="pxMsg" style="min-height:44px"></div>
      <details class="wk"><summary class="row rp">${ic('code')}<div class="rb"><div class="t">Cloudflare Worker code</div><div class="s">Free, takes about two minutes to set up</div></div></summary>
        <pre class="code" id="workerCode"></pre>
        <div class="brow"><button class="btng rp" id="copyWorker">${ic('copy')}Copy code</button></div>
        <div class="hint">Create a Worker on Cloudflare, paste this code, deploy, then put <b>https://your-name.workers.dev/{sub}{path}</b> in the field above.</div>
      </details>
    </div>
    <div class="sec" id="about"><div class="st">About</div>
      <div class="about">${mascot('wave')}Outfit Loader shows every outfit a Roblox account has saved, using Roblox’s public API. Your saved outfits, recent accounts and settings stay in this browser only.<br><br>Unofficial fan-made tool. Not affiliated with, endorsed by or connected to Roblox Corporation.<br><br>Shortcuts: <b>/</b> search · <b>← →</b> previous or next outfit · <b>Esc</b> close · double-click an outfit to save it.</div></div></div>`;
  $('#workerCode').textContent = $('#workerSrc').textContent;
  if(section === 'about') setTimeout(() => $('#about').scrollIntoView({behavior: reduced ? 'auto' : 'smooth'}), 420);
  $('#setTheme').addEventListener('click', e => toggleTheme(e.clientX, e.clientY));
  $('#setCalm').addEventListener('click', () => { reduced = !reduced; store.set('calm', reduced); root.classList.toggle('calm', reduced); $('#swCalm').classList.toggle('on', reduced); toast(reduced ? 'Animations turned off' : 'Animations turned on', 'check'); });
  $('#szR').addEventListener('input', e => { S.size = +e.target.value; store.set('size', S.size); root.style.setProperty('--cw', S.size + 'px'); $('#szV').textContent = S.size + 'px'; });
  $('#pxSave').addEventListener('click', () => {
    const v = $('#proxyIn').value.trim();
    if(v && !(/^https:\/\//.test(v) && v.includes('{sub}') && v.includes('{path}'))){ $('#pxMsg').textContent = 'The address must start with https:// and contain both {sub} and {path}.'; return; }
    store.set('proxy', v); pref = 0; tuneGate();
    $('#pxMsg').textContent = v ? 'Saved. Your proxy will be tried first.' : 'Saved. Using the default proxies.';
  });
  $('#pxReset').addEventListener('click', () => { store.set('proxy', ''); $('#proxyIn').value = ''; pref = 0; tuneGate(); $('#pxMsg').textContent = 'Back to the default proxies.'; });
  $('#pxTest').addEventListener('click', async () => {
    $('#pxMsg').innerHTML = '<span class="spin sm"></span>';
    const t = performance.now();
    try{ await rb('users', '/v1/users/156'); $('#pxMsg').textContent = `Works. ${NET.name} answered in ${Math.round(performance.now() - t)} ms.`; }
    catch(e){ $('#pxMsg').textContent = 'Not working: ' + e.message; }
  });
  $('#copyWorker').addEventListener('click', () => copy($('#workerSrc').textContent, 'Worker code copied'));
}
function setBg(k){
  S.bg = k; store.set('bg2', k); root.dataset.bg = k;
  $$('.bgpick button').forEach(b => b.classList.toggle('on', b.dataset.bg === k));
}

/* ================= global events ================= */
document.addEventListener('click', e => {
  const t = e.target;
  if(t.closest('#pop') || t.closest('#viewer')) return;
  const rm = t.closest('[data-rm]');
  if(rm){ e.stopPropagation(); removeRecent(rm.dataset.rm); return; }
  if(t.closest('[data-clear-recent]')){ recents = []; saveRecents(); renderSearch(); renderPeers(); toast('Recent accounts cleared', 'trash'); return; }
  const op = t.closest('[data-open]');
  if(op){ e.preventDefault(); openUser(op.dataset.open); return; }
  const fv = t.closest('[data-fav]');
  if(fv){ e.stopPropagation(); toggleFav(fv.dataset.fav, fv.closest('.msg') ? fv.closest('.msg').querySelector('.ph') : null); return; }
  const cp = t.closest('[data-copy]');
  if(cp){ copy(cp.dataset.copy, cp.dataset.msg || 'Copied to clipboard'); return; }
  const vw = t.closest('[data-viewer]');
  if(vw){ openOutfitViewer(vw.dataset.viewer, vw); return; }
  const vu = t.closest('[data-viewer-user]');
  if(vu && S.user){ openViewer(S.user.body || S.user.head, vu, true); return; }
  const fp = t.closest('#oFig rect[data-p]');
  if(fp){ const r = document.querySelector(`.swr[data-p="${fp.dataset.p}"]`); r && r.click(); return; }
  const m = t.closest('.msg[data-id]');
  if(m){ openOutfit(m.dataset.id, null, m.querySelector('.ph')); return; }
  const tb = t.closest('[data-tab]');
  if(tb){ setTab(tb.dataset.tab); if(S.panel === 'user') closePanel(); if(tb.classList.contains('stat') || tb.classList.contains('row')) setTimeout(() => $('#bar').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'}), 60); return; }
  const dd = t.closest('[data-do]');
  if(dd){ doAction(dd.dataset.do); return; }
  const bg = t.closest('.bgpick [data-bg]');
  if(bg){ setBg(bg.dataset.bg); return; }
  const ac = t.closest('[data-act]');
  if(ac && ac.dataset.act === 'uinfo'){ showUserInfo(); return; }
  if(ac && ac.dataset.act === 'opencur'){ openCurrent($('#cImg')); return; }
  if(ac && ac.dataset.act === 'groups'){ openGroups(); return; }
  if(ac && ac.dataset.act === 'clearfavs'){
    const r = ac.getBoundingClientRect();
    showPop([{head:true, label:`Remove all ${pl(favs.length, 'saved outfit')}?`}, {icon:'trash', label:'Yes, clear saved outfits', danger:true, act:() => { favs = []; store.set('favs', favs); updateFavBadge(); drawFavProf(); renderFeed('up'); toast('Saved outfits cleared', 'trash'); }}, {icon:'close', label:'Keep them'}], r.right, r.bottom + 8, true);
    return;
  }
});
document.addEventListener('dblclick', e => {
  const m = e.target.closest('.msg[data-id]');
  if(!m || e.target.closest('button')) return;
  e.preventDefault();
  const id = m.dataset.id;
  if(!LIKE.mine.has(id)) toggleLike(id, m.querySelector('.ph')); else burst(m.querySelector('.ph'));
});
document.addEventListener('contextmenu', e => {
  const m = e.target.closest('.msg[data-id]'), c = e.target.closest('[data-recent]');
  if(m){
    e.preventDefault();
    const id = m.dataset.id, o = findOutfit(id);
    showPop([
      {icon:'info', label:'Open details', act:() => openOutfit(id)},
      {icon:'eye', label:'View full size', act:() => openOutfitViewer(id, m.querySelector('.ph'))},
      {icon:'heart', label:isFav(id) ? 'Remove from saved' : 'Save outfit', act:() => toggleFav(id, m.querySelector('.ph'))},
      {icon:'dl', label:'Download PNG', act:() => o && o.img ? download(o.img, safeName(o.name) + '.png') : toast('This outfit has no preview', 'info')},
      {icon:'copy', label:'Copy outfit ID', act:() => copy(id, 'Outfit ID copied')}
    ], e.clientX, e.clientY);
  } else if(c){
    e.preventDefault();
    const n = c.dataset.recent;
    showPop([
      {icon:'user', label:'Open', act:() => openUser(n)},
      {icon:'link', label:'Copy link', act:() => copy(linkTo(n), 'Link copied')},
      '-',
      {icon:'trash', label:'Remove from recent', danger:true, act:() => removeRecent(n)}
    ], e.clientX, e.clientY);
  }
});
document.addEventListener('keydown', e => {
  const typingNow = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if(e.key === 'Escape'){
    if(closeViewer()) return;
    if(popOpen()){ hidePop(); return; }
    if(dropOpen()){ closeDrop(); sq.blur(); return; }
    if(closePanel()) return;
    clearFilter();
    return;
  }
  if(V.on){ if(e.key === 'ArrowRight') vNav(1); else if(e.key === 'ArrowLeft') vNav(-1); return; }
  if(typingNow) return;
  if(e.key === '/'){ e.preventDefault(); sq.focus(); return; }
  if(S.panel === 'outfit' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')){ e.preventDefault(); navOutfit(e.key === 'ArrowRight' ? 1 : -1); return; }
  if(e.key === 'Enter' && document.activeElement.matches('.msg[data-id]')) openOutfit(document.activeElement.dataset.id);
});

/* ================= the big search: the same list as the top one ================= */
{
  const hq = $('#hq'), hd = $('#hdrop');
  hq.addEventListener('input', () => { renderSearch('hero'); hd.classList.toggle('on', !!hq.value.trim()); });
  hq.addEventListener('focus', () => { if(hq.value.trim()){ renderSearch('hero'); hd.classList.add('on'); } });
  hq.addEventListener('blur', () => setTimeout(() => { if(document.activeElement !== hq) hd.classList.remove('on'); }, 180));
  hq.addEventListener('keydown', e => { if(e.key === 'Escape'){ hd.classList.remove('on'); hq.blur(); } });
  hd.addEventListener('mousedown', e => e.preventDefault());
  hd.addEventListener('click', e => { if(e.target.closest('[data-open]')){ hd.classList.remove('on'); hq.value = ''; hq.blur(); } });
}
// the mode buttons keep the box focused and redraw its list
document.addEventListener('mousedown', e => { if(e.target.closest && e.target.closest('[data-smode]')) e.preventDefault(); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-smode]');
  if(!b) return;
  e.stopPropagation(); e.preventDefault();
  SMODE = b.dataset.smode; store.set('smode', SMODE);
  const src = b.dataset.src;
  renderSearch(src);
  const inp = src === 'hero' ? $('#hq') : sq;
  if(SR.items.length) fillHeads($(src === 'hero' ? '#hdrop' : '#sdrop'), srPick(SR.items, inp.value.trim()));
  inp.placeholder = src === 'hero' ? (SMODE === 'dn' ? 'Search a display name' : SMODE === 'user' ? 'Search a username' : 'Search a username or display name') : inp.placeholder;
  inp.focus();
}, true);

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-results]');
  if(!b) return;
  e.stopPropagation(); e.preventDefault();
  closeDrop(); sq.blur(); $('#hdrop').classList.remove('on'); $('#hq').value = '';
  openResults(b.dataset.results);
}, true);
