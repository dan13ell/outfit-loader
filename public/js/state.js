/* ================= state ================= */
const S = {
  mode:'empty', user:null, tab:'saved', lists:{}, det:{}, cat:{}, detRun:{},
  q:'', sort:store.get('sort', 'def'), size:store.get('size', 190), bg:store.get('bg2', 'soft'),
  view:[], curId:null, panel:null, token:0, busy:{}, wa:0
};
let favs = store.get('favs', []);
const isFav = id => favs.some(f => String(f.id) === String(id));
let recents = store.get('recent2', null);
if(!Array.isArray(recents)){ recents = (store.get('recent', []) || []).map(r => ({name:r.name, dn:r.dn || r.name})); store.set('recent2', recents); }
const saveRecents = () => store.set('recent2', recents);
function upsertRecent(patch){
  let r = recents.find(x => x.name.toLowerCase() === patch.name.toLowerCase());
  if(!r){ r = {name:patch.name}; recents.unshift(r); }
  Object.assign(r, patch);
  if(patch.ts){ recents = [r, ...recents.filter(x => x !== r)]; }
  recents = recents.slice(0, 40);
  saveRecents();
}

/* ================= theme ================= */
function applyTheme(t){
  root.dataset.theme = t;
  $('meta[name=theme-color]').setAttribute('content', t === 'dark' ? '#0a0b0d' : '#f4f6f9');
  const tb = document.getElementById('themeBtn'); if(tb && typeof ic === 'function') tb.innerHTML = ic(t === 'dark' ? 'sun' : 'moon');
}
applyTheme(store.get('theme', null) || 'dark');
root.dataset.bg = S.bg;
root.style.setProperty('--cw', S.size + 'px');
function toggleTheme(x = innerWidth / 2, y = 0){
  const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
  store.set('theme', t);
  const go = () => { applyTheme(t); $$('.sw[data-theme-sw]').forEach(s => s.classList.toggle('on', t === 'dark')); };
  if(!document.startViewTransition || reduced || root.classList.contains('vt-page')){ go(); return; }
  root.classList.add('vt-theme');
  const tr = document.startViewTransition(go);
  tr.finished.catch(() => {}).finally(() => root.classList.remove('vt-theme'));
  tr.ready.then(() => {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`]}, {duration:650, easing:'cubic-bezier(.4,0,.2,1)', pseudoElement:'::view-transition-new(root)'});
  }).catch(() => {});
}

/* ================= ripple ================= */
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('.rp');
  if(!el || reduced || e.button !== 0) return;
  const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  el.append(s);
  s.addEventListener('animationend', () => s.remove());
});

/* ================= popover menus ================= */
let popItems = [];
function showPop(items, x, y, alignRight, up){
  const p = $('#pop');
  popItems = items;
  p.innerHTML = items.map((it, i) => it === '-' ? '<div class="msep"></div>' : it.head ? `<div class="mlab">${esc(it.label)}</div>` :
    `<button class="mi rp ${it.danger ? 'danger' : ''}" data-i="${i}" role="menuitem" style="animation-delay:${i * 16}ms">${ic(it.icon || 'none')}<span class="mx">${esc(it.label)}</span>${it.sw != null ? `<span class="sw ${it.sw ? 'on' : ''}" ${it.themeSw ? 'data-theme-sw' : ''}></span>` : ''}${it.check ? ic('check', 'ck') : ''}</button>`).join('');
  p.classList.remove('on'); p.style.display = 'block';
  const w = p.offsetWidth, h = p.offsetHeight;
  let L = alignRight ? x - w : x, T = up ? y - h : y;
  L = Math.max(8, Math.min(L, innerWidth - w - 8));
  if(T + h > innerHeight - 8) T = Math.max(8, y - h);
  if(T < 8) T = 8;
  p.style.left = L + 'px'; p.style.top = T + 'px';
  p.style.transformOrigin = `${x - L}px ${y - T}px`;
  requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('on')));
}
function hidePop(){ const p = $('#pop'); if(!p.classList.contains('on')) return; p.classList.remove('on'); setTimeout(() => { if(!p.classList.contains('on')) p.style.display = 'none'; }, 220); }
const popOpen = () => $('#pop').classList.contains('on');
$('#pop').addEventListener('click', e => {
  const b = e.target.closest('.mi'); if(!b) return;
  const it = popItems[+b.dataset.i];
  if(it.keep){ it.act(e, b); return; }
  hidePop();
  it.act && setTimeout(() => it.act(e, b), 60);
});
document.addEventListener('pointerdown', e => { if(!e.target.closest('#pop') && !e.target.closest('[data-pop]')) hidePop(); }, true);
