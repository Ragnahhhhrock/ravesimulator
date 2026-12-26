// Which picture is the main screen: the original footage, with the 3D recreation in the small window, or the other
// way round. screens.css lays both out from body.footageMain, which is only set while the footage is showing.
const $=id=>document.getElementById(id),body=document.body;
const glow=$('footageGlow'),ink=glow.getContext('2d',{alpha:false});
let wanted=true,watching=false,sceneOpen=true;

function layout(){
 const main=wanted&&watching;
 body.classList.toggle('footageMain',main);
 body.classList.toggle('sceneHidden',main&&!sceneOpen);
 $('sceneBar').hidden=!main||!sceneOpen;$('sceneShow').hidden=!main||sceneOpen;glow.hidden=!main;
}
export const footageMain=()=>body.classList.contains('footageMain');
export const sceneVisible=()=>!body.classList.contains('sceneHidden');
export function swapScreens(){wanted=!wanted;sceneOpen=true;layout()}
// The footage monitor says when it is on screen; without it the recreation takes the main screen back.
export function setWatching(on){watching=on;layout()}
// Fills the space round the 4:3 picture with its own colours. Each frame is mixed in slowly, so strobes in the
// footage do not flash the whole window.
export function drawGlow(picture){
 if(glow.hidden||!picture)return;
 ink.globalAlpha=.04;ink.drawImage(picture,0,0,glow.width,glow.height);
}
$('sceneSwap').onclick=$('footageSwap').onclick=swapScreens;
$('sceneHide').onclick=()=>{sceneOpen=false;layout();$('sceneShow').focus({preventScroll:true})};
$('sceneShow').onclick=()=>{sceneOpen=true;layout();$('sceneHide').focus({preventScroll:true})};
