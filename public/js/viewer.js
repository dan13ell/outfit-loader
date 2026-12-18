/* ================= media viewer ================= */
const V = {on:false, id:null, user:false};
function vTarget(){
  const top = 62, pad = mobile() ? 10 : 90;
  const s = Math.min(innerWidth - pad * 2, innerHeight - top - 30, 860);
  return {left:(innerWidth - s) / 2, top: top + (innerHeight - top - 30 - s) / 2, width:s, height:s};
}
function placeBox(r){ Object.assign($('#vBox').style, {left:r.left + 'px', top:r.top + 'px', width:r.width + 'px', height:r.height + 'px'}); }
function vInfo(){
  if(V.user){ $('#vName').textContent = S.user.displayName; $('#vSub').textContent = 'Current avatar'; $('#vPrev').classList.add('hide'); $('#vNext').classList.add('hide'); $('#vInfo').classList.add('hide'); return; }
  const o = findOutfit(V.id), i = S.view.findIndex(x => x.id === V.id);
  $('#vName').textContent = o ? o.name : '';
  $('#vSub').textContent = i >= 0 ? `${i + 1} of ${S.view.length}` : '';
  const multi = S.view.length > 1 && i >= 0;
  $('#vPrev').classList.toggle('hide', !multi); $('#vNext').classList.toggle('hide', !multi); $('#vInfo').classList.remove('hide');
}
function openViewer(src, from, isUser){
  if(!src) return toast('This outfit has no preview', 'info');
  hidePop();
  V.on = true; V.user = !!isUser;
  $('#vImg').src = src; vInfo();
  const t = vTarget(), b = $('#vBox');
  placeBox(t); b.style.visibility = 'visible';
  $('#viewer').classList.add('on'); $('#viewer').setAttribute('aria-hidden', 'false');
  if(from && !reduced){
    const s = from.getBoundingClientRect();
    b.animate([{transform:`translate(${s.left - t.left}px,${s.top - t.top}px) scale(${s.width / t.width})`, borderRadius:`${16 * t.width / s.width}px`}, {transform:'none', borderRadius:'18px'}], {duration:380, easing:'cubic-bezier(.2,.8,.2,1)'});
  }
}
function openOutfitViewer(id, from){ const o = findOutfit(String(id)); if(!o) return; V.id = o.id; openViewer(o.img, from, false); }
function closeViewer(){
  if(!V.on) return false;
  V.on = false;
  const v = $('#viewer'), b = $('#vBox'), t = vTarget();
  v.classList.remove('on'); v.setAttribute('aria-hidden', 'true');
  const target = V.user ? ((S.panel === 'user' && $('.hero2[data-viewer-user]')) || $('#prof .pbody[data-viewer-user]') || $('#prof .pav[data-viewer-user]')) : (S.panel === 'outfit' && S.curId === V.id ? $('#oHero') : null) || (cardOf(V.id) && cardOf(V.id).querySelector('.ph'));
  const hide = a => { a.onfinish = () => { b.style.visibility = 'hidden'; a.cancel(); }; };
  if(target && !reduced){
    const s = target.getBoundingClientRect();
    if(s.bottom > 0 && s.top < innerHeight && s.width){
      hide(b.animate([{transform:'none'}, {transform:`translate(${s.left - t.left}px,${s.top - t.top}px) scale(${s.width / t.width})`, borderRadius:`${16 * t.width / s.width}px`}], {duration:320, easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards'}));
      return true;
    }
  }
  hide(b.animate([{opacity:1, transform:'none'}, {opacity:0, transform:'scale(.9)'}], {duration:220, fill:'forwards'}));
  return true;
}
function vNav(d){
  if(!V.on || V.user || S.view.length < 2) return;
  let i = S.view.findIndex(o => o.id === V.id); if(i < 0) return;
  i = (i + d + S.view.length) % S.view.length;
  const o = S.view[i], b = $('#vBox');
  V.id = o.id;
  if(S.panel === 'outfit') openOutfit(o.id, d > 0 ? 'r' : 'l');
  if(reduced){ $('#vImg').src = o.img || ''; vInfo(); return; }
  b.animate([{transform:'none', opacity:1}, {transform:`translateX(${-d * 70}px) scale(.96)`, opacity:0}], {duration:150, easing:'ease-in'}).onfinish = () => {
    $('#vImg').src = o.img || ''; vInfo();
    b.animate([{transform:`translateX(${d * 70}px) scale(.96)`, opacity:0}, {transform:'none', opacity:1}], {duration:260, easing:'cubic-bezier(.2,.8,.2,1)'});
  };
}
$('#vClose').addEventListener('click', closeViewer);
$('#vbg').addEventListener('click', closeViewer);
$('#vPrev').addEventListener('click', () => vNav(-1));
$('#vNext').addEventListener('click', () => vNav(1));
$('#vDl').addEventListener('click', () => { const src = $('#vImg').src; const o = V.user ? null : findOutfit(V.id); download(src, (V.user ? safeName(S.user.name) + '-avatar' : safeName(o ? o.name : 'outfit')) + '.png'); });
$('#vInfo').addEventListener('click', () => { const id = V.id; closeViewer(); openOutfit(id); });
addEventListener('resize', () => { if(V.on) placeBox(vTarget()); moveInd(); });

/* ================= downloads & collage ================= */
async function download(url, name){
  try{
    const b = await (await fetch(url)).blob();
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Downloading ' + name, 'dl');
  }catch{ window.open(url, '_blank'); }
}
const safeName = s => String(s).replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'outfit';
function loadImg(src){ return new Promise(res => { if(!src) return res(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
async function collage(){
  const list = S.view.slice(0, 120);
  if(!list.length) return toast('Nothing to put in a collage yet', 'info');
  if(list.some(o => o.img === undefined)) return toast('Previews are still loading, one moment', 'info');
  toast('Building your collage…', 'grid');
  const dark = root.dataset.theme === 'dark';
  const C = dark ? {bg:'#0f0f0f', tile:'#212121', ph1:'#2c2c31', ph2:'#1b1b1f', ink:'#ffffff', sec:'#aaaaaa', acc:'#8774e1'} : {bg:'#d6e8f7', tile:'#ffffff', ph1:'#eaf2fb', ph2:'#cfdeef', ink:'#0f1419', sec:'#707579', acc:'#3390ec'};
  const cols = Math.min(8, Math.max(2, Math.ceil(Math.sqrt(list.length * 1.4)))), rows = Math.ceil(list.length / cols);
  const T = 240, P = 18, NH = 40, HEAD = 128;
  const W = cols * T + (cols + 1) * P, H = HEAD + rows * (T + NH) + (rows + 1) * P + 34;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
  await document.fonts.ready;
  const who = S.mode === 'favs' ? 'My saved outfits' : `${S.user.displayName}’s outfits`;
  x.fillStyle = C.ink; x.font = '500 48px Roboto, sans-serif'; x.fillText(who, P + 6, 72);
  x.fillStyle = C.sec; x.font = '400 22px Roboto, sans-serif';
  x.fillText(S.mode === 'favs' ? pl(list.length, 'outfit') : `@${S.user.name} · ${list.length} ${S.tab === 'saved' ? 'saved outfits' : 'outfits from bundles'}`, P + 6, 106);
  const imgs = await Promise.all(list.map(o => loadImg(o.img)));
  list.forEach((o, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const X = P + c * (T + P), Y = HEAD + P + r * (T + NH + P);
    x.save(); x.shadowColor = 'rgba(0,0,0,.12)'; x.shadowBlur = 10; x.shadowOffsetY = 2;
    x.fillStyle = C.tile; x.beginPath(); x.roundRect(X, Y, T, T + NH, 18); x.fill(); x.restore();
    x.save(); x.beginPath(); x.roundRect(X, Y, T, T, [18, 18, 0, 0]); x.clip();
    const g = x.createRadialGradient(X + T / 2, Y + T * .38, 10, X + T / 2, Y + T / 2, T * .75);
    g.addColorStop(0, C.ph1); g.addColorStop(1, C.ph2); x.fillStyle = g; x.fillRect(X, Y, T, T);
    if(imgs[i]) x.drawImage(imgs[i], X, Y, T, T);
    x.restore();
    x.fillStyle = C.ink; x.font = '500 17px Roboto, sans-serif';
    let n = o.name; while(x.measureText(n).width > T - 26 && n.length > 1) n = n.slice(0, -1);
    if(n !== o.name) n = n.slice(0, -1) + '…';
    x.fillText(n, X + 13, Y + T + 26);
  });
  x.fillStyle = C.acc; x.font = '500 16px Roboto, sans-serif'; x.fillText('Made with Outfit Loader', P + 6, H - 20);
  cv.toBlob(b => {
    if(!b) return toast('Could not save the collage', 'info');
    const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = `outfits-${safeName(S.mode === 'favs' ? 'saved' : S.user.name)}.png`;
    document.body.append(a); a.click(); a.remove(); toast('Collage saved', 'grid');
  }, 'image/png');
}
function randomOutfit(){ if(!S.view.length) return toast('No outfits to pick from', 'info'); const o = S.view[Math.floor(Math.random() * S.view.length)]; openOutfit(o.id); const c = cardOf(o.id); c && c.scrollIntoView({block:'center', behavior: reduced ? 'auto' : 'smooth'}); }
function doAction(k){
  const o = findOutfit(S.curId), d = S.det[S.curId];
  if(!o) return;
  if(k === 'dl') o.img ? download(o.img, safeName(o.name) + '.png') : toast('This outfit has no preview', 'info');
  else if(k === 'ids') d ? copy(d.assets.map(a => a.id).join(', '), `Copied ${pl(d.assets.length, 'item ID')}`) : toast('Still loading the outfit', 'info');
  else if(k === 'lua') d ? copy(luaOf(o, d), 'Studio code copied') : toast('Still loading the outfit', 'info');
}
