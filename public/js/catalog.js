/* ================= catalog: the items players wear most, and the looks with each ================= */
const CTABS = [
  {k:'all', label:'All', t:'2,8,11,12,18,41,42,43,44,45,46,47,64,65,66,67,68,69,72'}, {k:'hats', label:'Hats', t:'8'}, {k:'hair', label:'Hair', t:'41'},
  {k:'face', label:'Face', t:'42,18'}, {k:'heads', label:'Heads', t:'79'}, {k:'neck', label:'Neck', t:'43'},
  {k:'back', label:'Back', t:'46'}, {k:'front', label:'Front', t:'45'}, {k:'shoulder', label:'Shoulder', t:'44'},
  {k:'waist', label:'Waist', t:'47'}, {k:'cloth', label:'Clothing', t:'2,11,12,64,65,66,67,68,69,72'}
];
const CAT = {tab:'all', items:[], next:0, busy:false, tok:0, item:null, posts:[], pnext:0, pbusy:false};

function openCatalog(){
  S.token++; S.mode = 'catalog'; S.user = null; S.view = [];
  closeDrop();
  vt(() => { showView('catalog'); $('#catList').classList.remove('hide'); $('#catItem').classList.add('hide'); });
  go('/catalog'); document.title = 'Catalog · Outfit Loader';
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
  drawCtabs();
  if(!FAPI){ $('#cgrid').innerHTML = `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>The catalog lives on the website</h3><p>Open Outfit Loader at its web address to see what players wear the most.</p></div>`; return; }
  if(!CAT.items.length) loadCat(true);
}
function drawCtabs(){
  $('#ctabs').innerHTML = CTABS.map(t => `<button class="ctab rp ${t.k === CAT.tab ? 'on' : ''}" data-ctab="${t.k}" role="tab" aria-selected="${t.k === CAT.tab}">${t.label}</button>`).join('') + `<span class="csp"></span><button class="ctab cfree rp ${CAT.free ? 'on' : ''}" data-cfree aria-pressed="${!!CAT.free}">${CAT.free ? 'Free items shown' : 'Show free items'}</button>`;
}
function catTile(it, i){
  return `<button class="ctile" data-citem="${esc(it.aid)}" style="--d:${(i % 20) * 30}ms" title="${esc(it.name)}">
    <span class="crank">#${i + 1}</span>
    <div class="cimg" data-cpic="${esc(it.aid)}">${it.img ? `<img src="${esc(it.img)}" alt="" loading="lazy">` : '<div class="sk"></div>'}</div>
    <div class="cname">${esc(it.name)}</div>
    <div class="cmeta"><span>${pl(it.n, 'player')}</span><b class="cpr" data-cpr="${esc(it.aid)}"></b></div></button>`;
}
async function loadCat(reset){
  if(CAT.busy || (!reset && CAT.next === null)) return;
  if(reset){ CAT.tok++; CAT.items = []; CAT.next = 0; $('#cgrid').innerHTML = Array.from({length:12}, (_, i) => `<div class="ctile skc" style="--d:${i * 30}ms"><div class="cimg"><div class="sk"></div></div><div class="skl" style="width:70%"></div></div>`).join(''); }
  CAT.busy = true;
  const tok = CAT.tok, tab = CTABS.find(t => t.k === CAT.tab);
  let got = null;
  try{ const r = await fetch(`/api/items?t=${tab.t}&offset=${CAT.next}&limit=40${CAT.free ? '&free=1' : ''}`); if(r.ok) got = await r.json(); }catch{}
  CAT.busy = false;
  if(tok !== CAT.tok || S.mode !== 'catalog') return;
  $$('#cgrid .skc').forEach(x => x.remove());
  if(!got){ $('#cmore').innerHTML = `<div class="fend">The catalog didn’t load.&nbsp;<button class="lnk" data-cmore>Try again</button></div>`; return; }
  const base = $$('#cgrid .ctile:not(.gone):not(.skc)').length, list = (got.items || []).filter(it => CAT.free || it.price == null || it.price > 0);
  CAT.items.push(...list); CAT.next = got.next;
  $('#cgrid').insertAdjacentHTML('beforeend', list.map((it, i) => catTile(it, base + i)).join(''));
  if(!CAT.items.length) $('#cgrid').innerHTML = `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>Nothing here yet</h3><p>New players are added to Explore every few minutes. Check back soon.</p></div>`;
  $('#cmore').innerHTML = CAT.next !== null ? '<div class="spin-row"><span class="spin"></span></div>' : '';
  $('#catStat').innerHTML = CAT.items.length ? `<b>${fmt(CAT.items.reduce((a, x) => a + x.n, 0))}</b><span>times worn, top ${pl(CAT.items.length, 'item')}</span>` : '';
  catPics(list);
}
// pictures the feed didn't have yet are fetched once and given back to the server for everyone
function catPics(list){
  const miss = list.filter(it => !it.img).map(it => it.aid);
  if(miss.length) thumbs('asset', miss, '150x150').then(r => {
    const keep = {};
    for(const id of miss){
      const el = document.querySelector(`[data-cpic="${CSS.escape(id)}"]`);
      if(r[id]){ keep[id] = r[id]; const it = CAT.items.find(x => x.aid === id); if(it) it.img = r[id]; }
      if(el) el.innerHTML = r[id] ? `<img src="${esc(r[id])}" alt="">` : ic('none');
    }
    if(Object.keys(keep).length) fetch('/api/item-pic', {method:'POST', body:JSON.stringify({pics:keep})}).catch(() => {});
  }).catch(() => {});
  // prices, a few at a time and only for tiles you can see
  list.forEach(it => { const el = document.querySelector(`[data-cpr="${CSS.escape(it.aid)}"]`); if(el && catIO) catIO.observe(el); });
}
const catIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for(const e of es){
    if(!e.isIntersecting) continue;
    catIO.unobserve(e.target);
    const el = e.target, id = el.dataset.cpr;
    getCat(id, true).then(c => {
      if(!c) return;
      const p = priceOf(c, 8);
      el.textContent = p.val ? p.txt.replace('from ', '') : p.txt === 'Free' ? 'Free' : '';
      el.className = 'cpr ' + p.cls;
      // heads are sold only inside bundles, so their own price says nothing
      const it = CAT.items.find(x => x.aid === id); if(it && it.type === 79) return;
      reportPrice(id, p.val);
      // a free or default item is not what anyone looks for here: it steps out of the list
      if(!p.val && !CAT.free){ const t = el.closest('.ctile'); if(t){ t.classList.add('gone'); setTimeout(() => { t.remove(); rerank(); }, reduced ? 0 : 380); } }
    }).catch(() => {});
  }
}, {rootMargin:'200px'}) : null;

const PRQ = {};
function reportPrice(id, v){
  PRQ[id] = Math.round(v || 0); clearTimeout(PRQ.t);
  PRQ.t = setTimeout(() => { const prices = {}; for(const k in PRQ) if(k !== 't'){ prices[k] = PRQ[k]; delete PRQ[k]; } if(FAPI) fetch('/api/item-pic', {method:'POST', body:JSON.stringify({prices})}).catch(() => {}); }, 1500);
}
function rerank(){
  const left = $$('#cgrid .ctile:not(.gone):not(.skc)');
  left.forEach((t, i) => { const r = t.querySelector('.crank'); if(r) r.textContent = '#' + (i + 1); });
  // the list keeps itself full when free items step out
  if(left.length < 16 && CAT.next !== null && S.mode === 'catalog') loadCat(false);
  else if(!left.length && CAT.next === null && !$('#cgrid .ecard')) $('#cgrid').innerHTML = `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>Only free items here so far</h3><p><button class="lnk" data-cfree>Show free items</button></p></div>`;
}
async function openCatItem(aid){
  S.token++; S.mode = 'catalog'; S.user = null;
  closeDrop();
  vt(() => { showView('catalog'); $('#catList').classList.add('hide'); $('#catItem').classList.remove('hide'); });
  go('/catalog/' + aid);
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
  const known = CAT.items.find(x => x.aid === aid);
  CAT.item = known || {aid, name:'Item', n:0};
  CAT.posts = []; CAT.pnext = 0; S.view = CAT.posts; CAT.ptok = (CAT.ptok || 0) + 1;
  drawCatHead();
  $('#cfeed').innerHTML = feedSkeletonCards(6); $('#cfmore').innerHTML = '';
  if(!known && FAPI) fetch('/api/item?id=' + aid).then(r => r.ok ? r.json() : null).then(it => { if(it && CAT.item.aid === aid){ CAT.item = it; drawCatHead(); } }).catch(() => {});
  // the name and picture also come from Roblox, for items not in the list
  getCat(aid, false).then(c => { if(CAT.item.aid !== aid || !c) return; if(c.name && CAT.item.name === 'Item') CAT.item.name = c.name; CAT.item.price = priceOf(c, c.assetType); drawCatHead(); }).catch(() => {});
  if(!CAT.item.img) thumbs('asset', [aid], '420x420').then(r => { if(r[aid] && CAT.item.aid === aid){ CAT.item.big = r[aid]; drawCatHead(); } }).catch(() => {});
  else thumbs('asset', [aid], '420x420').then(r => { if(r[aid] && CAT.item.aid === aid){ CAT.item.big = r[aid]; const im = $('#cihead .ciimg img'); if(im) im.src = r[aid]; } }).catch(() => {});
  loadCatPosts();
}
function drawCatHead(){
  const it = CAT.item, img = it.big || it.img;
  document.title = `${it.name} · Catalog · Outfit Loader`;
  $('#cihead').innerHTML = `
    <button class="cback rp" data-nav="catalog">${ic('chevL')}All items</button>
    <div class="cihero">
      <div class="ciimg">${img ? `<img src="${esc(img)}" alt="">` : '<div class="sk"></div>'}</div>
      <div class="citext">
        <span class="hbadge">${esc(AT[it.type] || 'Item')}</span>
        <h1>${esc(it.name)}</h1>
        <div class="cifacts">
          <div><b>${it.price ? esc(it.price.txt) : '…'}</b><span>price</span></div>
          <div><b>${it.n ? fmt(it.n) : '…'}</b><span>${it.n === 1 ? 'player wears it' : 'players wear it'}</span></div>
        </div>
        <a class="btnp rp" href="https://www.roblox.com/catalog/${esc(it.aid)}" target="_blank" rel="noopener">${ic('ext')}Open on Roblox</a>
      </div>
    </div>
    <h2 class="cititle">Looks with this item</h2>`;
}
async function loadCatPosts(){
  if(CAT.pbusy || CAT.pnext === null || !FAPI) return;
  CAT.pbusy = true;
  const tok = CAT.ptok, aid = CAT.item.aid;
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
  if(!CAT.posts.length) grid.innerHTML = `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>No looks with this item yet</h3><p>Nobody in Explore wears it right now. New players are added every few minutes.</p></div>`;
  $('#cfmore').innerHTML = CAT.pnext !== null ? '<div class="spin-row"><span class="spin"></span></div>' : '';
}
const catMoreIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  if(!es.some(e => e.isIntersecting) || S.mode !== 'catalog') return;
  if(!$('#catItem').classList.contains('hide')) loadCatPosts(); else loadCat(false);
}, {rootMargin:'700px'}) : null;
if(catMoreIO){ catMoreIO.observe($('#cmore')); catMoreIO.observe($('#cfmore')); }

document.addEventListener('click', e => {
  const t = e.target;
  const tb = t.closest('[data-ctab]');
  if(tb){ e.stopPropagation(); if(tb.dataset.ctab !== CAT.tab){ CAT.tab = tb.dataset.ctab; drawCtabs(); loadCat(true); } return; }
  const ci = t.closest('[data-citem]');
  if(ci){ e.stopPropagation(); e.preventDefault(); openCatItem(ci.dataset.citem); return; }
  if(t.closest('[data-cfree]')){ e.stopPropagation(); CAT.free = !CAT.free; drawCtabs(); loadCat(true); return; }
  if(t.closest('[data-cmore]')){ e.stopPropagation(); loadCat(false); return; }
  if(t.closest('[data-cpmore]')){ e.stopPropagation(); loadCatPosts(); }
}, true);
