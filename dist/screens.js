// How the original footage and the 3D recreation share the window: side by side at the same size, or one large with the
// other in the small window. screens.css lays them out from body.sideBySide and body.footageMain. Both are only set while
// the footage is showing; with neither, the recreation fills the window.
const $=id=>document.getElementById(id),body=document.body;
const glow=$('footageGlow'),ink=glow.getContext('2d',{alpha:false});
const GROW='M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5',PAIR='M2 5h7v10H2zM11 5h7v10h-7z';
let large='',watching=false,sceneOpen=true; // large: '' for side by side, 'footage' or 'scene'

function layout(){
 const side=watching&&sceneOpen&&!large,main=watching&&!side&&(!sceneOpen||large==='footage');
 body.classList.toggle('sideBySide',side);
 body.classList.toggle('footageMain',main);
 body.classList.toggle('sceneHidden',main&&!sceneOpen);
 $('sceneBar').hidden=!side&&!main||!sceneOpen;$('sceneShow').hidden=!main||sceneOpen;glow.hidden=!side&&!main;
 for(const [id,name] of [['sceneSwap','3D recreation'],['footageSwap','footage']]){
  const b=$(id);b.title=side?`Enlarge ${name}`:'Show side by side';b.setAttribute('aria-label',b.title);
  b.querySelector('path').setAttribute('d',side?GROW:PAIR);
 }
}
export const footageMain=()=>body.classList.contains('footageMain');
export const sideBySide=()=>body.classList.contains('sideBySide');
export const sceneVisible=()=>!body.classList.contains('sceneHidden');
// Makes one picture large or, when one already is, puts them back side by side.
export function swapScreens(which){large=large?'':which;sceneOpen=true;layout()}
// The footage monitor says when it is on screen; without it the recreation takes the whole window.
export function setWatching(on){if(on&&!watching)large='';watching=on;layout()}
// Fills the space round the 4:3 picture with its own colours. Each frame is mixed in slowly, so strobes in the
// footage do not flash the whole window.
export function drawGlow(picture){
 if(glow.hidden||!picture)return;
 ink.globalAlpha=.04;ink.drawImage(picture,0,0,glow.width,glow.height);
}
$('sceneSwap').onclick=()=>swapScreens('scene');$('footageSwap').onclick=()=>swapScreens('footage');
$('sceneHide').onclick=()=>{sceneOpen=false;layout();$('sceneShow').focus({preventScroll:true})};
$('sceneShow').onclick=()=>{large='';sceneOpen=true;layout();$('sceneHide').focus({preventScroll:true})};
