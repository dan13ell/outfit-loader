/* ================= v3: motion helpers ================= */
function vt(fn){
  if(reduced || !document.startViewTransition || document.hidden){ fn(); return Promise.resolve(); }
  root.classList.add('vt-page');
  const t = document.startViewTransition(fn);
  t.ready.catch(() => {});
  t.finished.catch(() => {}).finally(() => root.classList.remove('vt-page'));
  return t.updateCallbackDone.catch(() => {});
}
function countUp(el, to, f = fmt, dur = 1000){
  if(!el) return;
  if(reduced){ el.textContent = f(to); el.dataset.v = to; return; }
  const from = +(el.dataset.v || 0); el.dataset.v = to;
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = f(Math.round(from + (to - from) * e)); if(k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function particles(el, n = 16, colors = ['#ff4d6d', '#ff8a5b', '#5b8cff', '#39d0ff', '#ffc857', '#7cf0c8']){
  if(reduced || !el) return;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for(let i = 0; i < n; i++){
    const p = document.createElement('i'); p.className = 'pt';
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * Math.max(60, Math.min(150, r.width * .7));
    p.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i % colors.length]}`;
    document.body.append(p);
    p.animate([{transform:'translate(-50%,-50%) rotate(0) scale(1)', opacity:1}, {transform:`translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) rotate(${Math.random() * 540}deg) scale(0)`, opacity:0}],
      {duration:700 + Math.random() * 500, easing:'cubic-bezier(.16,1,.3,1)'}).onfinish = () => p.remove();
  }
}
function flyImage(fromEl, toEl){
  if(reduced || !fromEl || !toEl) return;
  const img = fromEl.querySelector('img');
  if(!img || !img.complete || !img.naturalWidth) return;
  const s = fromEl.getBoundingClientRect();
  if(!s.width || s.bottom < 0 || s.top > innerHeight) return;
  const g = document.createElement('div'); g.className = 'ghost';
  g.innerHTML = `<img src="${esc(img.src)}" alt="">`;
  Object.assign(g.style, {left:'0px', top:'0px', width:s.width + 'px', height:s.height + 'px', transformOrigin:'0 0'});
  document.body.append(g);
  toEl.classList.add('wait');
  // follow the destination every frame, so the image lands exactly where it ends up
  // even while the panel slides in and the page makes room for it
  const t0 = performance.now(), dur = 620, ease = x => 1 - Math.pow(1 - x, 4);
  const r0 = parseFloat(getComputedStyle(fromEl).borderRadius) || 16, r1 = parseFloat(getComputedStyle(toEl).borderRadius) || 16;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), q = ease(k), d = toEl.getBoundingClientRect();
    if(!document.body.contains(toEl) || !d.width){ g.remove(); return; }
    const x = s.left + (d.left - s.left) * q, y = s.top + (d.top - s.top) * q;
    const w = s.width + (d.width - s.width) * q, hh = s.height + (d.height - s.height) * q;
    g.style.transform = `translate(${x}px,${y}px)`;
    g.style.width = w + 'px'; g.style.height = hh + 'px';
    g.style.borderRadius = (r0 + (r1 - r0) * q) + 'px';
    if(k < 1) requestAnimationFrame(step);
    else { toEl.classList.remove('wait'); requestAnimationFrame(() => g.remove()); }
  };
  step(t0);
}
// cards and panels appear as they scroll into view
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  let k = 0;
  for(const en of es){
    if(!en.isIntersecting) continue;
    const el = en.target, dl = Math.min(k++, 14) * 45;
    el.style.transitionDelay = dl + 'ms';
    el.classList.add('in'); io.unobserve(el);
    setTimeout(() => { el.style.transitionDelay = ''; }, 800 + dl);
  }
}, {rootMargin:'0px 0px -5% 0px', threshold:.06}) : null;
function reveal(scope){
  const els = [...scope.querySelectorAll('.rv:not(.in)')];
  if(!io || reduced){ els.forEach(e => e.classList.add('in')); return; }
  els.forEach(e => io.observe(e));
}
// buttery wheel scrolling for the page
let sT = scrollY, sC = scrollY, sRaf = 0;
function sStep(){
  sC += (sT - sC) * .13;
  if(Math.abs(sT - sC) < .6){ sC = sT; scrollTo(0, sC); sRaf = 0; return; }
  scrollTo(0, sC); sRaf = requestAnimationFrame(sStep);
}
addEventListener('wheel', e => {
  if(reduced || e.ctrlKey || e.defaultPrevented || document.body.classList.contains('lock') || V.on) return;
  if(e.target.closest('.info,.sdrop,.pop,.viewer,pre,.iscroll,textarea,select')) return;
  if(Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  if(!sRaf){ sT = sC = scrollY; }
  const max = document.documentElement.scrollHeight - innerHeight;
  sT = Math.max(0, Math.min(max, sT + e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1)));
  if(!sRaf) sRaf = requestAnimationFrame(sStep);
}, {passive:false});
addEventListener('scroll', () => { if(!sRaf){ sT = sC = scrollY; } }, {passive:true});
