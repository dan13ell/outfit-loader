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
      <button class="act rp" data-do="lua">${ic('code')}<span>Studio code</span></button>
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
  $('#oBody').innerHTML = `
    <div class="sec" style="border-top-width:1px;border-top-color:var(--div);padding-top:10px"><div class="value">${ic('tag')}<div><b id="oSum">R$ …</b><span id="oNote">Adding up item prices…</span></div></div></div>
    <div class="sec"><div class="st"><span>Items</span><span class="c">${assets.length}</span></div>
      ${assets.map((a, k) => `<a class="it" href="https://www.roblox.com/catalog/${a.id}" target="_blank" rel="noopener" data-asset="${a.id}" style="animation-delay:${Math.min(k, 20) * 30}ms">
        <div class="th"><div class="sk"></div></div>
        <div class="rb"><div class="nm">${esc(a.name)}</div><div class="ty">${esc(AT[a.assetType.id] || a.assetType.name)}</div></div>
        <span class="pr off">…</span></a>`).join('') || '<div class="hint">This outfit has no items.</div>'}
    </div>
    <div class="sec"><div class="st"><span>Body colors</span><span class="c">${esc(d.playerAvatarType || '')}</span></div>
      <div class="bodyc"><div id="oFig">${figure(bc, d.playerAvatarType)}</div>
        <div>${PARTS.map(([k, label]) => bc[k] ? `<button class="swr rp" data-copy="#${esc(bc[k])}" data-msg="Copied #${esc(bc[k])}" data-p="${k}"><i style="background:#${esc(bc[k])}"></i><span>${label}</span><code>#${esc(bc[k])}</code></button>` : '').join('')}</div></div></div>
    <div class="sec"><div class="st">Scales</div><div class="scl">${scales.map(([l, v, lo, hi]) => v == null ? '' : `<div><div class="lab"><span>${l}</span><b>${Math.round(v * 100)}%</b></div><div class="trk"><i style="--v:${Math.max(3, Math.min(100, (v - lo) / (hi - lo) * 100))}%"></i></div></div>`).join('')}</div></div>
    <div class="sec"><div class="st"><span>Studio code</span><button class="lnk" data-do="lua">Copy</button></div>
      <pre class="code">${esc(luaOf(o, d))}</pre><div class="cnote">Paste it into a Script in Roblox Studio to rebuild this exact avatar with HumanoidDescription.</div></div>`;
  thumbs('asset', assets.map(a => a.id), '150x150').then(r => {
    if(S.curId !== id) return;
    for(const a of assets){ const el = document.querySelector(`.it[data-asset="${a.id}"] .th`); if(el) el.innerHTML = r[a.id] ? `<img src="${esc(r[a.id])}" alt="">` : ic('none'); }
  }).catch(() => {});
  let sum = 0, lim = 0;
  await pool(assets, 4, async a => {
    const p = priceOf(await getCat(a.id, false), a.assetType.id);
    sum += p.val; if(p.lim) lim++;
    if(S.curId !== id) return;
    const el = document.querySelector(`.it[data-asset="${a.id}"] .pr`);
    if(el){ el.textContent = p.txt; el.className = 'pr ' + p.cls; }
  });
  if(S.curId !== id || !$('#oNote')) return;
  countUp($('#oSum'), sum, n => `R$ ${fmt(n)}`, 1100);
  $('#oNote').textContent = assets.length ? `Estimated price of the whole outfit${lim ? ` · ${lim} limited ${lim === 1 ? 'item' : 'items'} at the lowest resale price` : ''}. Off-sale items are not counted.` : 'Empty outfit.';
}
