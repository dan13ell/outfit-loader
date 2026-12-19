/* ================= following players ================= */
// The people you follow are kept in this browser (ol.follows). The website also counts followers for
// everyone (/api/follow), adds a followed player to Explore, and shows their looks under Explore → Following.
let follows = store.get('follows', []);
const FOLLOWERS = {};
const isFollowing = id => follows.some(f => String(f.id) === String(id));

async function toggleFollow(u, btn){
  if(!u || !u.id) return;
  const id = String(u.id), on = !isFollowing(id);
  if(on){
    follows.unshift({id, name:u.name, dn:u.displayName || u.dn || u.name, head:u.head || null, ver:!!(u.hasVerifiedBadge || u.ver), t:Date.now()});
    toast(`You follow @${u.name} now`, 'user');
  } else {
    follows = follows.filter(f => String(f.id) !== id);
    toast(`Unfollowed @${u.name}`, 'user');
  }
  store.set('follows', follows);
  FOLLOWERS[id] = Math.max(0, (FOLLOWERS[id] || 0) + (on ? 1 : -1));
  paintFollow(id, on);
  drawFollowRail(on ? id : null); drawPeople(); syncFtabs();
  if(S.mode === 'favs'){ const s = $('#pSub'); if(s) s.textContent = savedSub(); }
  if(btn){ btn.classList.remove('morph'); void btn.offsetWidth; btn.classList.add('morph'); }
  if(on && btn){ followBurst(btn); flyToRail(btn, id); }
  if(LAPI) try{
    const r = await fetch('/api/follow', {method:'POST', body:JSON.stringify({uid:id, client:CID, on})});
    if(r.ok){ const j = await r.json(); FOLLOWERS[id] = j.n; paintFollow(id, isFollowing(id)); }
  }catch{}
}
function followBtn(u){
  const on = isFollowing(u.id), n = FOLLOWERS[String(u.id)];
  return `<button class="btnf rp ${on ? 'on' : ''}" data-follow="${esc(String(u.id))}" aria-pressed="${on}">
    <span class="fi">${ic(on ? 'check' : 'plus')}</span><span class="ft">${on ? 'Following' : 'Follow'}</span>${n ? `<span class="fn">${fmtShort(n)}</span>` : ''}</button>`;
}
function paintFollow(id, on){
  $$(`[data-follow="${CSS.escape(String(id))}"]`).forEach(b => {
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    b.querySelector('.fi').innerHTML = ic(on ? 'check' : 'plus');
    b.querySelector('.ft').textContent = on ? 'Following' : 'Follow';
    let n = b.querySelector('.fn');
    const v = FOLLOWERS[String(id)];
    if(v && !n){ b.insertAdjacentHTML('beforeend', '<span class="fn"></span>'); n = b.querySelector('.fn'); }
    if(n){ if(v) n.textContent = fmtShort(v); else n.remove(); }
  });
}
async function loadFollowers(id){
  if(!LAPI || !id) return;
  try{ const r = await fetch('/api/followers?ids=' + encodeURIComponent(id)); if(r.ok){ const j = await r.json(); FOLLOWERS[String(id)] = j.n[String(id)] || 0; paintFollow(id, isFollowing(id)); } }catch{}
}
function followBurst(b){
  if(reduced) return;
  const r = b.getBoundingClientRect();
  for(let i = 0; i < 10; i++){
    const d = document.createElement('i'); d.className = 'fxdot';
    d.style.left = r.left + r.width / 2 + 'px'; d.style.top = r.top + r.height / 2 + 'px';
    document.body.append(d);
    const a = i / 10 * Math.PI * 2, dist = 34 + Math.random() * 22;
    d.animate([{transform:'translate(-50%,-50%) scale(1)', opacity:1}, {transform:`translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist}px)) scale(.2)`, opacity:0}],
      {duration:600, easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish = () => d.remove();
  }
}
// the left rail lists the people you follow, above the recent players
function drawFollowRail(fresh){
  const box = $('#lFollow'); if(!box) return;
  $('#lfTitle').classList.toggle('hide', !follows.length);
  // on a follow only the new row animates (it pops in once the picture lands); the rest just move down
  const old = new Map([...box.querySelectorAll('.lr[data-fid]')].map(b => [b.dataset.fid, b.getBoundingClientRect().top]));
  box.innerHTML = follows.slice(0, 8).map((x, i) => `<button class="lr rp${fresh === undefined ? '' : String(x.id) === fresh ? ' lnew' : ' still'}" data-fid="${esc(String(x.id))}" data-open="${esc(x.name)}" style="animation-delay:${fresh === undefined ? i * 40 : 0}ms">${avHtml(x.dn || x.name, x.head)}<span><b>${esc(x.dn || x.name)}${x.ver ? VER : ''}</b><small>@${esc(x.name)}</small></span></button>`).join('')
    + (follows.length > 8 ? `<button class="lr lmore rp still" data-nav="favs"><span><small>See all ${follows.length}</small></span></button>` : '');
  if(fresh !== undefined && !reduced) for(const b of box.querySelectorAll('.lr.still[data-fid]')){
    const t = old.get(b.dataset.fid); if(t == null) continue;
    const dy = t - b.getBoundingClientRect().top;
    if(dy) b.animate([{transform:`translateY(${dy}px)`}, {transform:'none'}], {duration:420, easing:'cubic-bezier(.2,.8,.2,1)'});
  }
}
// following someone: their picture flies into the Following list on the left (on a phone: into Saved below)
function flyToRail(btn, id){
  if(reduced) return;
  let n = btn, av = null;
  while(n && n !== document.body){ av = n.querySelector('.pav, .av'); if(av && !btn.contains(av)) break; av = null; n = n.parentElement; }
  const row = $(`#lFollow .lr[data-fid="${CSS.escape(id)}"]`);
  const vis = el => { if(!el) return null; const r = el.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight ? r : null; };
  const tr = vis(row && row.querySelector('.av')) || vis($('.bnav [data-nav="favs"]'));
  const sr = av ? av.getBoundingClientRect() : btn.getBoundingClientRect();
  if(!tr){ return; }
  if(row) row.classList.add('lwait');
  const img = av && av.querySelector('img');
  const f = document.createElement('div');
  f.className = 'ffly av';
  f.innerHTML = img ? `<img src="${esc(img.src)}" alt="">` : esc((av && av.textContent.trim()[0]) || '+');
  const sz = Math.min(sr.width, sr.height, 96) || 40;
  Object.assign(f.style, {left:sr.left + (sr.width - sz) / 2 + 'px', top:sr.top + (sr.height - sz) / 2 + 'px', width:sz + 'px', height:sz + 'px'});
  document.body.append(f);
  const dx = tr.left + tr.width / 2 - (sr.left + sr.width / 2), dy = tr.top + tr.height / 2 - (sr.top + sr.height / 2), k = tr.width / sz;
  f.animate([
    {transform:'translate(0,0) scale(1)', opacity:1},
    {transform:`translate(${dx * .45}px, ${dy * .45 - 90}px) scale(${(1 + k) / 2 * 1.15}) rotate(-8deg)`, opacity:1, offset:.5},
    {transform:`translate(${dx}px, ${dy}px) scale(${k})`, opacity:1}
  ], {duration:720, easing:'cubic-bezier(.45,.05,.3,1)'}).onfinish = () => {
    f.remove();
    if(row){ row.classList.remove('lwait'); row.classList.add('lland'); setTimeout(() => row.classList.remove('lland'), 900); }
    else { const b = $('.bnav [data-nav="favs"]'); if(b) b.animate([{transform:'scale(1)'}, {transform:'scale(1.25)'}, {transform:'scale(1)'}], {duration:420, easing:'cubic-bezier(.3,1.6,.5,1)'}); }
  };
}
// the saved page shows the people you follow above the saved outfits
function drawPeople(){
  const box = $('#people'); if(!box) return;
  const show = S.mode === 'favs';
  box.classList.toggle('hide', !show);
  if(!show) return;
  box.innerHTML = `<div class="peh"><h2>People you follow</h2><span>${follows.length ? pl(follows.length, 'player') : 'Nobody yet'}</span></div>`
    + (follows.length ? `<div class="pplist">${follows.map((x, i) => `<div class="pp" style="--d:${Math.min(i, 12) * 40}ms">
        <button class="ppmain rp" data-open="${esc(x.name)}">${avHtml(x.dn || x.name, x.head)}<b>${esc(x.dn || x.name)}${x.ver ? VER : ''}</b><small>@${esc(x.name)}</small></button>
        ${followBtn(x)}</div>`).join('')}</div>`
      : `<p class="ppnone">Open a player and press <b>Follow</b>. They show up here, in the left bar and under Explore → Following.</p>`);
}
// the Following tab in Explore appears once you follow someone
function syncFtabs(){
  const b = $('#ftabs [data-ftab="following"]'); if(!b) return;
  b.classList.toggle('hide', !follows.length || !FAPI);
  if(!follows.length && FEED.tab === 'following') setFtab('foryou');
  if(typeof paintFtabs === 'function') paintFtabs();
}
// pictures of followed players are refreshed now and then (Roblox's links expire)
function refreshFollowHeads(){
  const old = follows.filter(f => !f.head || Date.now() - (f.ht || 0) > 7 * 864e5).slice(0, 100);
  if(!old.length) return;
  thumbs('head', old.map(f => f.id), '150x150').then(r => {
    let ch = false;
    for(const f of follows) if(r[f.id]){ f.head = r[f.id]; f.ht = Date.now(); ch = true; }
    if(ch){ store.set('follows', follows); drawFollowRail(); drawPeople(); }
  }).catch(() => {});
}

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-follow]');
  if(!b) return;
  e.stopPropagation(); e.preventDefault();
  const id = b.dataset.follow;
  const r = typeof RES !== 'undefined' && RES.map[id];
  const u = (S.user && String(S.user.id) === id) ? S.user : follows.find(f => String(f.id) === id) || (r && {id:r.id, name:r.name, displayName:r.displayName, head:r.img || HIMG[String(r.id)] || null, hasVerifiedBadge:r.hasVerifiedBadge});
  if(u) toggleFollow(u, b);
}, true);
