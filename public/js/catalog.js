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
  {k:'best', label:'Bestselling', q:'SortType=2&SortAggregation=3'},
  {k:'rel', label:'Recommended', q:'SortType=0'},
  {k:'fav', label:'Most favorited', q:'SortType=1&SortAggregation=5'},
  {k:'new', label:'Newest', q:'SortType=3'},
  {k:'low', label:'Price: low to high', q:'SortType=4'},
  {k:'high', label:'Price: high to low', q:'SortType=5'}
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
    <label class="csort">${ic('sort')}<select id="catSort" aria-label="Sort">${CSORTS.map(s => `<option value="${s.k}" ${s.k === CAT.sort ? 'selected' : ''}>${s.label}</option>`).join('')}</select></label>
    <button class="ctab cfree rp ${CAT.free ? 'on' : ''}" data-cfree aria-pressed="${CAT.free}">${CAT.free ? 'Free items shown' : 'Show free items'}</button>`;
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
async function openCatItem(key){
  key = String(key);
  const bundle = key[0] === 'b', id = key.replace(/^b/, '');
  S.token++; S.mode = 'catalog'; S.user = null;
  closeDrop();
  vt(() => { showView('catalog'); $('#catList').classList.add('hide'); $('#catItem').classList.remove('hide'); });
  go('/catalog/' + key);
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
  const it = CAT.map[key];
  CAT.item = {key, id, bundle, name: it ? it.name : 'Item', it};
  CAT.posts = []; CAT.pnext = 0; S.view = CAT.posts; CAT.ptok++;
  drawCatHead();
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
  reveal(grid); observeLikes(grid);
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
  if(t.closest('[data-cfree]')){ e.stopPropagation(); CAT.free = !CAT.free; drawCtabs(); loadCat(true); return; }
  if(t.closest('[data-cmore]')){ e.stopPropagation(); loadCat(false); return; }
  if(t.closest('[data-cpmore]')){ e.stopPropagation(); loadCatPosts(); }
}, true);
document.addEventListener('change', e => { if(e.target.id === 'catSort'){ CAT.sort = e.target.value; loadCat(true); } });
document.addEventListener('submit', e => { if(e.target.id === 'catSearch'){ e.preventDefault(); CAT.kw = $('#catKw').value.trim().slice(0, 50); $('#catKw').blur(); loadCat(true); } });
