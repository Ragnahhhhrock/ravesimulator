// The phone interface: opens the sheets and the comment form that mobile.css lays out.
const $=id=>document.getElementById(id),body=document.body,root=$('experience');
const phone=matchMedia('(max-width:800px)');
const player=document.querySelector('.transport'),form=$('commentForm'),text=$('commentText');

function sheet(name){
 if(name)$('playlistPanel').hidden=true;
 if(name==='view')$('viewsBox').open=true;
 if(name)body.dataset.sheet=name;else delete body.dataset.sheet;
}
$('lineupTab').onclick=()=>sheet('lineup');
$('viewTab').onclick=()=>sheet('view');
$('playlistTab').onclick=()=>{sheet();$('playlistBtn').click()};
$('sheetClose').onclick=()=>sheet();
$('lineupMini').addEventListener('click',e=>{if(e.target.closest('button'))sheet()});
// On a phone the playing act opens the lineup sheet instead of the archive.
$('setInfo').addEventListener('click',e=>{if(!phone.matches)return;e.stopImmediatePropagation();sheet('lineup')},true);
$('archiveBtn').addEventListener('click',()=>sheet());
$('venue').addEventListener('pointerdown',()=>{if(!phone.matches)return;sheet();if(!$('playlistPanel').hidden)$('closePlaylist').click()});
addEventListener('keydown',e=>{if(e.key==='Escape')sheet()});

const commenting=on=>body.classList.toggle('commenting',on);
text.addEventListener('focus',()=>{commenting(true);if(phone.matches&&form.classList.contains('naming'))$('idArtist').focus()});
form.addEventListener('editing',()=>{sheet();commenting(true)});
form.addEventListener('posted',()=>commenting(false));
document.addEventListener('pointerdown',e=>{if(!form.contains(e.target)&&!form.classList.contains('editing'))commenting(false)});

const prompt=text.placeholder;
function fit(){
 text.placeholder=phone.matches?'Know this track? Name it…':prompt;
 if(!phone.matches){sheet();commenting(false)}
}
phone.addEventListener('change',fit);fit();

// Keep pop-ups above the player, and the player above the on-screen keyboard.
new ResizeObserver(()=>root.style.setProperty('--player-h',player.offsetHeight+'px')).observe(player);
const view=window.visualViewport;
function keyboard(){
 const gap=view.scale>1.01?0:Math.round(innerHeight-view.height-view.offsetTop);
 root.style.setProperty('--keyboard',(gap>80?gap:0)+'px');
}
view?.addEventListener('resize',keyboard);view?.addEventListener('scroll',keyboard);
