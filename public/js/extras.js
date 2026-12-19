/* ================= v6: pricing, layouts, groups panel, feed ================= */
S.val = {}; S.layout = store.get('layout', 'grid'); S.groups = [];
async function priceList(list){
  const todo = list.filter(o => S.val[o.id] == null && !String(o.id).startsWith('cur-'));
  if(!todo.length || S.pricing) return;
  S.pricing = true;
  const tok = S.token; let done = list.length - todo.length;
  try{
    await pool(todo, 4, async o => {
      if(tok !== S.token) return;
      const d = await getDetail(o.id, true);
      // the same price as the outfit's details: bundles (body, head, shoes, animations) count once
      S.val[o.id] = (await priceAssets(d.assets, true)).sum; done++;
      if(tok !== S.token) return;
      paintMeta(o);
      const pi = S.sort === 'value' && $('#fPill'); if(pi) pi.textContent = `Pricing outfits… ${Math.round(done / list.length * 100)}%`;
    });
  }finally{ S.pricing = false; }
  if(tok === S.token && S.sort === 'value' && S.mode !== 'empty') renderFeed('up');
}
function drawViewBtn(){
  const b = $('#cView'); if(!b) return;
  b.innerHTML = ic(S.layout === 'list' ? 'grid' : 'list');
  b.title = S.layout === 'list' ? 'Show as grid' : 'Show as list';
}
function toggleLayout(){
  S.layout = S.layout === 'list' ? 'grid' : 'list'; store.set('layout', S.layout);
  const b = $('#cView'); b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip');
  drawViewBtn();
  vt(() => renderFeed());
}
function openGroups(){
  if(!S.groups.length) return;
  S.panel = 'groups'; markSel(); openPanel();
  $('#iTitle').textContent = `Groups · ${fmt(S.groups.length)}`;
  $('#iNav').classList.add('hide');
  $('#iScroll').scrollTop = 0;
  $('#iScroll').innerHTML = `<div class="ibody"><div class="glist" style="padding:6px 10px 16px">${S.groups.map(g => `<a class="gr" href="https://www.roblox.com/groups/${g.group.id}" target="_blank" rel="noopener"><div class="gi" data-pgid="${g.group.id}">${esc(initials(g.group.name))}</div><div class="cb"><b>${esc(g.group.name)}${g.group.hasVerifiedBadge ? VER : ''}</b><small>${esc(g.role.name)} · ${fmtShort(g.group.memberCount || 0)} members</small></div></a>`).join('')}</div></div>`;
  thumbs('group', S.groups.map(g => g.group.id), '150x150').then(r => { for(const g of S.groups){ const el = document.querySelector(`[data-pgid="${g.group.id}"]`); if(el && r[g.group.id]) el.innerHTML = `<img src="${esc(r[g.group.id])}" alt="">`; } }).catch(() => {});
}
