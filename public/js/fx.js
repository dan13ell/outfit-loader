/* ================= fx: small surprises ================= */
// Everything here is decoration. It switches itself off with "Turn off animations" in Settings
// (the `reduced` flag) and never changes what the page does.
const FX = {fine: matchMedia('(pointer: fine)').matches};

/* ---------- the hanger in the logo swings when the page moves ---------- */
(function hanger(){
  const lm = $('.lm .lg-hang') || $('.lm'); if(!lm) return;
  let a = 0, v = 0, lastY = scrollY, run = false;
  const tick = () => {
    // a damped spring pulling the hanger back to straight
    v += -a * .06 - v * .08; a += v;
    lm.style.transform = `rotate(${a.toFixed(2)}deg)`;
    if(Math.abs(a) > .05 || Math.abs(v) > .05) requestAnimationFrame(tick); else { lm.style.transform = ''; run = false; }
  };
  const push = f => { if(reduced) return; v += f; if(!run){ run = true; requestAnimationFrame(tick); } };
  addEventListener('scroll', () => { const d = scrollY - lastY; lastY = scrollY; push(Math.max(-3, Math.min(3, d * .04))); }, {passive:true});
  $('.logo').addEventListener('pointerenter', () => push(9));
  setTimeout(() => push(7), 500);
})();

/* ---------- a thin bar at the very top, only while something is really taking a while ---------- */
(function topBar(){
  const bar = document.createElement('div'); bar.className = 'tbar'; document.body.append(bar);
  let n = 0, showT = 0, shown = false;
  const start = () => {
    if(n++ > 0 || shown) return;
    // answers from the cache come back at once; the bar waits a moment so they never make it blink
    clearTimeout(showT);
    showT = setTimeout(() => { if(n > 0 && !reduced){ shown = true; bar.className = 'tbar on'; root.classList.add('busy'); } }, 400);
  };
  const end = () => {
    if(--n > 0) return;
    n = 0; clearTimeout(showT);
    if(!shown) return;
    // keep it a little, so a quick run of requests is one smooth bar instead of several flashes
    showT = setTimeout(() => { if(n > 0) return; shown = false; root.classList.remove('busy'); bar.className = 'tbar on done'; setTimeout(() => { if(!shown) bar.className = 'tbar'; }, 450); }, 250);
  };
  const orig = rb;
  rb = function(sub, path, opts = {}){
    // only requests that someone is waiting for move the bar
    if(opts.low || opts.bg) return orig(sub, path, opts);
    start();
    const p = orig(sub, path, opts);
    p.then(end, end);
    return p;
  };
})();

/* ---------- liking: little hearts fly out and the post does a small hop ---------- */
function heartsFrom(el){
  if(reduced || !el) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for(let i = 0; i < 9; i++){
    const h = document.createElement('i'); h.className = 'fxh';
    const ang = (-90 + (Math.random() - .5) * 150) * Math.PI / 180, dist = 40 + Math.random() * 50;
    h.style.left = cx + 'px'; h.style.top = cy + 'px';
    h.style.setProperty('--c', ['#ff4d6d', '#ff8fa3', '#ffd166', '#4f8cff', '#ff4d6d'][i % 5]);
    document.body.append(h);
    h.animate([
      {transform:'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity:1},
      {transform:`translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(${.8 + Math.random() * .6}) rotate(${(Math.random() - .5) * 90}deg)`, opacity:1, offset:.6},
      {transform:`translate(calc(-50% + ${Math.cos(ang) * dist * 1.25}px), calc(-50% + ${Math.sin(ang) * dist * 1.25 + 30}px)) scale(.5)`, opacity:0}
    ], {duration:900 + Math.random() * 300, easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish = () => h.remove();
  }
}
function hop(card){
  if(reduced || !card) return;
  const img = card.querySelector('.ph img'); if(!img) return;
  img.animate([{transform:'scale(1)'}, {transform:'scale(1.06, .94) translateY(4px)'}, {transform:'scale(.97, 1.04) translateY(-10px)'}, {transform:'scale(1)'}],
    {duration:620, easing:'cubic-bezier(.3,1.6,.5,1)'});
}
const _toggleLike = toggleLike;
toggleLike = function(id, el){
  const on = !LIKE.mine.has(String(id));
  if(on){
    const btn = document.querySelector(`.msg [data-like="${CSS.escape(String(id))}"]`);
    heartsFrom(btn); hop(btn && btn.closest('.msg'));
  }
  return _toggleLike(id, el);
};

/* ---------- saving: the picture flies into the bookmark at the top ---------- */
function flyToSaved(card){
  if(reduced || !card) return;
  const img = card.querySelector('.ph img') || card.querySelector('img'); if(!img) return;
  const target = [$('#favBtn'), document.querySelector('#bnav [data-nav="favs"]'), document.querySelector('#lrail [data-nav="favs"]')].find(x => x && x.offsetParent);
  if(!target) return;
  const s = img.getBoundingClientRect(), d = target.getBoundingClientRect();
  const g = document.createElement('img'); g.src = img.src; g.className = 'fxfly';
  Object.assign(g.style, {left:s.left + 'px', top:s.top + 'px', width:s.width + 'px', height:s.height + 'px'});
  document.body.append(g);
  const dx = d.left + d.width / 2 - (s.left + s.width / 2), dy = d.top + d.height / 2 - (s.top + s.height / 2);
  g.animate([
    {transform:'translate(0,0) scale(1)', opacity:1, borderRadius:'16px'},
    {transform:`translate(${dx * .45}px, ${dy * .45 - 90}px) scale(.45) rotate(-8deg)`, opacity:1, borderRadius:'30px', offset:.5},
    {transform:`translate(${dx}px, ${dy}px) scale(.06) rotate(12deg)`, opacity:.6, borderRadius:'50%'}
  ], {duration:820, easing:'cubic-bezier(.5,0,.3,1)'}).onfinish = () => {
    g.remove();
    target.animate([{transform:'scale(1)'}, {transform:'scale(1.35) rotate(-10deg)'}, {transform:'scale(.92)'}, {transform:'scale(1)'}], {duration:520, easing:'cubic-bezier(.3,1.6,.5,1)'});
  };
}
const _toggleFav = toggleFav;
toggleFav = function(id, burstOn){
  const adding = !isFav(String(id));
  const card = document.querySelector(`.msg[data-id="${CSS.escape(String(id))}"]`);
  const r = _toggleFav(id, burstOn);
  // saved from the open details: the big picture flies, otherwise the card's
  if(adding && isFav(String(id))) flyToSaved(S.panel === 'outfit' && S.curId === String(id) && $('#oHero .ph img, #oHero img') ? $('#oHero') : card);
  return r;
};

/* ---------- a soft light follows the mouse over a card ---------- */
if(FX.fine){
  document.addEventListener('pointermove', e => {
    if(reduced) return;
    const c = e.target.closest && e.target.closest('.pfeed .post, #feed .msg');
    if(!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--gx', (e.clientX - r.left) + 'px'); c.style.setProperty('--gy', (e.clientY - r.top) + 'px');
  }, {passive:true});
}

/* ---------- buttons that lean towards the mouse ---------- */
if(FX.fine){
  document.addEventListener('pointermove', e => {
    const b = e.target.closest && e.target.closest('.btnp, #feedMore, .hdown');
    $$('.fxmag').forEach(x => { if(x !== b){ x.classList.remove('fxmag'); x.style.translate = ''; } });
    if(!b || reduced) return;
    const r = b.getBoundingClientRect();
    b.classList.add('fxmag');
    b.style.translate = `${((e.clientX - r.left) / r.width - .5) * 10}px ${((e.clientY - r.top) / r.height - .5) * 8}px`;
  }, {passive:true});
}

/* ---------- the big title: letters lift around the mouse, and the top melts away on scroll ---------- */
(function heroFx(){
  const t = $('.htitle'); if(!t) return;
  // split the words into letters, keeping the words' own rise-in animation
  t.setAttribute('aria-label', t.textContent.replace(/\s+/g, ' ').trim());
  t.querySelectorAll(':scope > span').forEach(w => { w.innerHTML = w.textContent.split(/( +)/).map(x => /^ +$/.test(x) || !x ? x : `<i class="wd">${[...x].map(c => `<b class="ch">${esc(c)}</b>`).join('')}</i>`).join(''); });
  const chars = [...t.querySelectorAll('.ch')];
  if(FX.fine) t.addEventListener('pointermove', e => {
    if(reduced) return;
    for(const c of chars){
      const r = c.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      const k = Math.max(0, 1 - d / 140);
      c.style.transform = k ? `translateY(${(-14 * k).toFixed(1)}px) rotate(${((e.clientX < r.left ? 1 : -1) * 8 * k).toFixed(1)}deg)` : '';
    }
  });
  t.addEventListener('pointerleave', () => chars.forEach(c => c.style.transform = ''));
  const body = $('.hbody'), rows = $$('#hmq .hrow');
  let last = scrollY, skew = 0;
  const onScroll = () => {
    if(reduced || S.mode !== 'empty'){ body.style.cssText = ''; return; }
    const y = scrollY, h = innerHeight;
    const k = Math.min(1, y / (h * .5));
    body.style.transform = `translateY(${y * .22}px) scale(${1 - k * .06})`;
    body.style.opacity = String(1 - k);
    skew += (y - last) * .4; last = y;
  };
  addEventListener('scroll', onScroll, {passive:true});
  // the heads lean with the scroll speed
  (function lean(){
    skew *= .9;
    if(!reduced) rows.forEach((r, i) => { r.style.translate = `${(i ? -1 : 1) * skew}px 0`; });
    requestAnimationFrame(lean);
  })();
})();

/* ---------- headings decode themselves when they come into view ---------- */
(function scramble(){
  if(!('IntersectionObserver' in window)) return;
  const GL = '!<>-_\\/[]{}=+*^?#ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  const run = el => {
    if(reduced) return;
    const node = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if(!node) return;
    const goal = node.textContent; let f = 0;
    const step = () => {
      f++;
      node.textContent = [...goal].map((c, i) => c === ' ' || i < f / 2 ? c : GL[Math.floor(Math.random() * GL.length)]).join('');
      if(f / 2 < goal.length) requestAnimationFrame(step); else node.textContent = goal;
    };
    step();
  };
  const io = new IntersectionObserver(es => { for(const e of es) if(e.isIntersecting){ io.unobserve(e.target); run(e.target); } }, {threshold:.6});
  const watch = () => document.querySelectorAll('.fhead2 h2, .asec h3, .xc h3, .xtitle').forEach(h => { if(!h.dataset.sc){ h.dataset.sc = 1; io.observe(h); } });
  watch(); new MutationObserver(() => { clearTimeout(watch.t); watch.t = setTimeout(watch, 120); }).observe($('#page'), {childList:true, subtree:true});
})();

/* ---------- shuffling: the posts flip away before the new ones come in ---------- */
(function shuffleFx(){
  const b = $('#feedShuffle'); if(!b) return;
  b.addEventListener('click', e => {
    if(reduced || b.dataset.go) return;
    const posts = $$('#pfeed .post').filter(p => { const r = p.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    if(!posts.length) return;
    e.stopImmediatePropagation();
    posts.forEach((p, i) => p.animate([{transform:'none', opacity:1}, {transform:`perspective(800px) rotateY(${i % 2 ? -90 : 90}deg) scale(.9)`, opacity:0}], {duration:380, delay:i * 45, easing:'cubic-bezier(.5,0,.75,0)', fill:'forwards'}));
    setTimeout(() => { b.dataset.go = 1; b.click(); delete b.dataset.go; }, 380 + posts.length * 45);
  }, true);
})();

/* ---------- a secret: type "drip" anywhere (not in a text box) and it rains players ---------- */
(function secret(){
  let typed = '';
  addEventListener('keydown', e => {
    if(e.target.closest && e.target.closest('input, textarea')) return;
    typed = (typed + (e.key || '').toLowerCase()).slice(-4);
    if(typed !== 'drip' || reduced) return;
    const heads = [...new Set([...FEED.pool.map(o => o.head), ...$$('#hmq img').map(i => i.src)].filter(Boolean))].slice(0, 30);
    if(!heads.length) return;
    toast('It’s raining drip', 'heart');
    for(let i = 0; i < 36; i++){
      const g = document.createElement('img'); g.src = heads[i % heads.length]; g.className = 'fxrain';
      const size = 36 + Math.random() * 40, x = Math.random() * innerWidth;
      Object.assign(g.style, {left:x + 'px', width:size + 'px', height:size + 'px'});
      document.body.append(g);
      g.animate([{transform:`translateY(-120px) rotate(0deg)`}, {transform:`translateY(${innerHeight + 140}px) rotate(${(Math.random() - .5) * 720}deg)`}],
        {duration:1800 + Math.random() * 1600, delay:Math.random() * 900, easing:'cubic-bezier(.45,0,.9,.6)'}).onfinish = () => g.remove();
    }
  });
})();

/* ---------- sparkles follow the mouse over the big search ---------- */
if(FX.fine){
  let lastS = 0;
  document.addEventListener('pointermove', e => {
    if(reduced || S.mode !== 'empty' || !e.target.closest || !e.target.closest('.hbody')) return;
    const now = performance.now(); if(now - lastS < 45) return; lastS = now;
    const s = document.createElement('i'); s.className = 'fxs';
    s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
    document.body.append(s);
    s.animate([{transform:'translate(-50%,-50%) scale(1) rotate(0deg)', opacity:.9}, {transform:`translate(calc(-50% + ${(Math.random() - .5) * 30}px), calc(-50% + ${10 + Math.random() * 24}px)) scale(0) rotate(160deg)`, opacity:0}],
      {duration:700, easing:'ease-out'}).onfinish = () => s.remove();
  }, {passive:true});
}

/* ---------- the buttons under an outfit's picture answer every tap ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.acts .act');
  if(!b || reduced) return;
  const kind = b.dataset.like != null ? 'like' : b.dataset.fav != null ? 'fav' : b.dataset.do || '';
  b.classList.remove('tap', 'tap-' + kind); void b.offsetWidth;
  b.classList.add('tap', 'tap-' + kind);
  setTimeout(() => b.classList.remove('tap', 'tap-' + kind), 700);
  // liking: hearts fly out of the button itself
  if(kind === 'like') setTimeout(() => { if(b.classList.contains('on')) heartsFrom(b); }, 30);
  // copying: the icon turns into a tick for a moment
  if((kind === 'ids' || kind === 'lua') && S.det[S.curId]){
    const sp = b.querySelector('span'), label = sp.textContent, svg = b.querySelector('svg');
    if(b.dataset.done) return;
    b.dataset.done = 1;
    const old = svg.outerHTML;
    svg.outerHTML = ic('check', 'tick');
    sp.textContent = 'Copied';
    b.classList.add('done');
    setTimeout(() => { const t = b.querySelector('svg'); if(t) t.outerHTML = old; sp.textContent = label; b.classList.remove('done'); delete b.dataset.done; }, 1400);
  }
}, true);
