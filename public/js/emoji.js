/* ================= v3: mascot ================= */
// Google's Noto animated emoji (CC BY 4.0), drawn with the small Lottie player only when they're on screen
const EMOB = c => `https://fonts.gstatic.com/s/e/notoemoji/latest/${c}/`;
function emo(c, cls = ''){ return `<span class="emo ${cls}" data-emo="${c}" aria-hidden="true"></span>`; }
function mascot(state = 'wave'){ const E = {wave:'1f44b', search:'1f9d0', sad:'1f97a', love:'1f60d', think:'1f914', party:'1f973', money:'1f911', melt:'1fae0', eyes:'1f440'}; return emo(E[state] || E.wave); }
let lottieP;
function loadLottie(){
  return lottieP || (lottieP = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie_light.min.js';
    sc.onload = () => window.lottie ? res(window.lottie) : rej(new Error('no lottie'));
    sc.onerror = () => rej(new Error('lottie failed'));
    document.head.append(sc);
  }));
}
const EJ = new Map(), EMOS = new Set();
const emoJson = c => EJ.get(c) || (EJ.set(c, fetch(EMOB(c) + 'lottie.json').then(r => { if(!r.ok) throw new Error('emoji'); return r.json(); })), EJ.get(c));
async function mountEmo(el){
  if(el._anim){ if(!reduced) el._anim.play(); return; }
  if(el._busy) return;
  el._busy = true;
  const c = el.dataset.emo;
  try{
    const [L, data] = await Promise.all([loadLottie(), emoJson(c)]);
    if(!el.isConnected) return;
    el.textContent = '';
    el._anim = L.loadAnimation({container:el, renderer:'svg', loop:true, autoplay:!reduced, animationData:JSON.parse(JSON.stringify(data))});
    EMOS.add(el);
  }catch{ el.innerHTML = `<img src="${EMOB(c)}emoji.svg" alt="">`; }
}
const emoIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for(const en of es){ const el = en.target; if(en.isIntersecting) mountEmo(el); else if(el._anim) el._anim.pause(); }
}, {rootMargin:'120px'}) : null;
function hydrateEmo(){
  document.querySelectorAll('.emo[data-emo]:not([data-on])').forEach(el => { el.dataset.on = '1'; emoIO ? emoIO.observe(el) : mountEmo(el); });
  for(const el of EMOS) if(!el.isConnected){ try{ el._anim.destroy(); }catch{} EMOS.delete(el); }
}
new MutationObserver(() => { clearTimeout(hydrateEmo.t); hydrateEmo.t = setTimeout(hydrateEmo, 30); }).observe(document.documentElement, {childList:true, subtree:true});
setTimeout(() => { loadLottie().catch(() => {}); emoJson('2764_fe0f').catch(() => {}); }, 1200);
function mascotSvg(state = 'wave'){
  const skin = '#F6C9A3', pants = '#283250', ink = '#16161d';
  const mouth = state === 'sad' ? `<path d="M60 40q10-7 20 0" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M55 16l8 3M85 16l-8 3" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/><path class="mz-tear" d="M85 30q3 5 0 7q-3-2 0-7z" fill="#7cc8ff"/>`
    : `<path d="M59 33q11 9 22 0" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
  const glass = state === 'search' ? '<g><circle cx="118" cy="114" r="12" fill="rgba(57,208,255,.22)" stroke="#e8eef9" stroke-width="4"/><path d="M126 123l9 9" stroke="#e8eef9" stroke-width="5" stroke-linecap="round"/></g>' : '';
  const hearts = state === 'love' ? '<g class="mz-hearts"><path class="h1" d="M26 40c-5-7 5-12 7-5 2-7 12-2 7 5l-7 7z" fill="#ff4d6d"/><path class="h2" d="M106 26c-5-7 5-12 7-5 2-7 12-2 7 5l-7 7z" fill="#ff8a5b"/><path class="h3" d="M118 66c-4-6 4-10 6-4 2-6 10-2 6 4l-6 6z" fill="#ff4d8f"/></g>' : '';
  return `<svg class="mz mz-${state}" viewBox="0 0 140 182" aria-hidden="true">
    <defs><linearGradient id="mzg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4F8CFF"/><stop offset="1" stop-color="#4F8CFF"/></linearGradient></defs>
    <ellipse class="mz-sh" cx="70" cy="176" rx="34" ry="5" fill="rgba(0,0,0,.4)"/>
    <g class="mz-body">
      <rect x="41" y="106" width="28" height="62" rx="6" fill="${pants}"/><rect x="71" y="106" width="28" height="62" rx="6" fill="${pants}"/>
      <rect x="38" y="48" width="64" height="61" rx="9" fill="url(#mzg)"/>
      <g class="mz-arml"><rect x="16" y="49" width="20" height="56" rx="7" fill="${skin}"/></g>
      <g class="mz-armr"><rect x="104" y="49" width="20" height="56" rx="7" fill="${skin}"/>${glass}</g>
      <g class="mz-head"><rect x="46" y="7" width="48" height="41" rx="13" fill="${skin}"/>
        <g class="mz-eyes"><ellipse class="mz-eye" cx="61" cy="25" rx="3.3" ry="4.7" fill="${ink}"/><ellipse class="mz-eye" cx="79" cy="25" rx="3.3" ry="4.7" fill="${ink}"/></g>
        ${mouth}<circle cx="53" cy="34" r="3.6" fill="#ff8fa3" opacity=".55"/><circle cx="87" cy="34" r="3.6" fill="#ff8fa3" opacity=".55"/></g>
    </g>${hearts}</svg>`;
}
