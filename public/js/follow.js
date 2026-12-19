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
  drawFollowRail(); drawPeople(); syncFtabs();
  if(S.mode === 'favs'){ const s = $('#pSub'); if(s) s.textContent = savedSub(); }
  if(on && btn) followBurst(btn);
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
function drawFollowRail(){
  const box = $('#lFollow'); if(!box) return;
  $('#lfTitle').classList.toggle('hide', !follows.length);
  box.innerHTML = follows.slice(0, 8).map((x, i) => `<button class="lr rp" data-open="${esc(x.name)}" style="animation-delay:${i * 40}ms">${avHtml(x.dn || x.name, x.head)}<span><b>${esc(x.dn || x.name)}${x.ver ? VER : ''}</b><small>@${esc(x.name)}</small></span></button>`).join('')
    + (follows.length > 8 ? `<button class="lr lmore rp" data-nav="favs"><span><small>See all ${follows.length}</small></span></button>` : '');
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
  const u = (S.user && String(S.user.id) === id) ? S.user : follows.find(f => String(f.id) === id) || (r && {id:r.id, name:r.name, displayName:r.displayName, head:r.img, hasVerifiedBadge:r.hasVerifiedBadge});
  if(u) toggleFollow(u, b);
}, true);
