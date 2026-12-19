/* ================= saved outfits ================= */
function openFavs(){
  S.token++; S.mode = 'favs'; S.user = null; S.q = ''; $('#fq').value = ''; $('#fqClear').classList.add('hide');
  closePanel(); closeDrop(); sq.value = ''; $('#sclear').classList.remove('on');
  vt(() => { showView('user'); $('#extra').classList.add('hide'); chrome(false, true); drawFavProf(false); renderFeed('up'); });
  go('/saved'); document.title = 'Saved outfits · Outfit Loader';
  scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'});
}
function toggleFav(id, burstOn){
  id = String(id);
  const adding = !isFav(id);
  if(!adding){
    favs = favs.filter(f => String(f.id) !== id);
    toast('Removed from saved outfits', 'bookmark');
  } else {
    const o = S.view.find(x => x.id === id) || [...(S.lists.saved || []), ...(S.lists.bundles || [])].find(x => x.id === id) || FEED.items.find(x => x.id === id);
    if(!o) return;
    favs.unshift({id, name:o.name, img:o.img || null, user:o.user || (S.user ? S.user.name : ''), n:o.n || 0});
    toast('Saved to your outfits', 'bookmark');
  }
  store.set('favs', favs);
  updateFavBadge(adding);
  $$(`[data-fav="${CSS.escape(id)}"]`).forEach(b => {
    b.classList.toggle('on', adding);
    const s = b.querySelector('span'); if(s && b.classList.contains('act')) s.textContent = adding ? 'Saved' : 'Save';
  });
  if(S.mode === 'favs'){
    const s = $('#pSub'); if(s) s.textContent = `${pl(favs.length, 'outfit')} · kept in this browser`;
    const c = cardOf(id);
    if(!adding && c && !reduced){ c.classList.add('out'); setTimeout(() => renderFeed(), 280); } else renderFeed();
  }
}
function burst(el){
  if(reduced || !el) return;
  const b = document.createElement('div'); b.className = 'burst'; b.innerHTML = emo('2764_fe0f');
  el.append(b); mountEmo(b.firstChild); setTimeout(() => b.remove(), 950);
}

/* ================= side panel ================= */
function openPanel(){ S.panelAt = Date.now(); $('#info').classList.add('on'); $('#scrim').classList.add('on'); document.body.classList.add('pan'); if(mobile()) document.body.classList.add('lock'); }
function closePanel(){
  if(!S.panel) return false;
  if(S.panel === 'settings' && curRoute() === '/settings') go(S.backRoute || '/explore', true);
  S.panel = null;
  setTimeout(paintNav, 0);
  $('#info').classList.remove('on'); $('#scrim').classList.remove('on'); document.body.classList.remove('lock', 'pan');
  markSel();
  return true;
}

const row = (icon, t, s, attrs = '', cls = '') => `<button class="row rp ${cls}" ${attrs}>${ic(icon)}<div class="rb"><div class="t ${icon === 'info' ? 'pre' : ''}">${t}</div>${s ? `<div class="s">${s}</div>` : ''}</div></button>`;
function showUserInfo(){ if(S.mode !== 'user' || !S.user) return; S.panel = 'user'; markSel(); openPanel(); drawUser(); }
function drawUser(){
  const u = S.user; if(!u) return;
  $('#iTitle').textContent = 'User info';
  $('#iNav').classList.add('hide');
  const created = new Date(u.created), yrs = (Date.now() - created) / 31557600000;
  const age = yrs >= 1 ? pl(Math.floor(yrs), 'year') : pl(Math.max(1, Math.round(yrs * 12)), 'month');
  const link = linkTo(u.name);
  const sv = S.lists.saved, bu = S.lists.bundles;
  $('#iScroll').innerHTML = `<div class="ibody">
    <div class="hero2 ph" ${u.body ? `data-viewer-user` : ''}>${u.body ? `<img src="${esc(u.body)}" alt="Current avatar">` : u.head ? `<img src="${esc(u.head)}" alt="">` : '<div class="sk"></div>'}
      <div class="hov"><b>${esc(u.displayName)}${u.hasVerifiedBadge ? VER : ''}</b><span>${u.isBanned ? 'banned account' : 'wearing right now'}</span></div></div>
    <div class="sec" style="border-top:0">
      ${u.description ? row('info', esc(u.description), 'Bio', 'data-copy="' + esc(u.description) + '" data-msg="Bio copied"') : ''}
      ${row('at', '@' + esc(u.name), 'Username', `data-copy="${esc(u.name)}" data-msg="Username copied"`)}
      ${row('hash', esc(u.id), 'User ID', `data-copy="${esc(u.id)}" data-msg="User ID copied"`)}
      ${row('cal', created.toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric'}), 'Joined · ' + age + ' ago', '', 'nh')}
      ${u.friends != null ? row('people', fmt(u.friends), 'Friends', '', 'nh') : ''}
      ${u.followers != null ? row('eye', fmt(u.followers), 'Followers', '', 'nh') : ''}
    </div>
    <div class="sec">
      ${row('grid', sv ? pl(sv.length, 'saved outfit') : 'Loading…', 'Show saved outfits', 'data-tab="saved"')}
      ${row('bookmark', bu ? pl(bu.length, 'outfit') + ' from bundles' : 'Loading…', 'Show outfits from bundles', 'data-tab="bundles"')}
    </div>
    <div class="sec">
      <a class="row rp" href="https://www.roblox.com/users/${encodeURIComponent(u.id)}/profile" target="_blank" rel="noopener">${ic('ext')}<div class="rb"><div class="t">Open Roblox profile</div><div class="s">roblox.com</div></div></a>
      ${row('link', 'Copy link to this page', 'Opens this account straight away', `data-copy="${esc(link)}" data-msg="Link copied"`)}
    </div></div>`;
}
function findOutfit(id){
  if(String(id).startsWith('cur-')) return S.curOutfit && S.curOutfit.id === String(id) ? S.curOutfit : null;
  return S.view.find(o => o.id === id) || [...(S.lists.saved || []), ...(S.lists.bundles || [])].find(o => o.id === id) || FEED.items.find(o => o.id === id) || favs.find(f => String(f.id) === id);
}
function openOutfit(id, dir, src){
  id = String(id);
  if(S.panel === 'outfit' && S.curId === id && !dir){ openPanel(); return; }
  S.curId = id; S.panel = 'outfit';
  markSel(); openPanel(); drawOutfit(src ? '' : dir);
  if(src) flyImage(src, $('#oHero'));
}
function navOutfit(d){
  if(S.panel !== 'outfit' || !S.view.length) return;
  let i = S.view.findIndex(o => o.id === S.curId);
  i = i < 0 ? 0 : (i + d + S.view.length) % S.view.length;
  openOutfit(S.view[i].id, d > 0 ? 'r' : 'l');
  const c = cardOf(S.view[i].id); c && c.scrollIntoView({block:'nearest', behavior: reduced ? 'auto' : 'smooth'});
}
function priceOf(c, type){
  if(!c) return {txt:'…', cls:'off', val:0};
  const lim = (c.itemRestrictions || []).some(r => /Limited|Collectible/i.test(r));
  if(lim && c.lowestPrice > 0) return {txt:`from R$ ${fmt(c.lowestPrice)}`, cls:'lim', val:c.lowestPrice, lim:true};
  if(lim && c.price > 0 && c.unitsAvailableForConsumption > 0) return {txt:`R$ ${fmt(c.price)}`, cls:'lim', val:c.price, lim:true};
  if(lim) return {txt:'Limited, none for sale', cls:'off', val:0};
  if(c.priceStatus === 'Off Sale' || c.isPurchasable === false) return {txt: BODYPART.includes(type) ? 'Part of a bundle' : 'Off sale', cls:'off', val:0};
  if(c.priceStatus === 'Free' || !c.price) return {txt:'Free', cls:'', val:0};
  return {txt:`R$ ${fmt(c.price)}`, cls:'', val:c.price};
}
async function getCat(id, low = true, bg = false){
  if(S.cat[id]) return S.cat[id];
  try{
    const d = await rb('economy', `/v2/assets/${id}/details`, {low, bg});
    const c = d.CollectiblesItemDetails || {}, lim = !!(d.IsLimited || d.IsLimitedUnique || c.IsLimited);
    S.cat[id] = {name:d.Name, price:d.PriceInRobux || 0, isPurchasable:!!d.IsForSale, priceStatus:d.IsForSale ? (d.PriceInRobux ? null : 'Free') : 'Off Sale',
      lowestPrice:c.CollectibleLowestResalePrice || 0, itemRestrictions:lim ? ['Limited'] : [], unitsAvailableForConsumption:(c.IsForSale || d.IsForSale) ? 1 : 0, assetType:d.AssetTypeId};
  }catch(e){
    if(e.status === 400 || e.status === 404) S.cat[id] = {priceStatus:'Off Sale'};
    else{ try{ S.cat[id] = await rb('catalog', `/v1/catalog/items/${id}/details?itemType=Asset`, {low}); }catch{ return null; } }
  }
  return S.cat[id];
}
function luaOf(o, d){
  const L = [`-- Outfit "${String(o.name).replace(/[\r\n]/g, ' ')}" (${o.id})${o.user || S.user ? ' by @' + (o.user || S.user.name) : ''}`, '-- Generated by Outfit Loader', '', 'local d = Instance.new("HumanoidDescription")'];
  const acc = {}, layered = [];
  for(const a of d.assets){
    const t = a.assetType.id;
    if(HD[t]) L.push(`d.${HD[t]} = ${a.id}`);
    else if(HDACC[t]) (acc[HDACC[t]] = acc[HDACC[t]] || []).push(a.id);
    else if(LAYER[t]) layered.push(`\t{AssetId = ${a.id}, AccessoryType = Enum.AccessoryType.${LAYER[t]}, IsLayered = true, Order = ${layered.length + 1}},`);
  }
  for(const k in acc) L.push(`d.${k} = "${acc[k].join(',')}"`);
  if(layered.length) L.push('d:SetAccessories({', ...layered, '}, false)');
  const bc = d.bodyColor3s || {};
  L.push('');
  for(const [k, , prop] of PARTS) if(bc[k]) L.push(`d.${prop} = Color3.fromHex("${bc[k]}")`);
  const s = d.scale || {};
  L.push('', `d.HeightScale = ${s.height ?? 1}`, `d.WidthScale = ${s.width ?? 1}`, `d.HeadScale = ${s.head ?? 1}`, `d.DepthScale = ${s.depth ?? 1}`, `d.ProportionScale = ${s.proportion ?? 0}`, `d.BodyTypeScale = ${s.bodyType ?? 0}`);
  L.push('', '-- How to use it in Roblox Studio:', '-- humanoid:ApplyDescription(d)', `-- or: game.Players:CreateHumanoidModelFromDescription(d, Enum.HumanoidRigType.${d.playerAvatarType === 'R6' ? 'R6' : 'R15'}).Parent = workspace`);
  return L.join('\n');
}
async function drawOutfit(dir){
  const id = S.curId, o = findOutfit(id);
  if(!o) return;
  const i = S.view.findIndex(x => x.id === id);
  $('#iTitle').textContent = i >= 0 ? `Outfit ${i + 1} of ${S.view.length}` : 'Outfit';
  $('#iNav').classList.toggle('hide', S.view.length < 2 || i < 0);
  const sc = $('#iScroll'); sc.scrollTop = 0;
  const who = o.user || (S.user ? S.user.name : '');
  sc.innerHTML = `<div class="ibody ${dir || ''}">
    <div class="hero2 ph" id="oHero" data-viewer="${esc(id)}">${o.img ? `<img src="${esc(o.img)}" alt="${esc(o.name)}">` : '<div class="sk"></div>'}
      <div class="hov"><b>${esc(o.name)}</b><span id="oSub">${who ? '@' + esc(who) + ' · ' : ''}loading…</span></div></div>
    <div class="acts">
      ${id.startsWith('cur-') ? '' : `<button class="act rp lk2 ${LIKE.mine.has(id) ? 'on' : ''}" data-like="${esc(id)}">${ic('heart')}<span>Like</span></button><button class="act rp ${isFav(id) ? 'on' : ''}" data-fav="${esc(id)}">${ic('bookmark')}<span>${isFav(id) ? 'Saved' : 'Save'}</span></button>`}
      <button class="act rp" data-do="dl">${ic('dl')}<span>Download</span></button>
      <button class="act rp" data-do="ids">${ic('copy')}<span>Item IDs</span></button>
      <button class="act rp" data-do="lua" title="Copy the Roblox Studio code">${ic('code')}<span>Studio</span></button>
    </div>
    <div id="oBody"><div class="spin-row"><span class="spin"></span></div></div></div>`;
  let d;
  try{ d = await getDetail(id); }
  catch(e){ if(S.curId === id) $('#oBody').innerHTML = `<div class="hint">Couldn’t load this outfit: ${esc(e.message)}</div>`; return; }
  if(S.curId !== id || S.panel !== 'outfit') return;
  paintMeta(o);
  const assets = d.assets.slice().sort((a, b) => GROUP(a.assetType.id) - GROUP(b.assetType.id));
  const bc = d.bodyColor3s || {}, s = d.scale || {};
  $('#oSub').textContent = `${who ? '@' + who + ' · ' : ''}${d.playerAvatarType || ''} · ${pl(assets.length, 'item')}`;
  const scales = [['Height', s.height, .9, 1.05], ['Width', s.width, .7, 1], ['Head', s.head, .95, 1], ['Depth', s.depth, .7, 1], ['Proportions', s.proportion, 0, 1], ['Body type', s.bodyType, 0, 1]];
  // sections first, so the panel fills at once; bundles fold their parts in a moment later
  const secs = SECTIONS.map(x => ({...x, items:assets.filter(a => x.has(a.assetType.id))})).filter(x => x.items.length);
  $('#oBody').innerHTML = `
    <div class="osum" id="oSumBox">
      <div class="osv">${ic('tag')}<div><b id="oSum">R$ …</b><span id="oNote">Adding up prices…</span></div></div>
      <div class="obar" id="oBar"></div>
      <div class="olg" id="oLeg">${secs.map(x => `<span data-k="${x.k}"><i style="background:${x.c}"></i>${x.label}<b>…</b></span>`).join('')}</div>
    </div>
    ${secs.map(x => `<div class="sec isec" data-sec="${x.k}"><div class="st"><span><i class="sdot" style="background:${x.c}"></i>${x.label}</span><span class="c" data-sc="${x.k}">${pl(x.items.length, 'item')}</span></div>
      <div class="igrid">${x.items.map((a, k) => itemTile(a, k)).join('')}</div></div>`).join('') || '<div class="sec"><div class="hint">This outfit has no items.</div></div>'}
    <div class="sec"><div class="st"><span>Body colors</span><span class="c">${esc(d.playerAvatarType || '')}</span></div>
      <div class="bodyc"><div id="oFig">${figure(bc, d.playerAvatarType)}</div>
        <div>${PARTS.map(([k, label]) => bc[k] ? `<button class="swr rp" data-copy="#${esc(bc[k])}" data-msg="Copied #${esc(bc[k])}" data-p="${k}"><i style="background:#${esc(bc[k])}"></i><span>${label}</span><code>#${esc(bc[k])}</code></button>` : '').join('')}</div></div></div>
    <div class="sec"><div class="st">Scales</div><div class="scl">${scales.map(([l, v, lo, hi]) => v == null ? '' : `<div><div class="lab"><span>${l}</span><b>${Math.round(v * 100)}%</b></div><div class="trk"><i style="--v:${Math.max(3, Math.min(100, (v - lo) / (hi - lo) * 100))}%"></i></div></div>`).join('')}</div></div>
    <div class="sec"><div class="st"><span>Studio code</span><button class="lnk" data-do="lua">Copy</button></div>
      <pre class="code">${esc(luaOf(o, d))}</pre><div class="cnote">Paste it into a Script in Roblox Studio to rebuild this exact avatar with HumanoidDescription.</div></div>`;
  const live = () => S.curId === id && S.panel === 'outfit';
  const pics = thumbs('asset', assets.map(a => a.id), '150x150').then(r => {
    if(!live()) return r;
    for(const a of assets) document.querySelectorAll(`#oBody [data-asset="${a.id}"] .th`).forEach(el => { el.innerHTML = r[a.id] ? `<img src="${esc(r[a.id])}" alt="">` : ic('none'); });
    return r;
  }).catch(() => ({}));
  // body parts and animations that came in one bundle become one row with the bundle's price
  const grp = await groupAssets(assets, false);
  if(!live()) return;
  if(grp.bundles.length){
    for(const g of grp.bundles) for(const a of g.parts){ const t = $(`#oBody .itile[data-asset="${a.id}"]`); if(t) t.remove(); }
    for(const k of new Set(grp.bundles.map(g => secOf(g.parts[0].assetType.id)))){
      const box = $(`#oBody [data-sec="${k}"] .igrid`); if(!box) continue;
      const mine = grp.bundles.filter(g => secOf(g.parts[0].assetType.id) === k);
      box.insertAdjacentHTML('afterbegin', mine.map((g, i) => bundleTile(g, i)).join(''));
      const left = box.querySelectorAll('.itile').length;
      $(`#oBody [data-sc="${k}"]`).textContent = [pl(mine.length, 'bundle'), left ? pl(left, 'item') : ''].filter(Boolean).join(' · ');
    }
    pics.then(r => { if(!live()) return; for(const g of grp.bundles) for(const a of g.parts){ const el = document.querySelector(`#oBody .bparts [data-asset="${a.id}"] .th`); if(el && r[a.id]) el.innerHTML = `<img src="${esc(r[a.id])}" alt="">`; } });
    thumbs('bundle', grp.bundles.filter(g => !g.loose).map(g => g.id), '150x150').then(r => {
      if(!live()) return;
      for(const g of grp.bundles){ const el = document.querySelector(`#oBody [data-bundle="${g.id}"] .th`); if(el && r[g.id]) el.innerHTML = `<img src="${esc(r[g.id])}" alt="">`; }
    }).catch(() => {});
  }
  const {sum, lim, per} = await priceAssets(assets, false, (a, p) => {
    if(!live()) return;
    $$(`#oBody [data-asset="${a.id}"] .pr`).forEach(el => { el.textContent = p.txt; el.className = 'pr ' + p.cls; });
    if(p.lim){ const t = $(`#oBody .itile[data-asset="${a.id}"]`); if(t) t.classList.add('islim'); }
  }, grp);
  // the card in the grid shows the same number as here
  if(!id.startsWith('cur-') && S.val[id] !== sum){ S.val[id] = sum; if(typeof paintMeta === 'function') paintMeta(o); }
  if(!live() || !$('#oNote')) return;
  countUp($('#oSum'), sum, n => `R$ ${fmt(n)}`, 1100);
  $('#oNote').textContent = assets.length ? `Estimated price of the whole outfit${lim ? ` · ${lim} limited at the lowest resale price` : ''}. Off-sale items aren’t counted.` : 'Empty outfit.';
  $('#oBar').innerHTML = sum ? secs.filter(x => per[x.k]).map(x => `<i style="background:${x.c};--w:${(per[x.k] / sum * 100).toFixed(1)}%"></i>`).join('') : '';
  $$('#oLeg [data-k]').forEach(el => { const v = per[el.dataset.k] || 0; el.querySelector('b').textContent = v ? 'R$ ' + fmtShort(v) : '—'; });
}
/* ================= items: sections, tiles and bundles ================= */
const ANIMS = [48, 50, 51, 52, 53, 54, 55, 56, 61, 78];
const SECTIONS = [
  {k:'acc', label:'Accessories', c:'#4f8cff', has:t => [8, 41, 42, 43, 44, 45, 46, 47, 19].includes(t)},
  {k:'cloth', label:'Clothing', c:'#5bd18b', has:t => [2, 11, 12, 64, 65, 66, 67, 68, 69, 70, 71, 72].includes(t)},
  {k:'body', label:'Body & animations', c:'#f0b44c', has:t => [17, 18, 27, 28, 29, 30, 31, 76, 77, 79].includes(t) || ANIMS.includes(t)},
];
SECTIONS.push({k:'other', label:'Other', c:'#a98bff', has:t => !SECTIONS.slice(0, 3).some(x => x.has(t))});
const secOf = t => (SECTIONS.find(x => x.has(t)) || SECTIONS[3]).k;
function itemTile(a, k){
  return `<a class="itile" href="https://www.roblox.com/catalog/${a.id}" target="_blank" rel="noopener" data-asset="${a.id}" style="--d:${Math.min(k, 16) * 28}ms" title="${esc(a.name)}">
    <div class="th"><div class="sk"></div></div>
    <div class="nm">${esc(a.name)}</div>
    <div class="im"><span class="ty">${esc(AT[a.assetType.id] || a.assetType.name)}</span><span class="pr off">…</span></div></a>`;
}
function bundleTile(g, k){
  const anim = g.parts.every(a => ANIMS.includes(a.assetType.id));
  const kind = g.loose ? (anim ? 'Animations' : 'Body parts') : g.type === 'AnimationPack' || anim ? 'Animation pack' : g.type === 'DynamicHead' ? 'Head bundle' : g.type === 'Shoes' ? 'Shoes bundle' : 'Body bundle';
  const href = g.loose ? '' : `href="https://www.roblox.com/bundles/${g.id}" target="_blank" rel="noopener"`;
  return `<div class="btile" data-bundle="${esc(g.id)}" style="--d:${k * 40}ms">
    <a class="bmain" ${href}>
      <div class="th">${g.loose ? `<span class="bic">${ic(anim ? 'motion' : 'user')}</span>` : '<div class="sk"></div>'}</div>
      <div class="rb"><div class="nm">${esc(g.loose ? kind : g.name)}</div><div class="ty"><span class="bchip">${g.loose ? 'Not from one bundle' : kind}</span>${pl(g.parts.length, anim ? 'animation' : 'part')}</div></div>
      <span class="pr ${g.loose ? 'off' : g.price.cls}">${g.loose ? 'see parts' : g.price.txt}</span></a>
    <button class="bexp rp" data-bexp aria-label="Show what’s inside" aria-expanded="false">${ic('chevD')}</button>
    <div class="bparts"><div>${g.parts.map(a => `<a class="bp" href="https://www.roblox.com/catalog/${a.id}" target="_blank" rel="noopener" data-asset="${a.id}"><div class="th"><div class="sk"></div></div><span>${esc(AT[a.assetType.id] || a.assetType.name)}</span>${g.loose ? '<span class="pr off">…</span>' : ''}</a>`).join('')}</div></div>
  </div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-bexp]');
  if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const t = b.closest('.btile'), on = !t.classList.contains('open');
  t.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
}, true);
// Roblox says which bundles an item comes in, with the bundle's price
const BUNDLE_OF = {};
const BTYPES = new Set([17, 27, 28, 29, 30, 31, 79, 70, 71, ...ANIMS]);
function bundlePrice(b){
  const p = b.product || {}, c = b.collectibleItemDetail || {};
  const lim = c.collectibleItemType && c.collectibleItemType !== 'NonLimited';
  if(lim && c.lowestResalePrice > 0) return {txt:`from R$ ${fmt(c.lowestResalePrice)}`, cls:'lim', val:c.lowestResalePrice, lim:true};
  if(p.isFree) return {txt:'Free', cls:'', val:0};
  if(p.isForSale && p.priceInRobux) return {txt:`R$ ${fmt(p.priceInRobux)}`, cls:'', val:p.priceInRobux};
  if(c.saleStatus === 'OnSale' && c.price) return {txt:`R$ ${fmt(c.price)}`, cls:'', val:c.price};
  return {txt:'Off sale', cls:'off', val:0};
}
async function bundlesOf(id, low){
  if(BUNDLE_OF[id]) return BUNDLE_OF[id];
  let d = null;
  try{ d = await rb('catalog', `/v1/assets/${id}/bundles?limit=10&sortOrder=Asc`, {low}); }catch{ return []; }
  return BUNDLE_OF[id] = ((d && d.data) || []).map(b => ({id:String(b.id), name:b.name, type:b.bundleType,
    items:(b.items || []).filter(i => i.type === 'Asset').map(i => String(i.id)), price:bundlePrice(b)}));
}
// the price of a whole outfit, the same way everywhere: a bundle counts once at the bundle's price
async function priceAssets(assets, low = true, onItem, grp){
  grp = grp || await groupAssets(assets, low).catch(() => ({bundles:[], rest:assets}));
  const per = {}; let sum = 0, lim = 0;
  const add = (a, p) => { const k = secOf(a.assetType.id); per[k] = (per[k] || 0) + p.val; sum += p.val; if(p.lim) lim++; };
  for(const g of grp.bundles) if(!g.loose) add(g.parts[0], g.price);
  await pool(grp.rest.concat(grp.bundles.filter(g => g.loose).flatMap(g => g.parts)), 4, async a => {
    const p = priceOf(await getCat(a.id, low), a.assetType.id);
    add(a, p); onItem && onItem(a, p);
  });
  return {grp, sum, lim, per};
}
async function groupAssets(assets, low = true){
  const cand = assets.filter(a => BTYPES.has(a.assetType.id));
  const left = new Set(cand.map(a => String(a.id))), bundles = [];
  // the torso or the head says the most about a body bundle, any one animation about an animation pack
  const rank = t => { const i = [27, 79, 17, 28, 29, 30, 31, 70, 71].indexOf(t); return i < 0 ? 10 : i; };
  for(let tries = 0; left.size && tries < 5; tries++){
    const pick = cand.filter(a => left.has(String(a.id))).sort((x, y) => rank(x.assetType.id) - rank(y.assetType.id))[0];
    let best = null, bn = 0;
    for(const b of await bundlesOf(pick.id, low)){
      const n = b.items.filter(i => left.has(i)).length;
      if(n > bn || (n === bn && n && b.items.length < best.items.length)){ best = b; bn = n; }
    }
    if(!best){ left.delete(String(pick.id)); continue; }
    const parts = cand.filter(a => left.has(String(a.id)) && best.items.includes(String(a.id)));
    parts.forEach(a => left.delete(String(a.id)));
    bundles.push({...best, parts});
  }
  // what's left of the animations (mixed from several packs) still goes in one row
  const restAnims = cand.filter(a => ANIMS.includes(a.assetType.id) && !bundles.some(g => g.parts.includes(a)));
  if(restAnims.length > 1) bundles.push({id:'loose-anim', loose:true, name:'Animations', parts:restAnims, price:{txt:'', cls:'off', val:0}});
  const inB = new Set(bundles.flatMap(g => g.parts.map(a => String(a.id))));
  return {bundles, rest:assets.filter(a => !inB.has(String(a.id)))};
}
