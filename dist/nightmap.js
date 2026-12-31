// A small floor plan over the scene, showing where the camcorder was and which way it faced as the night plays.
// The visitor can hide it; the choice is kept in this browser.
import {PLAN} from './plan.js';
// Mal's own link ends in #key=..., for the camera map. Keep the key in this browser and take it out of the address.
{const k=/^#key=([0-9a-f]{32})$/.exec(location.hash);if(k){try{localStorage.setItem('cameraMapKey',k[1])}catch{}history.replaceState(null,'',location.pathname+location.search)}}
const NS='http://www.w3.org/2000/svg',D=180/Math.PI,KEY='nightMap';
const FIXTURES={stage:'#6b5a86',djbox:'#c2574f',bar:'#9a4a66','bar-corner':'#9a4a66','bar-side':'#9a4a66','low-wall':'#8d7f9c','brick-wall':'#8d7f9c','stack-left':'#15121f','stack-right':'#15121f','lights-desk':'#6b5a86','podium-1':'#6b5a86','podium-2':'#6b5a86'};

// items: the movable objects in main.js, so that the plan shows them where the scene has them.
// onFix runs when the visitor leaves for the camera map (dist/camera-map) and returns the moment to open it at.
export function nightMap(items,onFix){
 const $=id=>document.getElementById(id),panel=$('nightMap'),show=$('mapShow'),svg=$('mapPlan');
 const el=(n,a,p=svg,t)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(t)e.textContent=t;p.append(e);return e};
 let open=true,started=false,last='';try{open=localStorage.getItem(KEY)!=='off'}catch{}
 for(const [x,w] of [[-32,14],[12.2,8]])el('rect',{x,y:-17.4,width:w,height:41.6,fill:'#231e33'});
 for(const d of [PLAN.hall,PLAN.entry,PLAN.room])el('path',{d,fill:'#3d3553'});
 el('rect',{x:-25.6,y:14.25,width:5.1,height:8,fill:'#352e48'});
 for(const id in FIXTURES){const n=items.get(id)?.now;if(n)el('rect',{x:-n.w/2,y:-n.d/2,width:n.w,height:n.d,fill:FIXTURES[id],transform:`translate(${n.x} ${n.z}) rotate(${n.turn})`})}
 el('path',{d:PLAN.walls,fill:'none',stroke:'#a99fc0','stroke-width':.4,'stroke-linejoin':'round'});
 for(const [x,y,t] of [[1,-13.3,'STAGE'],[-10,-7.2,'DJ'],[2.5,18.3,'BAR'],[1.5,1.5,'DANCE FLOOR']])el('text',{x,y,'text-anchor':'middle'},svg,t);
 const cam=el('g',{}),beam=el('path',{fill:'#cdf64d','fill-opacity':.32},cam);el('circle',{r:1.15,fill:'#cdf64d',stroke:'#100e18','stroke-width':.35},cam);
 const layout=()=>{panel.hidden=!started||!open;show.hidden=!started||open};
 const set=on=>{open=on;try{localStorage.setItem(KEY,on?'on':'off')}catch{}layout();(on?$('mapHide'):show).focus({preventScroll:true})};
 $('mapHide').onclick=()=>set(false);show.onclick=()=>set(true);
 $('mapFix').onclick=()=>{$('mapFix').href='camera-map/?t='+onFix().toFixed(1)};
 // pose is an eyePath row: [night second, x, y, z, yaw, pitch, vertical field of view]
 return{update(pose){
  if(!started){started=true;layout()}
  if(!open)return;
  const [,x,,z,yaw,,fov]=pose,h=Math.atan(Math.tan(fov/D/2)*4/3),r=9,key=[x,z,yaw,fov].map(v=>v.toFixed(3)).join();if(key===last)return;last=key;
  cam.setAttribute('transform',`translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${(-yaw*D).toFixed(1)})`);
  const a=(Math.sin(h)*r).toFixed(2),b=(-Math.cos(h)*r).toFixed(2);beam.setAttribute('d',`M0 0L${-a} ${b}A${r} ${r} 0 0 1 ${a} ${b}Z`);
  // The plan frames the building and slides across when the camera goes outside.
  svg.setAttribute('viewBox',`${x<-19.5?-30.5:x>12?-17.5:-21.3} -17.2 34.6 41.2`)}}}
