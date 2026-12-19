/* ---------- Explore: random players and what they're wearing, loaded like posts ---------- */
// Players come from the newest members of big public groups. For each one the page asks what they
// are wearing right now (one request), skips default free avatars, and shows the rest as posts,
// 20 at a time. Scrolling to the end loads the next 20.
const DGROUPS = [2845568, 15102943, 255729870, 5120700, 4279202, 12034553, 34965376, 35797465, 32688328, 34301489];
const ACCT = new Set([8, 41, 42, 43, 44, 45, 46, 47, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
const ACCESSORY = new Set([8, 42, 43, 44, 45, 46, 47]);
const BATCH = 20;
function shuffleArr(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// On the website the feed comes ready-made from the site's own Worker (/api/feed): no waiting for
// players to be found. Opened as a file from disk, the page finds players itself as before.
const FAPI = HOSTED_ && !!SELFP;
const FEED = {q:'', typed:'', items:[], pool:[], tab:['foryou', 'top', 'new'].includes(store.get('ftab', 'foryou')) ? store.get('ftab', 'foryou') : 'foryou', tok:0, busy:false,
  seed:Math.floor(Math.random() * 1e6), offset:0, next:0,
  src:{groups:shuffleArr(DGROUPS.slice()), gi:0, cur:{}, users:[], seen:new Set()}};
const FNOTE = {foryou:'Random players on Roblox and what they’re wearing right now. Default free avatars are left out.',
  top:FAPI ? 'The looks and outfits people liked most on Outfit Loader.' : 'The looks people liked most, from everything you’ve loaded so far.',
  new:'Players who just joined Explore.',
  following:'The newest looks and outfits of the players you follow.'};
/* ================= styles: meme, emo, y2k… ================= */
// the server knows many more item words per style; these are for the buttons and for the page opened from disk
const STY = [
  {k:'meme', label:'Meme', e:'🤡', w:['meme', 'noob', 'troll', 'shrek', 'funny', 'derp', 'brainrot', 'skibidi', 'doge', 'cursed', 'sigma', 'silly', 'goofy', 'banana', 'hotdog', 'chicken', 'potato']},
  {k:'emo', label:'Emo', e:'🖤', w:['emo', 'scene', 'punk', 'grunge', 'skull', 'studded', 'spike', 'chain', 'goth', 'black']},
  {k:'cute', label:'Cute', e:'🎀', w:['cute', 'kawaii', 'bunny', 'bow', 'heart', 'pink', 'bear', 'strawberry', 'ribbon', 'kitty']},
  {k:'y2k', label:'Y2K', e:'⭐', w:['y2k', 'butterfly', 'star', 'baddie', 'rhinestone', 'flare', 'bling']},
  {k:'goth', label:'Goth', e:'🦇', w:['goth', 'gothic', 'vamp', 'bat', 'cross', 'lace', 'corset', 'dark', 'demon']},
  {k:'anime', label:'Anime', e:'🌸', w:['anime', 'ahoge', 'moe', 'uwu', 'katana', 'chibi', 'blush']},
  {k:'preppy', label:'Preppy', e:'🎾', w:['preppy', 'tennis', 'polo', 'pearl', 'headband', 'pastel', 'cardigan']},
  {k:'streetwear', label:'Streetwear', e:'🧢', w:['hoodie', 'cargo', 'baggy', 'puffer', 'balaclava', 'cap', 'sneaker', 'drip']},
  {k:'fantasy', label:'Fantasy', e:'🧚', w:['fairy', 'wings', 'dragon', 'elf', 'horns', 'halo', 'angel', 'crown', 'knight', 'wizard', 'witch']},
  {k:'rich', label:'Rich', e:'💎', w:['korblox', 'headless', 'dominus', 'valkyrie', 'gold', 'diamond', 'crown']},
  {k:'sporty', label:'Sporty', e:'⚽', w:['sport', 'jersey', 'football', 'soccer', 'basketball', 'tracksuit']},
  {k:'animal', label:'Animal', e:'🐱', w:['cat', 'dog', 'fox', 'wolf', 'bunny', 'tail', 'ears', 'paw', 'frog']},
  {k:'robot', label:'Robot', e:'🤖', w:['robot', 'cyborg', 'mecha', 'cyber', 'android', 'visor']},
  {k:'winter', label:'Winter', e:'❄️', w:['christmas', 'santa', 'reindeer', 'snow', 'winter', 'scarf', 'beanie']},
  {k:'cowboy', label:'Cowboy', e:'🤠', w:['cowboy', 'western', 'sheriff']}
];
const STYALIAS = {memes:'meme', funny:'meme', noob:'meme', kawaii:'cute', gothic:'goth', street:'streetwear', christmas:'winter', sport:'sporty', sports:'sporty', fairy:'fantasy', robots:'robot', animals:'animal', scene:'emo', punk:'emo'};
// exact: only a whole style word counts (used by the big search); otherwise a start of one is enough
function styleFor(v, exact){
  v = String(v || '').toLowerCase().trim().replace(/\s*(avatars?|outfits?|looks?|style|core|aesthetic)$/, '').trim();
  if(v.length < 2) return null;
  const k = STYALIAS[v] || v;
  return STY.find(s => s.k === k) || (!exact && v.length >= 3 && STY.find(s => s.k.startsWith(v) || s.label.toLowerCase().startsWith(v))) || null;
}
function drawStyles(){
  const box = $('#schips'); if(!box) return;
  box.innerHTML = STY.map((s, i) => `<button class="schip rp ${FEED.q === s.k ? 'on' : ''}" data-style="${s.k}" style="--i:${i}"><span class="se">${s.e}</span>${esc(s.label)}</button>`).join('');
}
function pickStyle(k, scroll, typed){
  if(FEED.q === k && !scroll) k = '';
  FEED.q = k || ''; FEED.typed = typed || '';
  if(S.mode !== 'empty'){ goHome(); setTimeout(() => pickStyle(FEED.q, true, typed), 60); return; }
  drawStyles();
  vt(() => homeFeed(true));
  if(scroll) setTimeout(() => $('#exploreSec').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'start'}), 40);
}
function styleMatch(o, st){
  const d = S.det[o.id], names = ((d && d.assets) || []).map(a => String(a.name || '').toLowerCase()).join(' | ') + ' ' + String(o.top || '').toLowerCase();
  return [st.k, ...st.w].some(w => names.includes(w));
}
function since(t){
  if(!t) return '';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
}
function paintFtabs(){
  $$('#ftabs [data-ftab]').forEach(b => { b.classList.toggle('on', b.dataset.ftab === FEED.tab); b.setAttribute('aria-selected', b.dataset.ftab === FEED.tab); });
  const on = $('#ftabs .on'), ind = $('#sind');
  if(on && on.offsetWidth){ ind.style.width = on.offsetWidth + 'px'; ind.style.transform = `translateX(${on.offsetLeft}px)`; }
  const st = FEED.q && STY.find(s => s.k === FEED.q);
  $('#ftabs').classList.toggle('dim', !!st);
  $('#fnote').innerHTML = st ? `<span class="stynote"><b>${st.e} ${esc(st.label)} avatars</b> · players wearing ${esc(st.label.toLowerCase())}-style items <button class="lnk" data-style="">Show everything</button>${FEED.typed ? ` · <button class="lnk" data-open="${esc(FEED.typed)}">Looking for the player @${esc(FEED.typed)}?</button>` : ''}</span>` : esc(FNOTE[FEED.tab]);
}
function postHtml(o, i){
  const img = o.img ? `<img src="${esc(o.img)}" alt="" class="ld">` : '<div class="sk"></div>';
  const more = (o.n || 0) - 1;
  const wear = o.top ? `<b>${esc(o.dn || o.user)}</b> is wearing <b>${esc(o.top)}</b>${more > 0 ? ` and ${pl(more, 'more item')}` : ''}` : `<b>${esc(o.name || 'Outfit')}</b> by ${esc(o.dn || o.user)}`;
  const icons = (o.icons || []).filter(x => x.img).slice(0, 4);
  const meta = [o.type, o.created ? since(o.created) : ''].filter(Boolean).join(' · ');
  return `<article class="msg post rv" data-id="${esc(o.id)}" tabindex="0" aria-label="${esc(o.name || o.top || 'Outfit')}" style="transition-delay:${(i % 3) * 60}ms">
    <div class="phd"><button class="pu" data-open="${esc(o.user)}" title="See all outfits of @${esc(o.user)}">${avHtml(o.dn || o.user, o.head, `data-puid="${esc(o.uid || '')}"`)}<span style="min-width:0"><b>${esc(o.dn || o.user)}${o.ver ? VER : ''}</b><small>@${esc(o.user)}</small></span></button><button class="ib sm rp" data-pmenu="${esc(o.id)}" aria-label="More">${ic('more')}</button></div>
    <div class="ph">${img}</div>
    <div class="pact"><button class="lk" data-like="${esc(o.id)}" aria-label="Like">${ic('heart')}<span class="lkn"></span></button><button class="ib sm rp" data-share="${esc(o.user)}" aria-label="Copy link" title="Copy link">${ic('share')}</button><span class="sp"></span><button class="react ${isFav(o.id) ? 'on' : ''}" data-fav="${esc(o.id)}" aria-label="Save outfit">${ic('bookmark')}</button></div>
    <div class="pcap"><p>${wear}</p>${icons.length ? `<div class="picons">${icons.map(x => `<a class="pic" href="https://www.roblox.com/catalog/${esc(x.id)}" target="_blank" rel="noopener" title="${esc(x.name)}"><img src="${esc(x.img)}" alt="${esc(x.name)}" loading="lazy"></a>`).join('')}</div>` : ''}${meta ? `<small>${meta}</small>` : ''}</div></article>`;
}
function makePost(u, d){
  const as = d.assets || [];
  const top = as.find(a => ACCESSORY.has(a.assetType.id)) || as.find(a => ACCT.has(a.assetType.id)) || as[0];
  const dn = u.displayName || u.username;
  return {id:'look-' + u.userId, uid:String(u.userId), user:u.username, dn, ver:!!u.hasVerifiedBadge,
    name:`${dn}’s look`, top:top ? top.name : 'Current look', n:as.length, type:d.playerAvatarType || ''};
}
// pictures for new posts are asked for together, a few posts at a time
const TQ = {list:[], t:0};
function queuePics(o){ TQ.list.push(o); clearTimeout(TQ.t); if(TQ.list.length >= 6) flushPics(); else TQ.t = setTimeout(flushPics, 180); }
function flushPics(){
  const l = TQ.list.splice(0); if(!l.length) return;
  const uids = [...new Set(l.map(o => o.uid))];
  thumbs('body', uids, '420x420', got => {
    for(const o of l){ if(!(o.uid in got)) continue; if(got[o.uid]){ o.img = got[o.uid]; paintThumb(o); } else dropPost(o.id); }
  }).catch(() => {});
  thumbs('head', uids, '150x150').then(r => {
    for(const o of l){
      if(!r[o.uid]) continue;
      o.head = r[o.uid];
      $('#pfeed').querySelectorAll(`[data-puid="${CSS.escape(o.uid)}"]`).forEach(av => { if(!av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(o.head)}" alt="" onerror="this.remove()">`); });
    }
  }).catch(() => {});
}
function addPosts(list){
  const grid = $('#pfeed'), base = FEED.items.length;
  FEED.items.push(...list);
  if(S.mode === 'empty') S.view = FEED.items;
  const sk = grid.querySelector('.skc');
  const html = list.map((o, i) => postHtml(o, base + i)).join('');
  // new posts take the place of the grey placeholders at the end
  if(sk){ sk.insertAdjacentHTML('beforebegin', html); sk.remove(); } else grid.insertAdjacentHTML('beforeend', html);
  reveal(grid); observeLikes(grid);
  for(const o of list){ if(!o.img) queuePics(o); }
  // posts that came with no profile picture (outfits liked on a player page) get one too
  const noHead = list.filter(o => o.img && !o.head && o.uid);
  if(noHead.length) thumbs('head', [...new Set(noHead.map(o => String(o.uid)))], '150x150').then(r => {
    for(const o of noHead){
      if(!r[o.uid]) continue;
      o.head = r[o.uid];
      grid.querySelectorAll(`[data-puid="${CSS.escape(String(o.uid))}"]`).forEach(av => { if(!av.querySelector('img')) av.insertAdjacentHTML('beforeend', `<img src="${esc(o.head)}" alt="" onerror="this.remove()">`); });
    }
  }).catch(() => {});
}
function dropPost(id){
  FEED.items = FEED.items.filter(x => x.id !== id);
  FEED.pool = FEED.pool.filter(x => x.id !== id);
  if(S.mode === 'empty') S.view = FEED.items;
  const c = $('#pfeed').querySelector(`.msg[data-id="${CSS.escape(id)}"]`);
  if(c){ if(reduced) c.remove(); else { c.classList.add('out'); setTimeout(() => c.remove(), 300); } }
}
async function moreUsers(n){
  const D = FEED.src;
  let guard = 0;
  while(D.users.length < n && guard++ < D.groups.length * 2){
    // two groups at once, so the first posts come from different places
    const pick = [];
    for(let k = 0; k < 2 && pick.length < 2; k++){
      for(let j = 0; j < D.groups.length; j++){
        const g = D.groups[D.gi++ % D.groups.length];
        if(D.cur[g] !== null && !pick.includes(g)){ pick.push(g); break; }
      }
    }
    if(!pick.length) break;
    const got = await Promise.all(pick.map(g => rb('groups', `/v1/groups/${g}/users?limit=100&sortOrder=Desc${D.cur[g] ? '&cursor=' + encodeURIComponent(D.cur[g]) : ''}`, {bg:true})
      .then(d => { D.cur[g] = d.nextPageCursor || null; return (d.data || []).map(x => x.user); }).catch(e => { if(e.cancel) throw e; return []; })));
    D.users.push(...got.flat().filter(u => u && u.userId && !D.seen.has(u.userId)));
    shuffleArr(D.users);
  }
}
// a page of ready posts from the site's Worker
async function loadApi(){
  if(FEED.busy || S.mode !== 'empty' || FEED.next === null) return;
  FEED.busy = true;
  const tok = FEED.tok, grid = $('#pfeed');
  grid.insertAdjacentHTML('beforeend', feedSkeletonCards(FEED.items.length ? 1 : 3));
  $('#fmore').innerHTML = '';
  let got = null;
  try{
    const r = await fetch(`/api/feed?sort=${FEED.q ? 'foryou' : FEED.tab}&seed=${FEED.seed}&offset=${FEED.offset}&limit=20${FEED.q ? '&q=' + encodeURIComponent(FEED.q) : ''}${FEED.tab === 'following' ? '&uids=' + follows.map(f => f.id).join(',') : ''}`);
    if(r.ok) got = await r.json();
  }catch{}
  FEED.busy = false;
  if(tok !== FEED.tok || S.mode !== 'empty') return;
  $$('#pfeed .skc').forEach(x => x.remove());
  if(!got){ $('#fmore').innerHTML = `<div class="fend">${emo('1f62e')}The feed didn’t load.&nbsp;<button class="lnk" id="feedMore">Try again</button></div>`; return; }
  const posts = (got.posts || []).filter(p => !FEED.items.some(x => x.id === p.id)).map(p => {
    const o = {...p, id:String(p.id), name:p.name || `${p.dn || p.user}’s look`};
    if(p.avatar) S.det[o.id] = p.avatar;
    delete o.avatar;
    LIKE.c[o.id] = p.likes || 0;
    return o;
  });
  FEED.offset = got.next ?? FEED.offset;
  FEED.next = got.next;
  for(const o of posts) if(!FEED.pool.some(x => x.id === o.id)) FEED.pool.push(o);
  if(posts.length) addPosts(posts);
  // a page made only of looks already shown: ask for the next one straight away
  else if(got.next != null && FEED.items.length && (FEED.dup = (FEED.dup || 0) + 1) < 4){ setTimeout(loadApi, 0); return; }
  if(posts.length) FEED.dup = 0;
  if(!FEED.items.length){
    const st = FEED.q && STY.find(x => x.k === FEED.q);
    grid.innerHTML = FEED.tab === 'following' ? `<div class="card ecard"><div class="efig">${mascot('search')}</div><h3>Their looks are on the way</h3><p>Players you just followed are being added to Explore. Their looks show up here in a minute or two.</p></div>` : st ? `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>No ${esc(st.label.toLowerCase())} looks yet</h3><p>New players are added every few minutes, so check back soon. <button class="lnk" data-style="">Show everything</button></p></div>` : FEED.tab === 'top'
      ? `<div class="card ecard"><div class="efig">${mascot('love')}</div><h3>No likes yet</h3><p>Double-tap a look you like, or tap its heart. It shows up here for everyone.</p></div>`
      : `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>Explore is warming up</h3><p>The first players are being added right now. Try again in a minute.</p></div>`;
  }
  drawTrending();
  updateMore(posts.length);
}
async function loadBatch(){
  if(FAPI) return loadApi();
  if(FEED.busy || S.mode !== 'empty' || FEED.tab !== 'foryou' || FEED.q) return;
  FEED.busy = true;
  const tok = FEED.tok, grid = $('#pfeed');
  grid.insertAdjacentHTML('beforeend', feedSkeletonCards(FEED.items.length ? 2 : 4));
  $('#fmore').innerHTML = '';
  let found = 0;
  try{
    await moreUsers(BATCH * 3);
    const queue = FEED.src.users.splice(0, BATCH * 3);
    await pool(queue, 6, async u => {
      if(found >= BATCH || tok !== FEED.tok || S.mode !== 'empty') return;
      FEED.src.seen.add(u.userId);
      let d;
      try{ d = await rb('avatar', `/v2/avatar/users/${u.userId}/avatar`, {bg:true}); }catch{ return; }
      if(found >= BATCH || tok !== FEED.tok || S.mode !== 'empty') return;
      // default avatars wear next to nothing, so they're left out
      if((d.assets || []).filter(a => ACCT.has(a.assetType.id)).length < 3) return;
      found++;
      const o = makePost(u, d);
      S.det[o.id] = d;
      FEED.pool.push(o);
      addPosts([o]);
    });
  }catch(e){ if(!e.cancel) console.warn(e); }
  finally{ FEED.busy = false; }
  if(tok !== FEED.tok || S.mode !== 'empty') return;
  $$('#pfeed .skc').forEach(x => x.remove());
  drawTrending();
  updateMore(found);
}
function updateMore(found){
  const m = $('#fmore');
  if(FAPI){
    m.innerHTML = FEED.next === null ? (FEED.items.length ? `<div class="fend">${emo('1fae0')}You’ve seen everything here for now.</div>` : '') : '<button class="btng rp" id="feedMore">Load more</button>';
    if(FEED.next !== null) refeed();
    return;
  }
  if(FEED.tab === 'top'){ m.innerHTML = ''; return; }
  if(found === 0 && !FEED.items.length){
    m.innerHTML = `<div class="fend">${emo('1f62e')}Roblox is busy right now.&nbsp;<button class="lnk" id="feedMore">Try again</button></div>`;
    return;
  }
  m.innerHTML = '<button class="btng rp" id="feedMore">Load more</button>';
  refeed();
}
function refeed(){ if(feedIO){ feedIO.unobserve($('#fmore')); feedIO.observe($('#fmore')); } }
const feedIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  if(es.some(e => e.isIntersecting) && S.mode === 'empty' && (FAPI || FEED.tab === 'foryou') && !FEED.busy && FEED.items.length) loadBatch();
}, {rootMargin:'900px 0px'}) : null;
function feedMore(){ if(FAPI || FEED.tab === 'foryou') loadBatch(); }
function homeFeed(reset){
  if(S.mode !== 'empty') return;
  if(reset){ FEED.tok++; FEED.busy = false; FEED.items = []; FEED.offset = 0; FEED.next = 0; $('#pfeed').innerHTML = ''; }
  S.view = FEED.items;
  paintFtabs();
  if(FAPI){ if(!FEED.items.length) loadApi(); else updateMore(); drawTrending(); return; }
  if(FEED.q){
    const st = STY.find(x => x.k === FEED.q), hit = FEED.pool.filter(o => styleMatch(o, st));
    $('#pfeed').innerHTML = hit.length ? '' : `<div class="card ecard"><div class="efig">${mascot('eyes')}</div><h3>No ${esc(st.label.toLowerCase())} looks loaded yet</h3><p>Scroll through For you for a while, then try again. <button class="lnk" data-style="">Show everything</button></p></div>`;
    if(hit.length) addPosts(hit);
    $('#fmore').innerHTML = '';
    return;
  }
  if(FEED.tab === 'top'){ if(reset || !FEED.items.length) rankTop(); return; }
  if(!FEED.items.length){ if(reset) FEED.pool = []; loadBatch(); } else updateMore();
  drawTrending();
}
function setFtab(t){
  if(t === FEED.tab) return;
  FEED.tab = t; store.set('ftab', t);
  if(FAPI){ vt(() => homeFeed(true)); return; }
  if(t === 'foryou'){
    // back to the feed: show everything loaded so far, newest batch at the end
    FEED.tok++; FEED.items = []; $('#pfeed').innerHTML = '';
    vt(() => { paintFtabs(); if(FEED.pool.length){ addPosts(FEED.pool.slice()); updateMore(); } else loadBatch(); });
  } else vt(() => homeFeed(true));
}
async function rankTop(){
  const tok = FEED.tok, grid = $('#pfeed');
  if(!FEED.pool.length){ grid.innerHTML = `<div class="card ecard" style="grid-column:1/-1"><div class="efig">${mascot('eyes')}</div><h3>Nothing here yet</h3><p>Scroll through For you first, then come back to see the most liked looks.</p></div>`; return; }
  $('#fnote').innerHTML = '<span class="ldl"><span class="spin"></span>Counting likes…</span>';
  await likeMany(FEED.pool.map(x => x.id));
  if(FEED.tab !== 'top' || S.mode !== 'empty' || tok !== FEED.tok) return;
  paintFtabs();
  const list = FEED.pool.slice().sort((a, b) => (LIKE.c[b.id] || 0) - (LIKE.c[a.id] || 0));
  if(!(LIKE.c[list[0].id] > 0)){ grid.innerHTML = `<div class="card ecard" style="grid-column:1/-1"><div class="efig">${mascot('love')}</div><h3>No likes yet</h3><p>Double-tap a look you like, or tap its heart.</p></div>`; return; }
  FEED.items = []; grid.innerHTML = '';
  addPosts(list);
}
// what players in the feed wear most, worked out from the posts on the page
let trendKey = '', trendApi = null;
function trendRows(top){
  const el = $('#trend');
  el.innerHTML = top.map((x, i) => `<a class="trow" href="https://www.roblox.com/catalog/${esc(x.id)}" target="_blank" rel="noopener" style="animation-delay:${i * 60}ms"><span class="ti" data-tid="${esc(x.id)}">${x.img ? `<img src="${esc(x.img)}" alt="">` : ''}</span><span class="tb"><b title="${esc(x.name)}">${esc(x.name)}</b><small>worn by ${pl(x.n, 'player')}</small></span><span class="tc">#${i + 1}</span></a>`).join('');
}
function drawTrending(){
  const el = $('#trend'); if(!el) return;
  if(FAPI){
    if(trendApi) return;
    trendApi = fetch('/api/trending').then(r => r.json()).then(d => {
      const top = (d.items || []).slice(0, 6);
      $('#trendN').textContent = 'across Explore';
      if(top.length) trendRows(top); else { el.innerHTML = '<p class="muted" style="margin:0">Shows up once posts load.</p>'; trendApi = null; }
    }).catch(() => { trendApi = null; });
    return;
  }
  const cnt = new Map();
  for(const o of FEED.pool){
    const d = S.det[o.id]; if(!d) continue;
    for(const a of d.assets || []){
      if(!ACCT.has(a.assetType.id)) continue;
      const x = cnt.get(a.id) || {id:String(a.id), name:a.name, n:0}; x.n++; cnt.set(a.id, x);
    }
  }
  const top = [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  const key = top.map(x => x.id + ':' + x.n).join(',');
  if(key === trendKey) return;
  trendKey = key;
  $('#trendN').textContent = FEED.pool.length ? `from ${pl(FEED.pool.length, 'player')}` : '';
  if(!top.length){ el.innerHTML = '<p class="muted" style="margin:0">Shows up once posts load.</p>'; return; }
  trendRows(top);
  thumbs('asset', top.map(x => x.id), '150x150').then(r => { for(const x of top){ const e = el.querySelector(`[data-tid="${x.id}"]`); if(e && r[x.id] && !e.firstChild) e.innerHTML = `<img src="${esc(r[x.id])}" alt="">`; } }).catch(() => {});
}

/* ---------- the big search at the top ---------- */
// player heads drift past, the numbers count up, and the search box suggests names as it waits
async function heroStats(){
  const fill = heads => {
    const hs = heads.filter(h => h.head).slice(0, 36);
    if(hs.length < 8){ $('#hmq').classList.add('none'); return; }
    const half = Math.ceil(hs.length / 2);
    const row = l => { const x = l.map(h => `<button class="hhead" data-open="${esc(h.user)}" title="@${esc(h.user)}" tabindex="-1"><img src="${esc(h.head)}" alt="" loading="lazy"></button>`).join(''); return x + x; };
    const rows = $$('#hmq .hrow');
    rows[0].innerHTML = row(hs.slice(0, half)); rows[1].innerHTML = row(hs.slice(half));
    $('#hmq').classList.remove('none');
  };
  if(!FAPI){
    $('#stPosts').parentElement.parentElement.style.display = 'none';
    setTimeout(function wait(){ const hs = FEED.pool.filter(o => o.head); if(hs.length >= 8) fill(hs); else if(S.mode === 'empty') setTimeout(wait, 1500); }, 1500);
    return;
  }
  try{
    const d = await (await fetch('/api/stats')).json();
    countUp($('#stPosts'), d.posts || 0, fmtShort, 1400);
    countUp($('#stLikes'), d.likes || 0, fmtShort, 1400);
    countUp($('#stItems'), d.items || 0, fmtShort, 1400);
    fill(d.heads || []);
  }catch{ $('#hmq').classList.add('none'); }
}
const HINTS = ['builderman', 'Linkmon99', 'Roblox', 'a display name', 'a profile link', 'a user ID'];
(function typeHints(){
  const inp = $('#hq'); if(!inp) return;
  let i = 0, j = 0, back = false;
  setInterval(() => {
    if(reduced || document.activeElement === inp || inp.value || S.mode !== 'empty') return;
    const w = HINTS[i % HINTS.length];
    if(!back){ j++; if(j > w.length + 12){ back = true; } }
    else { j -= 2; if(j <= 0){ back = false; j = 0; i++; } }
    inp.placeholder = 'Search ' + w.slice(0, Math.min(j, w.length)) + (j <= w.length ? '|' : '');
  }, 85);
})();
if('IntersectionObserver' in window){
  new IntersectionObserver(es => { for(const e of es) document.body.classList.toggle('herovis', e.isIntersecting); }, {rootMargin:'-64px 0px 0px 0px', threshold:.25}).observe($('.hsearch'));
}
$('#hDown').addEventListener('click', () => { const t = $('#exploreSec').getBoundingClientRect().top + scrollY - 76; scrollTo({top:t, behavior: reduced ? 'auto' : 'smooth'}); });
const linkTo = user => HOSTED ? location.origin + userRoute(user) : location.href.split('#')[0] + '#' + userRoute(user);
function postMenu(btn){
  const o = FEED.items.find(x => x.id === btn.dataset.pmenu); if(!o) return;
  const r = btn.getBoundingClientRect();
  showPop([{head:true, label:'@' + o.user}, {icon:'grid', label:'See all their outfits', act:() => openUser(o.user)}, {icon:'link', label:'Copy link to this player', act:() => copy(linkTo(o.user), 'Link copied')},
    {icon:'ext', label:'Open profile on Roblox', act:() => open(`https://www.roblox.com/users/${o.uid}/profile`, '_blank', 'noopener')}, '-', {icon:'eye', label:'Hide this post', act:() => { dropPost(o.id); toast('Post hidden', 'eye'); }}], r.right, r.bottom + 6, true);
}
function feedSkeletonCards(n){ return Array.from({length:n}, (_, i) => `<div class="msg skc post" style="animation-delay:${i * 60}ms"><div class="phd"><div class="av" style="width:36px;height:36px;border-radius:50%;background:var(--chip)"></div><div style="flex:1"><div class="skl" style="width:50%"></div></div></div><div class="ph"><div class="sk"></div></div><div class="pcap"><b style="opacity:.2">&nbsp;</b></div></div>`).join(''); }
const PF = new Set();
function knownId(name){
  const n = String(name).toLowerCase();
  const r = recents.find(x => x.id && x.name.toLowerCase() === n); if(r) return String(r.id);
  const f = FEED.pool.find(x => x.user.toLowerCase() === n); return f ? f.uid : null;
}
document.addEventListener('pointerover', e => {
  const op = e.target.closest && e.target.closest('[data-open]');
  // the drifting heads at the top pass under a still mouse all the time, so they don't count
  if(!op || e.pointerType === 'touch' || op.classList.contains('hhead')) return;
  const name = op.dataset.open;
  clearTimeout(PF.t);
  PF.t = setTimeout(() => {
    const id = knownId(name);
    if(!id || PF.has(id)) return;
    PF.add(id);
    rb('users', `/v1/users/${id}`, {low:true}).catch(() => {});
    rb('avatar', `/v2/avatar/users/${id}/outfits?itemsPerPage=50&isEditable=true`, {low:true}).then(d => {
      const ids = (d.data || []).slice(0, 30).map(o => String(o.id));
      if(ids.length) thumbs('outfit', ids, '420x420').catch(() => {});
    }).catch(() => {});
  }, 140);
});
// these clicks are handled before the general click handler
document.addEventListener('click', e => {
  const t = e.target;
  if(t.closest('#pop')) return;
  const lk = t.closest('[data-like]');
  if(lk){ e.stopPropagation(); e.preventDefault(); const m = lk.closest('.msg'); toggleLike(lk.dataset.like, m ? m.querySelector('.ph') : null); return; }
  const sh = t.closest('[data-share]');
  if(sh){ e.stopPropagation(); copy(linkTo(sh.dataset.share), 'Link to @' + sh.dataset.share + ' copied'); return; }
  const pm = t.closest('[data-pmenu]');
  if(pm){ e.stopPropagation(); postMenu(pm); return; }
  const ft = t.closest('[data-ftab]');
  if(ft){ e.stopPropagation(); setFtab(ft.dataset.ftab); return; }
  const nv = t.closest('[data-nav]');
  if(nv){ e.stopPropagation(); const k = nv.dataset.nav; if(k === 'home'){ if(S.panel) closePanel(); if(S.mode === 'empty') scrollTo({top:0, behavior: reduced ? 'auto' : 'smooth'}); else goHome(); } else if(k === 'favs') openFavs(); else if(k === 'catalog'){ if(S.panel) closePanel(); openCatalog(); } else if(k === 'search'){ scrollTo({top:0}); sq.focus(); } else openSettings(); return; }
  if(t.closest('#feedMore')){ e.stopPropagation(); feedMore(); return; }
}, true);
addEventListener('resize', () => { if(S.mode === 'empty') paintFtabs(); });
// the tab marker follows its tab whenever the bar changes size (fonts loading, phone rotating)
if('ResizeObserver' in window) new ResizeObserver(() => { if(S.mode === 'empty') paintFtabs(); }).observe($('#ftabs'));
if(document.fonts) document.fonts.ready.then(() => { if(S.mode === 'empty') paintFtabs(); });

// pictures from Roblox expire after a while; a broken one is asked for again, once
document.addEventListener('error', e => {
  const im = e.target;
  if(!(im instanceof HTMLImageElement) || im.dataset.again || !im.closest('.pfeed .post .ph')) return;
  im.dataset.again = 1;
  const id = im.closest('.post').dataset.id || '', m = id.match(/^look-(\d+)$/);
  const p = m ? thumbs('body', [m[1]], '420x420').then(r => r[m[1]]) : /^\d+$/.test(id) ? thumbs('outfit', [id], '420x420').then(r => r[id]) : Promise.resolve(null);
  p.then(src => { if(src && src !== im.src) im.src = src; }).catch(() => {});
}, true);
