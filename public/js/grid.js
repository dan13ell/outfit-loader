/* ================= outfit grid ================= */
function filtered(list){
  let l = list.slice();
  const q = S.q.trim().toLowerCase();
  if(q) l = l.filter(o => o.name.toLowerCase().includes(q));
  const det = o => S.det[o.id];
  const cmp = {
    az:(a, b) => a.name.localeCompare(b.name),
    za:(a, b) => b.name.localeCompare(a.name),
    items:(a, b) => ((det(b)?.assets?.length) || 0) - ((det(a)?.assets?.length) || 0),
    value:(a, b) => (S.val[b.id] ?? -1) - (S.val[a.id] ?? -1),
    likes:(a, b) => (LIKE.c[b.id] ?? -1) - (LIKE.c[a.id] ?? -1),
    r15:(a, b) => (det(a)?.playerAvatarType === 'R15' ? 0 : 1) - (det(b)?.playerAvatarType === 'R15' ? 0 : 1),
    r6:(a, b) => (det(a)?.playerAvatarType === 'R6' ? 0 : 1) - (det(b)?.playerAvatarType === 'R6' ? 0 : 1)
  }[S.sort];
  if(cmp) l.sort((a, b) => cmp(a, b) || (a.n || 0) - (b.n || 0));
  return l;
}
function metaTxt(o){
  if(S.mode === 'favs') return '@' + (o.user || '');
  if(o.uid && !S.det[o.id]) return pl(o.total || 1, 'saved outfit');
  const d = S.det[o.id], t = TYPES[o.type] != null ? TYPES[o.type] : (o.type || '');
  if(d) return `${d.playerAvatarType || ''} · ${pl(d.assets.length, 'item')}${t ? ' · ' + t : ''}`;
  return t || `#${o.n}`;
}
function msgHtml(o, i){
  const img = o.img ? `<img src="${esc(o.img)}" alt="" class="ld">` : o.img === null ? '<span class="noimg">No preview</span>' : '<div class="sk"></div>';
  return `<article class="msg rv ${S.panel === 'outfit' && S.curId === o.id ? 'sel' : ''}" data-id="${esc(o.id)}" tabindex="0" aria-label="${esc(o.name)}">
    <div class="ph">${img}<span class="tmb">${esc(metaTxt(o))}</span>${S.val[o.id] != null ? `<span class="vtag">R$ ${fmt(S.val[o.id])}</span>` : ''}</div>
    <div class="cap"><div class="cn"><b title="${esc(o.name)}">${esc(o.name)}</b><span class="lmeta">${esc(metaTxt(o))}${S.val[o.id] != null ? ` · R$ ${fmt(S.val[o.id])}` : ''}</span></div><button class="lk" data-like="${esc(o.id)}" aria-label="Like">${ic('heart')}<span class="lkn"></span></button><button class="react ${isFav(o.id) ? 'on' : ''}" data-fav="${esc(o.id)}" aria-label="${isFav(o.id) ? 'Remove from saved' : 'Save outfit'}">${ic('bookmark')}</button></div></article>`;
}
function feedSkeleton(){
  $('#feed').innerHTML = `<div class="fin up"><div class="loadm"><div class="lmz">${mascot('search')}</div><div class="pill">Looking for outfits…</div></div><div class="grid">${Array.from({length:10}, (_, i) => `<div class="msg skc" style="animation-delay:${i * 50}ms"><div class="ph"><div class="sk"></div></div><div class="cap"><b style="opacity:.25">&nbsp;</b></div></div>`).join('')}</div></div>`;
}
function curList(){ return S.mode === 'favs' ? favs.map(f => ({...f})) : S.lists[S.tab]; }
function renderFeed(anim){
  const list = curList(), f = $('#feed');
  if(!list){ feedSkeleton(); return; }
  S.view = filtered(list);
  let pill;
  if(S.mode === 'favs') pill = S.q ? `${fmt(S.view.length)} of ${pl(list.length, 'saved outfit')}` : pl(list.length, 'saved outfit');
  else if(S.q) pill = `${fmt(S.view.length)} of ${fmt(list.length)} match “${S.q}”`;
  else pill = S.tab === 'saved' ? pl(list.length, 'saved outfit') : `${pl(list.length, 'outfit')} from bundles`;
  if(!list.length){
    const t = S.mode === 'favs' ? ['No saved outfits yet', 'Tap the bookmark on any outfit and it lands here.']
      : S.tab === 'saved' ? ['No saved outfits', 'This account has not saved any outfits yet, or keeps them private.']
      : ['No bundle outfits', 'Outfits from bundles appear when an account owns bundles. This one has none.'];
    f.innerHTML = `<div class="fin up"><div class="card ecard"><div class="efig">${mascot(S.mode === 'favs' ? 'love' : 'sad')}</div><h3>${t[0]}</h3><p>${t[1]}</p></div></div>`;
    return;
  }
  if(!S.view.length){ f.innerHTML = `<div class="fin up"><div class="pill">${esc(pill)}</div><div class="card ecard"><div class="efig">${mascot('think')}</div><h3>Nothing found</h3><p>No outfit name contains “${esc(S.q)}”.</p></div></div>`; return; }
  if(S.sort === 'value' && list.some(o => S.val[o.id] == null)) pill = 'Pricing outfits…';
  f.classList.toggle('lv-list', S.layout === 'list');
  f.innerHTML = `<div class="fin ${anim || ''}"><div class="pill" id="fPill">${esc(pill)}</div><div class="grid">${S.view.map(msgHtml).join('')}</div></div>`;
  if(S.sort === 'value') priceList(list);
  if(S.sort === 'likes') likeList(list);
  reveal(f); observeLikes(f);
}
const cardOf = id => (S.mode === 'empty' ? $('#pfeed') : $('#feed')).querySelector(`.msg[data-id="${CSS.escape(String(id))}"]`);
function paintThumb(o){
  const c = cardOf(o.id);
  if(c){
    const ph = c.querySelector('.ph'), sk = ph.querySelector('.sk');
    if(o.img && !ph.querySelector('img')){
      const im = new Image(); im.alt = ''; im.onload = () => requestAnimationFrame(() => im.classList.add('ld')); im.src = o.img;
      sk ? sk.replaceWith(im) : ph.prepend(im);
    } else if(!o.img && sk) sk.outerHTML = '<span class="noimg">No preview</span>';
  }
  if(S.panel === 'outfit' && S.curId === o.id){ const h = $('#oHero'); if(h && o.img && !h.querySelector('img')){ h.querySelector('.sk')?.remove(); h.insertAdjacentHTML('afterbegin', `<img src="${esc(o.img)}" alt="">`); } }
}
function paintMeta(o){
  if(!o) return;
  const c = cardOf(o.id); if(!c) return;
  const t = c.querySelector('.tmb'); if(t) t.textContent = metaTxt(o);
  const v = S.val[o.id], l = c.querySelector('.lmeta'); if(l) l.textContent = metaTxt(o) + (v != null ? ` · R$ ${fmt(v)}` : '');
  if(v != null && !c.querySelector('.vtag')) c.querySelector('.ph').insertAdjacentHTML('beforeend', `<span class="vtag">R$ ${fmt(v)}</span>`);
}
function markSel(){ $$('.msg.sel').forEach(m => m.classList.remove('sel')); if(S.panel === 'outfit' && S.curId){ const c = cardOf(S.curId); c && c.classList.add('sel'); } }
function showError(e, input){
  // Roblox's own short answers ("HTTP 400") mean nothing to people, so they get a plain sentence
  if(/^HTTP \d+/.test(e.message || '') && e.status && e.status < 500){ e = (S.user && input && S.user.name.toLowerCase() === String(input).replace(/^@/, '').toLowerCase()) ? Object.assign(new Error(`Roblox wouldn’t show @${S.user.name}’s outfits right now. Their inventory may be private.`), {notFound:true, priv:true}) : Object.assign(new Error(`We couldn’t find a Roblox player called “${String(input || '').replace(/^@/, '')}”. Check the spelling, or paste their profile link.`), {notFound:true, sugg:e.sugg}); }
  const net = !e.notFound && !e.status;
  $('#prof').classList.add('hide'); $('#extra').classList.add('hide'); chrome(false, false);
  const sug = e.sugg || [];
  $('#feed').innerHTML = `<div class="fin up"><div class="card ecard"><div class="efig">${mascot('sad')}</div>
    <h3>${net ? 'Can’t reach Roblox right now' : e.many ? 'Which one?' : e.priv ? 'Outfits are hidden' : 'Account not found'}</h3>
    <p>${net ? 'The proxy did not answer. Try again in a moment, or add your own proxy in Settings.' : esc(e.message)}</p>
    ${net ? `<button class="btnp rp" data-open="${esc(input)}">Try again</button>` : ''}
    ${sug.length ? `<div class="stitle"><span>${e.many ? 'Players with this name' : 'Did you mean'}</span></div><div class="esug">${sug.slice(0, 8).map(userRow).join('')}</div>` : ''}</div></div>`;
  if(sug.length) fillHeads($('#feed'), sug.slice(0, 8));
}


/* ================= account extras ================= */
const ago = d => { const s = (Date.now() - new Date(d)) / 1000; const u = [[31536000, 'year'], [2592000, 'month'], [86400, 'day'], [3600, 'hour']]; for(const [n, w] of u) if(s >= n) return pl(Math.floor(s / n), w) + ' ago'; return 'just now'; };
function extraShell(){
  const sk = '<div class="skl" style="width:70%"></div><div class="skl" style="width:45%"></div><div class="skl" style="width:60%"></div>';
  $('#extra').innerHTML = `
    <div class="xtitle"><h2>More about ${S.user ? '@' + esc(S.user.name) : 'this player'}</h2><span>What they wear now, their groups and favourite games</span></div>
    <div class="xc" id="xCur"><div class="xh"><h3>Wearing now</h3><span id="xCurN"></span></div>
      <div class="cur"><div class="cimg" id="cImg" data-act="opencur" title="Open details">${S.user && S.user.body ? `<img src="${esc(S.user.body)}" alt="Current avatar">` : '<div class="sk"></div>'}</div>
      <div><div class="citems" id="cItems"><div class="skl" style="width:80%"></div><div class="skl" style="width:65%"></div><div class="skl" style="width:72%"></div></div>
        <div class="cval"><div><b id="cVal">R$ …</b><br><span id="cValN">Adding up prices…</span></div><button class="btng rp" data-act="opencur">${ic('info')}Details</button></div></div></div></div>
    <div class="xc" id="xStats"><div class="xh"><h3>Outfit stats</h3><span id="xStN">reading outfits…</span></div><div id="stBody">${sk}</div></div>
    <div class="xc" id="xGroups"><div class="xh"><h3>Groups</h3><span id="xGrN"></span></div><div id="grBody">${sk}</div></div>
    <div class="xc" id="xGames"><div class="xh"><h3>Favourite experiences</h3><span id="xGaN"></span></div><div id="gaBody">${sk}</div></div>
    <div class="xc" id="xNames"><div class="xh"><h3>Past usernames</h3><span id="xNaN"></span></div><div id="naBody">${sk}</div></div>`;
}
function loadExtras(tok){
  const u = S.user; if(!u) return;
  S.curOutfit = null; S.statsOn = false;
  extraShell();
  $('#extra').classList.remove('hide');
  const ok = () => tok === S.token && S.user && S.user.id === u.id;
  // what they are wearing right now
  rb('avatar', `/v2/avatar/users/${u.id}/avatar`).then(async d => {
    if(!ok()) return;
    const id = 'cur-' + u.id;
    S.det[id] = d;
    S.curOutfit = {id, name:'Wearing now', img:u.body || null, user:u.name, n:0};
    const assets = (d.assets || []).slice().sort((a, b) => GROUP(a.assetType.id) - GROUP(b.assetType.id));
    $('#xCurN').textContent = `${d.playerAvatarType || ''} · ${pl(assets.length, 'item')}`;
    // body parts and animations from one bundle are one row, priced as the bundle
    const grp = await groupAssets(assets, true).catch(() => ({bundles:[], rest:assets}));
    if(!ok()) return;
    const rows = [...grp.bundles.filter(g => !g.loose).map(g => ({b:g})), ...grp.rest.map(a => ({a}))];
    const shown = rows.slice(0, 7);
    const row = r => r.b
      ? `<a class="mwr" href="https://www.roblox.com/bundles/${esc(r.b.id)}" target="_blank" rel="noopener"><div class="th" data-curb="${esc(r.b.id)}"><div class="sk"></div></div><span class="nm">${esc(r.b.name)}<span class="ty2">Bundle · ${pl(r.b.parts.length, 'part')}</span></span><span class="pr ${r.b.price.cls}">${r.b.price.txt}</span></a>`
      : `<a class="mwr" href="https://www.roblox.com/catalog/${r.a.id}" target="_blank" rel="noopener"><div class="th" data-cur="${r.a.id}"><div class="sk"></div></div><span class="nm">${esc(r.a.name)}<span class="ty2">${esc(AT[r.a.assetType.id] || r.a.assetType.name)}</span></span><span class="pr off" data-curp="${r.a.id}">…</span></a>`;
    $('#cItems').innerHTML = rows.length ? shown.map(row).join('') + (rows.length > shown.length ? `<div class="xempty">and ${pl(rows.length - shown.length, 'more item')} in the details</div>` : '') : '<div class="xempty">Nothing equipped.</div>';
    const sa = shown.filter(r => r.a).map(r => r.a.id), sb = shown.filter(r => r.b).map(r => r.b.id);
    thumbs('asset', sa, '150x150').then(r => { if(!ok()) return; for(const id of sa){ const el = document.querySelector(`[data-cur="${id}"]`); if(el) el.innerHTML = r[id] ? `<img src="${esc(r[id])}" alt="">` : ''; } }).catch(() => {});
    if(sb.length) thumbs('bundle', sb, '150x150').then(r => { if(!ok()) return; for(const id of sb){ const el = document.querySelector(`[data-curb="${id}"]`); if(el && r[id]) el.innerHTML = `<img src="${esc(r[id])}" alt="">`; } }).catch(() => {});
    let sum = 0, lim = 0;
    for(const g of grp.bundles) if(!g.loose){ sum += g.price.val; if(g.price.lim) lim++; }
    await pool(grp.rest.concat(grp.bundles.filter(g => g.loose).flatMap(g => g.parts)), 4, async a => {
      const pr = priceOf(await getCat(a.id), a.assetType.id); sum += pr.val; if(pr.lim) lim++;
      const el = document.querySelector(`[data-curp="${a.id}"]`); if(el){ el.textContent = pr.txt; el.className = 'pr ' + pr.cls; }
    });
    if(!ok()) return;
    countUp($('#cVal'), sum, n => `R$ ${fmt(n)}`, 1100);
    $('#cValN').textContent = `estimated value${lim ? ` · ${lim} limited` : ''}`;
  }).catch(() => { if(ok()) $('#xCur').querySelector('.cur').innerHTML = '<div class="xempty">Couldn’t load the current avatar.</div>'; });
  // groups
  rb('groups', `/v2/users/${u.id}/groups/roles`, {low:true}).then(d => {
    if(!ok()) return;
    const gs = (d.data || []).sort((a, b) => (b.role.rank - a.role.rank) || (b.group.memberCount - a.group.memberCount));
    S.groups = gs;
    $('#xGrN').innerHTML = gs.length ? `<button class="vlink" data-act="groups">View all ${fmt(gs.length)}</button>` : '';
    $('#grBody').innerHTML = gs.length ? `<div class="glist">${gs.slice(0, 5).map(g => `<a class="gr" href="https://www.roblox.com/groups/${g.group.id}" target="_blank" rel="noopener"><div class="gi" data-gid="${g.group.id}">${esc(initials(g.group.name))}</div><div class="cb"><b>${esc(g.group.name)}</b><small>${esc(g.role.name)} · ${fmtShort(g.group.memberCount || 0)} members</small></div></a>`).join('')}</div>${gs.length > 5 ? `<div class="xempty">and ${fmt(gs.length - 5)} more</div>` : ''}` : '<div class="xempty">Not in any public groups.</div>';
    thumbs('group', gs.slice(0, 5).map(g => g.group.id), '150x150').then(r => { if(!ok()) return; for(const g of gs.slice(0, 5)){ const el = document.querySelector(`[data-gid="${g.group.id}"]`); if(el && r[g.group.id]) el.innerHTML = `<img src="${esc(r[g.group.id])}" alt="">`; } }).catch(() => {});
  }).catch(() => { if(ok()) $('#grBody').innerHTML = '<div class="xempty">Couldn’t load groups.</div>'; });
  // favourite experiences
  rb('games', `/v2/users/${u.id}/favorite/games?limit=10&sortOrder=Desc`, {low:true}).then(d => {
    if(!ok()) return;
    const gs = (d.data || []).slice(0, 6);
    $('#xGaN').textContent = d.nextPageCursor ? '10+' : gs.length ? fmt(gs.length) : '';
    $('#gaBody').innerHTML = gs.length ? `<div class="games">${gs.map(g => `<a class="gm" href="https://www.roblox.com/games/${g.rootPlace ? g.rootPlace.id : ''}" target="_blank" rel="noopener"><div class="gi" data-uni="${g.id}"></div><div class="cb"><b>${esc(g.name)}</b><small>${g.placeVisits != null ? fmtShort(g.placeVisits) + ' visits' : ''}</small></div></a>`).join('')}</div>` : '<div class="xempty">No favourite experiences yet.</div>';
    thumbs('game', gs.map(g => g.id), '150x150').then(r => { if(!ok()) return; for(const g of gs){ const el = document.querySelector(`[data-uni="${g.id}"]`); if(el && r[g.id]) el.innerHTML = `<img src="${esc(r[g.id])}" alt="">`; } }).catch(() => {});
  }).catch(() => { if(ok()) $('#gaBody').innerHTML = '<div class="xempty">Couldn’t load favourites.</div>'; });
  // past usernames
  rb('users', `/v1/users/${u.id}/username-history?limit=25&sortOrder=Desc`, {low:true}).then(d => {
    if(!ok()) return;
    const ns = (d.data || []).map(x => x.name).filter(n => n && n !== u.name);
    $('#xNaN').textContent = ns.length ? fmt(ns.length) : '';
    $('#naBody').innerHTML = `<div class="nchips"><span class="nchip now" title="Current username">@${esc(u.name)}</span>${ns.map(n => `<span class="nchip">${esc(n)}</span>`).join('')}</div>${ns.length ? '' : '<div class="xempty" style="margin-top:8px">Never changed the username.</div>'}<div class="xempty">On Roblox for ${ago(u.created).replace(' ago', '')}.</div>`;
  }).catch(() => { if(ok()) $('#naBody').innerHTML = '<div class="xempty">Roblox didn’t share the name history right now.</div>'; });
}
let statsT;
function scheduleStats(){ clearTimeout(statsT); statsT = setTimeout(renderStats, 250); }
function computeStats(){
  const list = S.lists.saved || [], ds = list.map(o => S.det[o.id]).filter(Boolean);
  let r15 = 0, items = 0; const cnt = {}, nm = {}, ty = {}, col = {};
  for(const d of ds){
    if(d.playerAvatarType === 'R15') r15++;
    items += d.assets.length;
    for(const a of d.assets){ if(GROUP(a.assetType.id) > 1) continue; cnt[a.id] = (cnt[a.id] || 0) + 1; nm[a.id] = a.name; ty[a.id] = a.assetType.id; }
    const bc = d.bodyColor3s || {};
    for(const [k] of PARTS) if(bc[k]) col[bc[k]] = (col[bc[k]] || 0) + 1;
  }
  const top = Object.entries(cnt).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c]) => ({id, c, name:nm[id], type:ty[id]}));
  const colors = Object.entries(col).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return {total:list.length, n:ds.length, r15, r6:ds.length - r15, avg:ds.length ? items / ds.length : 0, unique:Object.keys(cnt).length, top, colors};
}
function renderStats(){
  if(S.mode !== 'user' || !S.user || !$('#stBody')) return;
  const st = computeStats(), body = $('#stBody');
  if(!S.lists.saved) return;
  if(!st.total){ body.innerHTML = '<div class="xempty">No saved outfits to count.</div>'; $('#xStN').textContent = ''; return; }
  $('#xStN').textContent = st.n < st.total ? `read ${fmt(st.n)} of ${fmt(st.total)}…` : `from ${pl(st.total, 'saved outfit')}`;
  if(!S.statsOn){
    S.statsOn = true;
    body.innerHTML = `<div class="nums"><div class="num2"><b id="stT">0</b><span>outfits</span></div><div class="num2"><b id="stA">0</b><span>items per outfit</span></div><div class="num2"><b id="stU">0</b><span>different items</span></div><div class="num2"><b id="stR">0%</b><span>use R15</span></div></div>
      <div class="split"><div class="lab2"><span><b id="stR15">0</b> R15</span><span><b id="stR6">0</b> R6</span></div><div class="sbar"><i id="stBar" style="width:0%"></i></div></div>
      <div class="mw"><div class="t2">Most worn items</div><div id="stTop"></div></div>
      <div class="mw"><div class="t2">Favourite body colors</div><div class="cols" id="stCol"></div></div>`;
  }
  countUp($('#stT'), st.total); countUp($('#stU'), st.unique);
  countUp($('#stA'), Math.round(st.avg * 10), n => (n / 10).toFixed(1));
  const pct = st.n ? Math.round(st.r15 / st.n * 100) : 0;
  countUp($('#stR'), pct, n => n + '%');
  $('#stR15').textContent = fmt(st.r15); $('#stR6').textContent = fmt(st.r6);
  requestAnimationFrame(() => { const b = $('#stBar'); if(b) b.style.width = pct + '%'; });
  const topKey = st.top.map(t => t.id + ':' + t.c).join(',');
  if($('#stTop').dataset.k !== topKey){
    $('#stTop').dataset.k = topKey;
    $('#stTop').innerHTML = st.top.length ? st.top.map(t => `<a class="mwr" href="https://www.roblox.com/catalog/${t.id}" target="_blank" rel="noopener"><div class="th" data-top="${t.id}"><div class="sk"></div></div><span class="nm">${esc(t.name)}</span><small>in ${pl(t.c, 'outfit')}</small></a>`).join('') : '<div class="xempty">No item shows up in more than one outfit.</div>';
    thumbs('asset', st.top.map(t => t.id), '150x150').then(r => { for(const t of st.top){ const el = document.querySelector(`[data-top="${t.id}"]`); if(el && r[t.id]) el.innerHTML = `<img src="${esc(r[t.id])}" alt="">`; } }).catch(() => {});
  }
  $('#stCol').innerHTML = st.colors.map(([c, n]) => `<button style="background:#${esc(c)}" data-copy="#${esc(c)}" data-msg="Copied #${esc(c)}" title="#${esc(c)} · used ${n}×" aria-label="Color #${esc(c)}"></button>`).join('');
}
function openCurrent(src){
  if(!S.curOutfit) return toast('Still loading the current avatar', 'info');
  openOutfit(S.curOutfit.id, null, src && src.querySelector('img') ? src : null);
}
