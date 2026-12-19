/* ================= catalog: Roblox's own marketplace, and the looks with each item ================= */
// The lists come straight from the Roblox catalog (through this site's proxy, which keeps them for an hour,
// so everyone shares the same answers). Clicking an item shows the looks in Explore that wear it.
const CCATS = [
  {k:'acc', label:'Accessories', q:'Category=11'},
  {k:'cloth', label:'Clothing', q:'Category=3'},
  {k:'hair', label:'Hair', q:'Category=11&Keyword=hair'},
  {k:'hats', label:'Hats', q:'Category=11&Keyword=hat'},
  {k:'face', label:'Faces', q:'Category=11&Keyword=face'},
  {k:'shoes', label:'Shoes', q:'Category=3&Keyword=shoes'},
  {k:'body', label:'Heads & bodies', q:'Category=4'},
  {k:'anim', label:'Animations', q:'Category=12'},
  // everything at once is mostly emotes, so it comes last
  {k:'all', label:'Everything', q:'Category=1'}
];
const CSORTS = [
  {k:'best', label:'Bestselling', d:'Sold the most this week', i:'flame', c:'#ff7a45', q:'SortType=2&SortAggregation=3'},
  {k:'rel', label:'Recommended', d:'What Roblox picks first', i:'star', c:'#f5c542', q:'SortType=0'},
  {k:'fav', label:'Most favorited', d:'Loved by the most players', i:'heart', c:'#ff4d6d', q:'SortType=1&SortAggregation=5'},
  {k:'new', label:'Newest', d:'Just came out', i:'clock', c:'#4fd1c5', q:'SortType=3'},
  {k:'low', label:'Price: low to high', d:'Cheapest first', i:'pup', c:'#5bd18b', q:'SortType=4'},
  {k:'high', label:'Price: high to low', d:'Priciest first', i:'pdown', c:'#9a7bff', q:'SortType=5'}
];
const CAT = {cat:'acc', sort:'best', kw:'', free:false, cursor:'', more:true, busy:false, tok:0, map:{}, shown:0, item:null, posts:[], pnext:0, pbusy:false, ptok:0};

function openCatalog(){
  S.token++; S.mode = 'catalog'; S.user = null; S.view = [];
  closeDrop();
  vt(() => { showView('catalog'); $('#catList').classList.remove('hide'); $('#catItem').classList.add('hide'); });
  go('/catalog'); document.title = 'Catalog · Outfit Loader';
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
  drawCtabs();
  if(!CAT.shown) loadCat(true);
}
function drawCtabs(){
  $('#ctabs').innerHTML = CCATS.map(t => `<button class="ctab rp ${t.k === CAT.cat ? 'on' : ''}" data-ctab="${t.k}" role="tab" aria-selected="${t.k === CAT.cat}">${t.label}</button>`).join('');
  const bar = $('#ctools');
  if(bar) bar.innerHTML = `<form class="csearch" id="catSearch">${ic('search')}<input id="catKw" type="search" placeholder="Search the catalog" value="${esc(CAT.kw)}" autocomplete="off" enterkeyhint="search"></form>
    <div class="csortw">${sortBtn()}</div>
    <button class="ctab cfree rp ${CAT.free ? 'on' : ''}" data-cfree aria-pressed="${CAT.free}">${CAT.free ? 'Free items shown' : 'Show free items'}</button>`;
}
function sortBtn(){
  const s = CSORTS.find(x => x.k === CAT.sort);
  return `<button class="csortb rp" id="catSortB" aria-haspopup="listbox" aria-expanded="false" style="--sc:${s.c}"><span class="csi">${ic(s.i)}</span><span class="csl"><small>Sort by</small><b>${s.label}</b></span>${ic('chevD', 'csc')}</button>`;
}
function openSortMenu(){
  closeSortMenu();
  const w = $('.csortw'); if(!w) return;
  w.insertAdjacentHTML('beforeend', `<div class="cmenu" role="listbox">${CSORTS.map((s, i) => `<button class="cmo rp ${s.k === CAT.sort ? 'on' : ''}" data-csort="${s.k}" role="option" aria-selected="${s.k === CAT.sort}" style="--sc:${s.c};--i:${i}"><span class="csi">${ic(s.i)}</span><span><b>${s.label}</b><small>${s.d}</small></span>${s.k === CAT.sort ? ic('check', 'cmk') : ''}</button>`).join('')}</div>`);
  $('#catSortB').setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => { const m = $('.cmenu'); if(m) m.classList.add('open'); });
}
function closeSortMenu(){
  const m = $('.cmenu'); if(!m) return;
  const b = $('#catSortB'); if(b) b.setAttribute('aria-expanded', 'false');
  m.classList.remove('open'); m.classList.add('closing'); setTimeout(() => m.remove(), reduced ? 0 : 180);
}
function catPrice(it){
  const lim = (it.itemRestrictions || []).some(r => /Limited|Collectible/.test(r)) && it.lowestResalePrice > 0;
  if(lim) return {txt:`R$ ${fmt(it.lowestResalePrice)}`, cls:'lim'};
  if(it.priceStatus === 'Free' || it.price === 0) return {txt:'Free', cls:''};
  if(it.priceStatus === 'Off Sale' || it.price == null) return {txt:'Off sale', cls:'off'};
  return {txt:`R$ ${fmt(it.lowestPrice || it.price)}`, cls:''};
}
const catKey = it => (it.itemType === 'Bundle' ? 'b' : '') + it.id;
function catTile(it, i){
  const k = catKey(it), p = catPrice(it);
  return `<button class="ctile" data-citem="${esc(k)}" style="--d:${(i % 30) * 25}ms" title="${esc(it.name)}">
    ${it.itemType === 'Bundle' ? '<span class="crank cb">Bundle</span>' : ''}
    <div class="cimg" data-cpic="${esc(k)}"><div class="sk"></div></div>
    <div class="cname">${esc(it.name)}</div>
    <div class="cby">by ${esc(it.creatorName || 'Roblox')}${it.creatorHasVerifiedBadge ? VER : ''}</div>
    <div class="cmeta"><b class="cpr ${p.cls}">${p.txt}</b><span>${it.favoriteCount ? '♥ ' + fmtShort(it.favoriteCount) : ''}</span></div></button>`;
}
function catQuery(){
  const c = CCATS.find(x => x.k === CAT.cat), s = CSORTS.find(x => x.k === CAT.sort);
  let q = `${c.q}&${s.q}&Limit=30&salesTypeFilter=1`;
  if(CAT.kw) q = q.replace(/&?Keyword=[^&]*/, '') + '&Keyword=' + encodeURIComponent(CAT.kw);
  if(!CAT.free) q += '&MinPrice=1';
  if(CAT.cursor) q += '&Cursor=' + encodeURIComponent(CAT.cursor);
  return '/v1/search/items/details?' + q;
}
async function loadCat(reset){
  if(CAT.busy || (!reset && !CAT.more)) return;
  if(reset){
    CAT.tok++; CAT.cursor = ''; CAT.more = true; CAT.shown = 0;
    $('#cgrid').innerHTML = Array.from({length:12}, (_, i) => `<div class="ctile skc" style="--d:${i * 30}ms"><div class="cimg"><div class="sk"></div></div><div class="skl" style="width:70%"></div></div>`).join('');
    $('#cmore').innerHTML = '';
  }
  CAT.busy = true;
  const tok = CAT.tok;
  let got = null;
  try{ got = await rb('catalog', catQuery()); }catch{}
  CAT.busy = false;
  if(tok !== CAT.tok || S.mode !== 'catalog') return;
  $$('#cgrid .skc').forEach(x => x.remove());
  if(!got){ $('#cmore').innerHTML = `<div class="fend">The Roblox catalog didn’t answer.&nbsp;<button class="lnk" data-cmore>Try again</button></div>`; return; }
  const seen = new Set($$('#cgrid [data-citem]').map(x => x.dataset.citem));
  const list = (got.data || []).filter(it => it && it.id && !seen.has(catKey(it)));
  for(const it of list) CAT.map[catKey(it)] = it;
  CAT.cursor = got.nextPageCursor || ''; CAT.more = !!got.nextPageCursor;
  $('#cgrid').insertAdjacentHTML('beforeend', list.map((it, i) => catTile(it, CAT.shown + i)).join(''));
  CAT.shown += list.length;
  if(!CAT.shown) $('#cgrid').innerHTML = `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>Nothing found</h3><p>Try another word or category.</p></div>`;
  $('#cmore').innerHTML = CAT.more ? '<div class="spin-row"><span class="spin"></span></div>' : '';
  // pictures: items and bundles are asked for separately, 100 at a time
  const as = list.filter(it => it.itemType !== 'Bundle').map(it => String(it.id)), bs = list.filter(it => it.itemType === 'Bundle').map(it => String(it.id));
  const paint = (r, pre) => { for(const id in r){ const el = document.querySelector(`[data-cpic="${pre}${CSS.escape(id)}"]`); if(el) el.innerHTML = r[id] ? `<img src="${esc(r[id])}" alt="" loading="lazy">` : ic('none'); } };
  if(as.length) thumbs('asset', as, '150x150').then(r => paint(r, '')).catch(() => {});
  if(bs.length) thumbs('bundle', bs, '150x150').then(r => paint(r, 'b')).catch(() => {});
}

/* ---------- one item ---------- */
async function openCatItem(key, hint){
  key = String(key);
  const bundle = key[0] === 'b', id = key.replace(/^b/, '');
  S.token++; S.mode = 'catalog'; S.user = null;
  closeDrop();
  vt(() => { showView('catalog'); $('#catList').classList.add('hide'); $('#catItem').classList.remove('hide'); });
  go('/catalog/' + key);
  scrollTo({top:0, behavior: reduced || (hint && hint.from) ? 'auto' : 'smooth'});
  const it = CAT.map[key];
  CAT.item = {key, id, bundle, name: it ? it.name : (hint && hint.name) || 'Item', it, big: hint && hint.img || undefined};
  CAT.posts = []; CAT.pnext = 0; S.view = CAT.posts; CAT.ptok++;
  drawCatHead();
  if(hint && hint.from && hint.img) flyToCat(hint.from, hint.img);
  $('#cfeed').innerHTML = feedSkeletonCards(6); $('#cfmore').innerHTML = '';
  thumbs(bundle ? 'bundle' : 'asset', [id], '420x420').then(r => { if(CAT.item.key === key && r[id]){ CAT.item.big = r[id]; drawCatHead(); } }).catch(() => {});
  // opened from a link: the details come from Roblox
  if(!it){
    try{
      if(bundle){ const b = await rb('catalog', `/v1/bundles/${id}/details`); if(b && CAT.item.key === key){ CAT.item.it = {id, itemType:'Bundle', name:b.name, creatorName:b.creator && b.creator.name, price:b.product && b.product.priceInRobux, priceStatus:b.product && b.product.isFree ? 'Free' : (b.product && !b.product.isForSale ? 'Off Sale' : ''), bundledItems:(b.items || []).map(x => ({id:x.id, type:x.type, name:x.name}))}; CAT.item.name = b.name; } }
      else { const c = await getCat(id, false); if(c && CAT.item.key === key){ const p = priceOf(c, c.assetType); CAT.item.it = {id, itemType:'Asset', name:c.name, creatorName:c.creator, assetType:c.assetType, ptxt:p}; CAT.item.name = c.name || 'Item'; } }
    }catch{}
    if(CAT.item.key === key) drawCatHead();
  }
  loadCatPosts();
}
function drawCatHead(){
  const c = CAT.item, it = c.it || {}, img = c.big;
  document.title = `${c.name} · Catalog · Outfit Loader`;
  const p = it.ptxt || (it.id ? catPrice(it) : null);
  const kind = c.bundle ? 'Bundle' : (AT[it.assetType] || 'Item');
  $('#cihead').innerHTML = `
    <button class="cback rp" data-nav="catalog">${ic('chevL')}Catalog</button>
    <div class="cihero">
      <div class="ciimg">${img ? `<img src="${esc(img)}" alt="">` : '<div class="sk"></div>'}</div>
      <div class="citext">
        <span class="hbadge">${esc(kind)}</span>
        <h1>${esc(c.name)}</h1>
        ${it.creatorName ? `<div class="ciby">by ${esc(it.creatorName)}${it.creatorHasVerifiedBadge ? VER : ''}</div>` : ''}
        <div class="cifacts">
          <div><b class="${p ? p.cls : ''}">${p ? esc(p.txt) : '…'}</b><span>price</span></div>
          ${it.favoriteCount ? `<div><b>${fmtShort(it.favoriteCount)}</b><span>favorites</span></div>` : ''}
          <div><b id="ciLooks">…</b><span>looks in Explore</span></div>
        </div>
        <a class="btnp rp" href="https://www.roblox.com/${c.bundle ? 'bundles' : 'catalog'}/${esc(c.id)}" target="_blank" rel="noopener">${ic('ext')}Open on Roblox</a>
      </div>
    </div>
    <h2 class="cititle">Looks with this ${c.bundle ? 'bundle' : 'item'}</h2>`;
}
// which item to look for in the feed: the item itself, or the most telling part of a bundle
function lookFor(){
  const c = CAT.item;
  if(!c.bundle) return c.id;
  const parts = ((c.it && c.it.bundledItems) || []).filter(x => x.type === 'Asset');
  const pick = parts.find(x => x.assetType === 79) || parts.find(x => [70, 71].includes(x.assetType)) || parts.find(x => ![27, 28, 29, 30, 31, 78].includes(x.assetType)) || parts[0];
  return pick ? String(pick.id) : null;
}
async function loadCatPosts(){
  if(CAT.pbusy || CAT.pnext === null) return;
  const aid = lookFor();
  if(!FAPI || !aid){ $$('#cfeed .skc').forEach(x => x.remove()); noLooks(); return; }
  CAT.pbusy = true;
  const tok = CAT.ptok;
  let got = null;
  try{ const r = await fetch(`/api/feed?item=${encodeURIComponent(aid)}&offset=${CAT.pnext}&limit=20`); if(r.ok) got = await r.json(); }catch{}
  CAT.pbusy = false;
  if(tok !== CAT.ptok || S.mode !== 'catalog') return;
  $$('#cfeed .skc').forEach(x => x.remove());
  if(!got){ $('#cfmore').innerHTML = `<div class="fend">The looks didn’t load.&nbsp;<button class="lnk" data-cpmore>Try again</button></div>`; return; }
  const list = (got.posts || []).filter(p => !CAT.posts.some(x => x.id === p.id)).map(p => {
    const o = {...p, id:String(p.id), name:p.name || `${p.dn || p.user}’s look`};
    if(p.avatar) S.det[o.id] = p.avatar;
    delete o.avatar; LIKE.c[o.id] = p.likes || 0;
    return o;
  });
  const base = CAT.posts.length;
  CAT.posts.push(...list); CAT.pnext = got.next;
  const grid = $('#cfeed');
  grid.insertAdjacentHTML('beforeend', list.map((o, i) => postHtml(o, base + i)).join(''));
  reveal(grid); observeLikes(grid); syncMine(list.map(o => o.id));
  const n = $('#ciLooks'); if(n) n.textContent = CAT.pnext === null ? fmt(CAT.posts.length) : fmt(CAT.posts.length) + '+';
  if(!CAT.posts.length) noLooks();
  $('#cfmore').innerHTML = CAT.pnext !== null ? '<div class="spin-row"><span class="spin"></span></div>' : '';
}
function noLooks(){
  const n = $('#ciLooks'); if(n) n.textContent = '0';
  $('#cfeed').innerHTML = `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>No looks with it yet</h3><p>Nobody in Explore wears this right now. Explore keeps growing all the time, so check back later.</p></div>`;
}
const catMoreIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  if(!es.some(e => e.isIntersecting) || S.mode !== 'catalog') return;
  if(!$('#catItem').classList.contains('hide')) loadCatPosts(); else loadCat(false);
}, {rootMargin:'700px'}) : null;
if(catMoreIO){ catMoreIO.observe($('#cmore')); catMoreIO.observe($('#cfmore')); }

document.addEventListener('click', e => {
  const t = e.target;
  const tb = t.closest('[data-ctab]');
  if(tb){ e.stopPropagation(); if(tb.dataset.ctab !== CAT.cat){ CAT.cat = tb.dataset.ctab; drawCtabs(); loadCat(true); } return; }
  const ci = t.closest('[data-citem]');
  if(ci){ e.stopPropagation(); e.preventDefault(); openCatItem(ci.dataset.citem); return; }
  if(t.closest('#catSortB')){ e.stopPropagation(); $('.cmenu.open') ? closeSortMenu() : openSortMenu(); return; }
  const so = t.closest('[data-csort]');
  if(so){ e.stopPropagation(); const k = so.dataset.csort; closeSortMenu(); if(k !== CAT.sort){ CAT.sort = k; $('.csortw').innerHTML = sortBtn(); const b = $('#catSortB'); if(b && !reduced) b.animate([{transform:'scale(.94)'}, {transform:'scale(1.04)'}, {transform:'none'}], {duration:380, easing:'cubic-bezier(.3,1.6,.5,1)'}); loadCat(true); } return; }
  if($('.cmenu') && !t.closest('.cmenu')) closeSortMenu();
  if(t.closest('[data-cfree]')){ e.stopPropagation(); CAT.free = !CAT.free; drawCtabs(); loadCat(true); return; }
  if(t.closest('[data-cmore]')){ e.stopPropagation(); loadCat(false); return; }
  if(t.closest('[data-cpmore]')){ e.stopPropagation(); loadCatPosts(); }
}, true);
document.addEventListener('keydown', e => { if(e.key === 'Escape' && $('.cmenu')) closeSortMenu(); });
document.addEventListener('submit', e => { if(e.target.id === 'catSearch'){ e.preventDefault(); CAT.kw = $('#catKw').value.trim().slice(0, 50); $('#catKw').blur(); loadCat(true); } });

// an item anywhere on the site (outfit details, Wearing now, Explore) opens its Catalog page here;
// Ctrl/Cmd/middle click still opens it in a new tab
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-cat]');
  if(!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); e.stopPropagation();
  const im = a.querySelector('img');
  const nm = a.getAttribute('title') || (a.querySelector('.nm') && a.querySelector('.nm').childNodes[0] && a.querySelector('.nm').childNodes[0].textContent) || '';
  if(S.panel) closePanel();
  closeViewer();
  openCatItem(a.dataset.cat, {name: nm.trim(), img: im && im.src, from: im ? im.getBoundingClientRect() : null});
}, true);
function flyToCat(from, src){
  if(reduced || !from.width) return;
  const f = document.createElement('img'); f.className = 'cfly'; f.src = src; f.alt = '';
  Object.assign(f.style, {left:from.left + 'px', top:from.top + 'px', width:from.width + 'px', height:from.height + 'px'});
  document.body.append(f);
  // the page swaps first, then the picture travels to the big image spot
  setTimeout(() => {
    const box = $('#catItem .ciimg'); const t = box && box.getBoundingClientRect();
    if(!t || !t.width){ f.remove(); return; }
    const inner = box.querySelector('img'); if(inner) inner.style.opacity = '0';
    const k = t.width / from.width;
    f.animate([{transform:'none', borderRadius:'10px'}, {transform:`translate(${t.left - from.left}px, ${t.top - from.top}px) scale(${k})`, borderRadius:`${20 / k}px`}],
      {duration:560, easing:'cubic-bezier(.2,.8,.2,1)', fill:'forwards'}).onfinish = () => {
        const im = box.querySelector('img'); if(im){ im.style.opacity = ''; im.animate([{opacity:.4}, {opacity:1}], {duration:200}); }
        f.animate([{opacity:1}, {opacity:0}], {duration:180}).onfinish = () => f.remove();
      };
  }, 60);
}
