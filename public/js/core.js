/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => new Intl.NumberFormat('en-US').format(n);
const pl = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
const store = {
  get(k, d){ try{ const v = localStorage.getItem('ol.' + k); return v == null ? d : JSON.parse(v); }catch{ return d; } },
  set(k, v){
    const t = JSON.stringify(v);
    try{ localStorage.setItem('ol.' + k, t); }
    catch{ try{ const ks = []; for(let i = 0; i < localStorage.length; i++){ const x = localStorage.key(i); if(x && x.startsWith('olc:')) ks.push(x); } ks.slice(0, Math.ceil(ks.length / 2)).forEach(x => localStorage.removeItem(x)); localStorage.setItem('ol.' + k, t); }catch{} }
  }
};
// outfit IDs can be 16 digits long – keep them as strings so no precision is lost
const J = t => JSON.parse(t.replace(/("(?:id|targetId|userOutfitId|outfitId)"\s*:\s*)(\d{16,})/g, '$1"$2"'));
// animations ignore the operating system's "reduce motion" setting; there's an in-app switch instead
let reduced = !!store.get('calm', false);
root.classList.toggle('calm', reduced);
const mobile = () => innerWidth <= 760;
const wide = () => innerWidth >= 1200;

/* ================= icons ================= */
const I = {
  compass:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  share:'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5',
  image:'M4 5h16v14H4zM4 15l4-4 5 5 3-3 4 4M15 9h.01',
  list:'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  motion:'M3 12h4l3-7 4 14 3-7h4',
  menu:'M4 7h16M4 12h16M4 17h16',
  search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4', close:'M6 6l12 12M18 6 6 18', more:'M12 5.5h.01M12 12h.01M12 18.5h.01',
  back:'M19 12H5M11 6l-6 6 6 6', bookmark:'M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z', moon:'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  gear:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.5h.01', at:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1',
  hash:'M5 9h14M5 15h14M10 4 8 20M16 4l-2 16', cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  people:'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3.5 5.5',
  eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  link:'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1',
  ext:'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5', copy:'M9 9h11v11H9zM5 15H4V4h11v1',
  dl:'M12 4v12M6 11l6 6 6-6M4 20h16', dice:'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', heart:'M12 20s-7-4.4-9-9C1.6 7.6 3.6 4.5 7 4.5c2 0 3.5 1 5 2.8 1.5-1.8 3-2.8 5-2.8 3.4 0 5.4 3.1 4 6.5-2 4.6-9 9-9 9z',
  code:'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', sort:'M4 6h16M7 12h10M10 18h4', chevL:'M15 5l-7 7 7 7', chevR:'M9 5l7 7-7 7', chevU:'M5 15l7-7 7 7', chevD:'M5 9l7 7 7-7',
  check:'M5 12l5 5 9-10', plus:'M12 5v14M5 12h14', flame:'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.5-5 .2 1.6 1 2.6 2 3 0-3 .5-5.5.5-8z', star:'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z', clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', pup:'M4 18h4M4 13h7M4 8h10M18 20V5m-3.5 3.5L18 5l3.5 3.5', pdown:'M4 6h4M4 11h7M4 16h10M18 4v15m-3.5-3.5L18 19l3.5-3.5', palette:'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01',
  wifi:'M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M2 9a15 15 0 0 1 20 0', user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  tag:'M3 12V4h8l9 9-8 8-9-9zM7.5 7.5h.01', trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', size:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', none:''
};
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n] || ''}"/></svg>`;
const VER = '<svg class="vb" viewBox="0 0 24 24" aria-label="Verified"><path style="fill:var(--primary)" d="m12 1 2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 23l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 13 2.1 9.8l3-1.7.9-3.3 3.4.4z"/><path d="m7.5 12.2 3 3 6-6.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$$('[data-ic]').forEach(e => { if(e.tagName === 'SPAN' && !e.childElementCount) e.outerHTML = ic(e.dataset.ic); else e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic)); });

/* ================= avatars ================= */
const COLS = [['#ff885e','#ff516a'],['#ffcd6a','#ffa85c'],['#82b1ff','#5f7bff'],['#a0de7e','#54cb68'],['#53edd6','#28c9b7'],['#72d5fd','#2a9ef1'],['#e0a2f3','#d669ed']];
const hsh = s => { let h = 0; for(const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const initials = s => (String(s).replace(/[^\p{L}\p{N} _]/gu, '').split(/[\s_]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('') || '?').toUpperCase();
function avHtml(name, img, extra = ''){
  const c = COLS[hsh(name) % COLS.length];
  return `<div class="av" style="--c1:${c[0]};--c2:${c[1]}" ${extra}>${esc(initials(name))}${img ? `<img src="${esc(img)}" alt="" onerror="this.remove()">` : ''}</div>`;
}

/* ================= toast & clipboard ================= */
let toastT;
function toast(msg, icon = 'check'){
  const t = $('#toast');
  t.innerHTML = ic(icon) + '<span></span>';
  t.lastChild.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400);
}
async function copy(text, msg = 'Copied to clipboard'){
  try{ await navigator.clipboard.writeText(text); }
  catch{ const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); try{ document.execCommand('copy'); }catch{} ta.remove(); }
  toast(msg, 'copy');
}
async function pool(items, n, fn){
  let i = 0;
  const run = async () => { while(i < items.length){ const k = i++; try{ await fn(items[k], k); }catch(e){ console.warn(e); } } };
  await Promise.all(Array.from({length: Math.min(n, items.length)}, run));
}
