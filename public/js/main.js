/* ================= start ================= */
if(mobile()) sq.placeholder = 'Search users';
renderPeers();
updateFavBadge();
reveal(document);
const r0 = curRoute(), home0 = !/^\/(u\/|@)/.test(r0) && r0 !== '/saved';
document.body.classList.toggle('onhome', home0);
drawFollowRail(); syncFtabs(); setTimeout(refreshFollowHeads, 4000);
if(home0) homeFeed(false);
heroStats();
if(feedIO) feedIO.observe($('#fmore'));
handleRoute();
// side columns: stick to the top when short, to the bottom when taller than the window
function stickRails(){
  for(const r of [$('#lrail'), document.querySelector('.rrail')]){
    if(!r || !r.offsetHeight) continue;
    const hh = r.offsetHeight, room = innerHeight - 80;
    r.style.top = hh > room ? Math.round(innerHeight - hh - 16) + 'px' : '80px';
  }
}
addEventListener('resize', stickRails);
if('ResizeObserver' in window){ const ro = new ResizeObserver(stickRails); [$('#lrail'), document.querySelector('.rrail')].forEach(r => r && ro.observe(r)); }
stickRails();
