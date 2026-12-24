import {performerLabels} from './labels.js';
import {sets,currentSet,cueTime,paIn,paOut,packerIn} from './lineup.js';
import {tracks,trackCount,trackName,currentTrack} from './tracklist.js';
import {initComments,commentsTick,playlistAt} from './comments.js';
import {cameraMonitor} from './camera.js';
import * as THREE from './vendor/three.module.js';
import {track} from './track.js';
const launchLinks=document.querySelector('.launch-links');
document.getElementById('intro').append(launchLinks.cloneNode(true));
document.querySelector('.drawer-head').after(launchLinks.cloneNode(true));
const $=id=>document.getElementById(id), TAU=Math.PI*2, clamp=THREE.MathUtils.clamp;
const rng=(seed=1997)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const rand=rng(), pick=a=>a[Math.floor(rand()*a.length)], range=(a,b)=>a+rand()*(b-a);
const scene=new THREE.Scene();scene.background=new THREE.Color('#16101f');scene.fog=new THREE.FogExp2('#16101f',.046);
let renderer, software=false;const probe=document.createElement('canvas');let gl=null;try{gl=probe.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});}catch(e){}
if(gl){try{renderer=new THREE.WebGLRenderer({canvas:probe,context:gl,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){software=true}}else software=true;
if(software){const c=document.createElement('canvas');const g=c.getContext('2d');renderer={domElement:c,capabilities:{getMaxAnisotropy:()=>1},pixelRatio:1,setPixelRatio(v){this.pixelRatio=Math.min(v,1)},setSize(w,h){c.width=w;c.height=h},render(){drawSoftware(g,c.width,c.height)}};document.body.classList.add('software');}

renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;$('venue').appendChild(renderer.domElement);
const cam=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.07,68);cam.rotation.order='YXZ';let yaw=0,pitch=.045,free=false,house=false,safe=matchMedia('(prefers-reduced-motion: reduce)').matches;
const poses={floor:[0,1.89,4,0,.062],front:[0,1.82,-8.35,0,.09],side:[-4.3,2.52,-10.32,-1.34,-.13],booth:[-9.975,3.51,-7.94,0,-.56],duo:[0,2.45,-6.84,0,-.138],back:[0,3.35,10.9,0,-.19],bar:[1.55,1.79,9.96,Math.PI,-.025],wall:[0,2.39,9.26,0,-.014],audience:[.45,2.65,-10.088,Math.PI,-.104],tattoo:[-18.0,1.41,15.6,0,-.235],tech:[9.5,2.47,-10.51,.12,-.49],massage:[-16.2,1.62,17.86,-.75,-.22],rail:[1.76,1.7,12.63,.205,-.249],street:[-26.85,1.75,1.72,-Math.PI/2,.027],tickets:[-17.3,1.69,2.2,-.25,.0],room:[-12.8,1.72,-12.51,-.69,-.19],after:[1.54,2.31,-7.02,.09,-.115],rig:[.14,2.34,-5.66,-.88,.105],synth:[-3.64,3.41,-14.81,Math.PI,-.66],high:[-5,3.9,7.5,-.26,-.16],fly:[4.2,3.9,5,0,-.3],eye:[6,2.5,-12.4,-1.2,-.05]};
// Camcorder-style zoom: 1x is the normal 72 degree view.
let zoom=1,autoZ=1;function applyFov(){cam.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(Math.PI/5)/(zoom*autoZ)));cam.updateProjectionMatrix()}function setZoom(z){zoom=clamp(z,.6,5);applyFov();const l=document.getElementById('zoomLevel');if(l)l.textContent=(zoom<9.95?zoom.toFixed(1):zoom.toFixed(0))+'×'}
// Fly-through view (Mal): the camera flies a race track circuit over the crowd, two straights down the sides of the
// dancefloor joined by a banked turn at the stage end and another at the rear. It looks where it is going; dragging
// turns the head without leaving the circuit, and walking takes over as a free camera from where it is.
// Fly-through: three flight patterns that take turns, one lap each. A race track circuit over the crowd, a
// figure 8 across the dance floor, and a run from the stage to the back of the room that turns round and
// comes back. Each pattern is a closed line of points walked by distance; a change of pattern is blended.
const flyOff=[0,0];let flyRoll=0,flySet=null,flyPat=0,flyS=0,flyPrev=null,flyMix=1;
function flyTrack(R,z0,z1,n=240){ // stadium: down the room at x=R, round the stage end, back at x=-R, round the rear
 const st=z1-z0,arc=Math.PI*R,L=2*st+2*arc,pts=[];
 for(let i=0;i<n;i++){let u=i/n*L;
  if(u<st)pts.push([R,z1-u]);
  else if((u-=st)<arc)pts.push([R*Math.cos(u/R),z0-R*Math.sin(u/R)]);
  else if((u-=arc)<st)pts.push([-R,z0+u]);
  else{u-=st;pts.push([-R*Math.cos(u/R),z1+R*Math.sin(u/R)])}}
 return pts}
const flyPaths=[flyTrack(4.2,-4.5,5),
 Array.from({length:240},(_,i)=>{const a=i/240*2*Math.PI;return [4.3*Math.sin(2*a),.3-5.4*Math.sin(a)]}),
 flyTrack(1.15,-8.2,10.6)
].map(pts=>{const cum=[0];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];cum.push(cum[i]+Math.hypot(b[0]-a[0],b[1]-a[1]))}return {pts,cum,len:cum[pts.length]}});
function flyAt(k,u){
 const {pts,cum,len}=flyPaths[k],n=pts.length;u=(u%len+len)%len;let lo=0,hi=n;
 while(hi-lo>1){const m=lo+hi>>1;if(cum[m]<=u)lo=m;else hi=m}
 const f=(u-cum[lo])/(cum[lo+1]-cum[lo]||1),a=pts[lo],b=pts[(lo+1)%n];return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
}
function flyPoint(d){
 const p=flyAt(flyPat,flyS+d);if(!flyPrev||flyMix>=1)return p;
 const q=flyAt(flyPrev[0],flyPrev[1]+d),e=flyMix*flyMix*(3-2*flyMix);return [q[0]+(p[0]-q[0])*e,q[1]+(p[1]-q[1])*e]
}
function flyStep(dt){
 if(flySet){flyOff[0]+=yaw-flySet[0];flyOff[1]=clamp(flyOff[1]+pitch-flySet[1],-.7,.9)}
 const v=dt*(safe?1.4:4.6);flyS+=v;if(flyPrev){flyPrev[1]+=v;flyMix=Math.min(1,flyMix+dt/(safe?9:3.2))}
 if(flyS>=flyPaths[flyPat].len&&flyMix>=1){flyPrev=[flyPat,flyS];flyPat=(flyPat+1)%flyPaths.length;flyS=0;flyMix=0}
 const [x,z]=flyPoint(0),[ax,az]=flyPoint(1.8),[bx,bz]=flyPoint(3.6);
 const h0=Math.atan2(-(ax-x),-(az-z)),h1=Math.atan2(-(bx-ax),-(bz-az)),turn=Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0));
 cam.position.set(x,3.75+.3*Math.cos(4*Math.PI*flyS/flyPaths[flyPat].len),z);flyRoll+=((safe?0:clamp(turn*.55,-.3,.3))-flyRoll)*Math.min(1,dt*3);
 yaw=h0+flyOff[0];pitch=-.3+flyOff[1];flySet=[yaw,pitch]
}
// No viewpoint stands still: each one pans, sways and eases in and out around its position, and some punch
// in and out with a fast zoom like the camcorder did. The movement stops as soon as the visitor looks around
// or walks, and is left out under reduced motion.
// Mal: the DJ box and Ultra-Sonic views orbit the performers with rapid zooms in and out. Each orbit is an arc that
// swings back and forth, because a full circle would pass through the box's rear wall or the stage banner.
const camMoves={floor:{pan:.34,sway:.7,dolly:.9},front:{pan:.42,sway:.9,dolly:.25,zoom:2},audience:{pan:.38,sway:.7,dolly:.3},booth:{orbit:[-10.475,2.45,-10.61],r:3.3,h:3.15,mid:.5,amp:.74,w:.33,zoom:2.3},duo:{orbit:[0,2.3,-11.9],r:5.3,h:3.1,mid:0,amp:1.3,w:.27,zoom:2.4},back:{pan:.52,sway:.5,dolly:.4,zoom:2.4},high:{pan:.34,sway:.8,dolly:.8},rig:{pan:.3,sway:.4,dolly:.3}};
// The camcorder's own path, section by section (see docs/camera-sync.md for which sections are done), worked out shot by shot from what each frame shows
// (stage edge, DJ box, turntables, phone shelf, CD cabinet, wall banners) and Mal's notes on where each shot was
// taken. Each row is [second, x, y, z, yaw, pitch, field of view, 1 if the footage cuts here]. Positions are
// estimates to about a metre; hand shake is left out.
const eyePath=[[0,6,2.5,-12.4,-1.2,-.05,32,1],[4.5,6,2.5,-12.4,-1.25,-.05,32],[5.5,5.6,2.5,-12.2,-.7,-.03,32],[7,5.6,2.5,-12.2,-.6,0,32],
 [7.6,-9.6,2.45,-12.75,1.57,-.02,36,1],[9.6,-9.6,2.45,-12.75,1.5,-.02,36],[11,-6,2.5,-11.1,-2.15,-.2,56,1],[15.5,-6,2.5,-11.1,-2.05,-.14,56],
 [16,-5.4,2.5,-11.2,1.45,-.03,28,1],[19.6,-5.4,2.5,-11.2,1.42,-.03,26],[20,-8.85,2.8,-11.45,-3.05,-1.1,46,1],[21.8,-8.9,2.8,-11.45,-3.08,-1.1,44],
 [24,-10.3,2.75,-11.0,2.95,-.95,44,1],[25.8,-10.45,2.75,-11.0,2.9,-.95,42],[26.4,-10.7,2.5,-10.9,1.57,-.8,40],[28.6,-10.7,2.5,-10.9,1.57,-.85,36],
 [29,-10.9,2.5,-11.2,2.64,-1.17,40],[29.8,-10.9,2.5,-11.2,2.64,-1.17,40],[30.2,-10.3,2.75,-11.0,2.95,-.95,44],[31,-10,2.7,-9.7,3.3,-.45,50],[33.6,-10,2.7,-9.7,3.45,-.5,50],
 [34,-9.5,2.6,-9.5,-2.6,-.15,52,1],[37,-9.5,2.6,-9.5,-2.3,-.16,48],[39.6,-9.5,2.6,-9.5,-1.95,-.12,46],[40,-9,2.6,-10.3,-1.7,.08,36,1],[41.8,-9,2.6,-10.3,-1.7,.1,36],
 [42,-10.4,2.5,-10.9,.05,-.02,30,1],[46.8,-10.2,2.5,-10.9,-.05,-.08,30],[47,-7.5,1.8,10.5,1.17,.3,22,1],[48.4,-7.5,1.8,10.5,1.17,.26,22],[49.2,-7.5,1.8,10.5,.47,.16,24],[50.5,-7.5,1.8,10.5,.3,.08,34],
 // 0:50 to 2:06, before doors: the empty hall, sound check at the stage, the generator outside the fire exit, the car park.
 [50.6,-4,1.8,9.5,.1,0,56,1],[52.5,-4,1.8,9.5,0,0,56],[55,-3,1.8,8,-.6,0,52],[59.5,-2,1.8,6.5,-.9,0,50],[60,5,2.5,-11.5,-1.3,-.05,40,1],[65.8,5,2.5,-11.5,-1,-.05,40],
 [66,7.5,2.5,-12,-.9,-.1,36,1],[67,7.5,2.5,-12.5,1.07,0,40],[71.8,7.5,2.5,-12.5,.3,0,40],[72,6.5,2.5,-11.5,1.2,-.05,45,1],[77.8,6.5,2.5,-11,1.35,-.08,45],
 [78,12.6,1.7,-10.6,-.44,0,50,1],[80,12.6,1.7,-10.6,-.2,-.25,50],[81,13,1.7,-13.6,1.57,0,45],[83.8,11.9,1.7,-13.6,1.5,0,50],[84,11,2,-13.4,1.45,-.05,45],[87,9.8,2.4,-12.8,1.3,-.1,40],[91.8,9.5,2.5,-12,1,-.2,38],
 [92,6.5,2.5,-10.8,3.3,-.1,55,1],[96,6.5,2.5,-10.8,2.9,-.08,55],[101.8,6.5,2.5,-10.8,3.6,-.08,55],[102,8.5,1.8,-8.5,.5,.05,45,1],[108.8,8.5,1.8,-8.8,.45,.05,40],
 [109,13.9,1.7,1.6,0,-.9,50,1],[114,13.9,1.5,1,0,-1.1,45],[123.8,13.9,1.6,.9,0,-1.2,40],
 // 2:04 to 3:25: the bar, the passage to the entrance, the lobby, the ticket window and the first arrivals at the doors.
 [124,1.5,1.75,10.5,3.14,0,40,1],[131.8,1.2,1.75,10.8,3.3,0,36],[132,-9,1.75,11,1.9,-.05,50,1],[133.8,-9,1.75,11,2.1,-.05,50],
 [134,-13,1.7,5.5,1.2,0,50,1],[137,-14.5,1.7,4,1.3,0,50],[141,-16,1.7,2.6,1.2,0,50],[144,-16.8,1.7,1.5,.6,0,45],[146,-17.5,1.7,1.5,1.57,0,50],[148.8,-18.8,1.7,1.6,1.57,0,50],
 [149,-17.2,1.7,-.4,0,0,36,1],[150.8,-17.2,1.7,-.4,0,0,36],[151,-18.6,1.7,1.7,1.57,0,45,1],[160,-18.6,1.7,1.7,1.4,0,40],[170,-18.4,1.7,1.5,1,0,40],[175,-18.6,1.7,1.7,1.6,0,40],[198.8,-18.6,1.7,1.7,1.5,0,40],
 [199,-17.4,1.7,-.2,.15,0,34,1],[203.8,-17.4,1.7,-.2,0,0,34],[204,-18.6,1.7,1.7,1.57,0,45,1],[205.8,-18.6,1.7,1.7,1.57,0,45],
 // 3:26 to 6:00: Mr.T in the DJ box, the lighting desk, the floor, the bar, the octopus, the small room, the chillout
 // area, DJ Kev and Daz Willott in the box, then DJ Hutcho at the decks.
 [206,-9.9,2.6,-11.7,3,-.5,48,1],[208,-9.6,2.6,-11.6,2.9,-.8,44],[209,-9.6,2.6,-11.6,-2.2,-.2,48],[210.8,-9.6,2.6,-11.6,-2,-.1,48],[211.5,-9.6,2.6,-11.6,2.9,-.8,44],[213,-9.9,2.6,-11.5,3.14,-.2,48],[215.8,-9.9,2.6,-11.5,3.14,-.15,48],[216,-9.3,2.6,-11.6,3.3,-.45,46],[227.8,-9.3,2.6,-11.6,3.25,-.45,46],
 [228,9.5,2.3,-9.6,.12,-.4,40,1],[231.8,9.5,2.3,-9.6,.3,-.45,40],[232,-2,1.75,-3,.2,.1,50,1],[240.8,-2,1.75,-3,.1,.1,50],[241,-10,1.7,-6.5,0,.2,28,1],[245.8,-10,1.7,-6.5,0,.12,30],[246,-6,1.75,0,-.6,0,50,1],[249.8,-6,1.75,0,-.2,0,50],
 [250,-5.5,1.75,17,-1.57,0,42,1],[259.8,-5.5,1.75,18,-1.3,0,42],[260,-4,1.75,12,0,0,45,1],[272.8,-4,1.75,11,.3,0,40],[273,-8.6,2.4,-9,.9,0,34,1],[279.8,-8.8,2.4,-9.2,.8,0,30],[280,-9,1.7,-7,.2,.15,34,1],[284.8,-9,1.7,-7,.2,.15,34],[285,0,1.8,8,0,.05,55,1],[290.8,0,1.8,8,.15,.05,55],
 [291,6.8,1.7,7.2,-2.35,.3,50,1],[294,6.8,1.7,7.2,-2.35,.36,45],[295,8,1.7,9,-.3,.1,55],[297.8,8,1.7,9,-.2,.1,55],[299,8.5,1.7,9.5,-2.3,.1,40],[301.8,8.5,1.7,9.5,-2.3,.1,40],[302,7,1.7,7.2,-2.35,.32,45],[307.8,7.6,1.7,7.8,-2.35,.42,45],
 [309,-16.2,1.62,17.86,-.75,-.3,36,1],[311.8,-16.2,1.62,17.86,-.75,-.35,34],[312,-17.2,1.5,16.2,.4,-.2,45],[315,-18,1.41,16.3,0,-.2,40],[323.8,-18,1.41,16,0,-.22,36],
 [324,-6,1.7,19.5,-2,-.05,45,1],[328,-5.5,1.7,20,-2.2,-.05,36],[330.8,-5.2,1.7,20.3,-2.2,-.05,30],[332,-18.6,1.6,18.25,1.57,.08,40,1],[338.8,-19.4,1.6,18.25,1.5,.1,36],[339,-17.4,1.5,15.2,.9,0,40,1],[340.8,-17.4,1.5,15.2,.9,0,40],
 [341,-9.7,2.5,-9.9,-.35,0,38,1],[353.8,-9.7,2.5,-9.9,-.1,0,38],[354,-9.6,2.6,-11.7,3.1,-.45,44,1],[360,-9.4,2.6,-11.7,3.2,-.45,44],
 // 6:00 to 12:00, DJ Hutcho's set: the DJ box, the strobe from the stage at 6:15, the display cabinets, the bar,
 // the DJ box from the floor, the lobby, then long passes over the crowd. Crowd shots are placed by estimate.
 [362,-9.6,2.6,-11.3,3.3,-.2,44],[365.8,-9.2,2.6,-11.3,2.9,-.2,44],[366,-9.5,2.5,-10,-.3,0,36,1],[369.8,-9.5,2.5,-10,.2,0,36],[370,0,2.6,-10.6,3.14,-.1,50,1],[385.8,0,2.6,-10.6,3.3,-.1,50],
 [386,-10,1.7,-6.5,0,.2,30,1],[389.8,-10.5,1.7,-7,-.2,.1,30],[390,-14,1.7,4.5,1.2,0,40,1],[393.8,-14,1.7,4.5,1,0,40],[394,-15.3,1.6,2.6,-.785,0,30,1],[399.8,-14.4,1.6,3.5,-.785,0,30],[400,-12.3,1.7,5,.9,0,45,1],[401.8,-12.3,1.7,5,.9,0,45],
 [402,8,2,-9,.2,.4,35,1],[405.8,8,2,-9,-.3,.2,35],[406,3,1.8,5,0,.05,55,1],[412,2,1.8,2,.3,.05,50],[418.8,0,1.8,0,-.2,.05,50],[419,-8.5,2.3,-9,.9,0,36,1],[419.9,-8.5,2.3,-9,.9,0,36],[420,-2,1.8,1,.1,.08,55,1],[431.8,-1,1.8,-1,-.1,.05,52],
 [432,0,1.7,-3,2.6,0,42,1],[445,1.5,1.7,-2,3.4,0,42],[460,-1,1.7,-4,2.8,0,42],[470,-2,1.7,-3.5,-2.6,0,44],[477.8,-1,1.7,-3,-.2,.1,48],[478,0,1.8,6,0,.05,55,1],[484.8,0,1.8,6,.3,0,55],
 [485,-3,1.7,11,2.6,0,42,1],[491.8,-3.5,1.7,12,2.4,0,42],[492,-6,1.75,16.5,-1.57,0,45,1],[498,-6,1.75,18,-1.4,0,45],[505.8,-6.5,1.75,20,-1.2,0,42],[506,-5,1.7,8,0,0,50,1],[513.8,-5,1.7,6,.2,0,50],
 [514,-4,1.7,5,2.8,0,38,1],[520,-3.5,1.6,4.5,3,-.1,28],[526.8,-3.5,1.7,4.5,2.6,0,36],[527,-10.5,1.7,-6.5,-.2,.3,28,1],[533,-10,1.7,-6.5,0,.25,28],[538.8,-10,1.7,-6.8,0,.12,32],
 [539,-4,1.7,-3,-.8,0,45,1],[550,-3,1.7,-2,-1.4,0,40],[562.8,-2,1.7,-3,.6,0,40],[563,-8.7,2.4,-9.1,.9,0,32,1],[569.8,-8.9,2.4,-9.3,.7,0,30],[570,-6.5,1.8,-8,.5,0,40,1],[577.8,-6.5,1.8,-8,.3,0,40],
 [578,-17.4,1.7,-.2,.1,0,36,1],[580,-17.2,1.7,.8,-.4,0,45],[583,-16.2,1.7,2.2,-.1,0,45],[587.8,-16,1.65,1.4,-.07,.05,36],[588,-10,1.7,-6.5,0,.2,28,1],[589.8,-10,1.7,-6.5,0,.2,28],
 [590,0,2.6,-10.6,3.14,-.12,50,1],[611.8,1,2.6,-10.6,3.3,-.12,46],[612,1,2.6,-10.6,3.3,-.12,36],[616.8,1,2.6,-10.6,3.2,-.12,36],[617,-9.5,1.7,-6.8,.1,.2,34,1],[618.8,-9.5,1.7,-6.8,.1,.2,34],
 [619,-1,2.6,-10.6,3,-.15,44,1],[650,2,2.6,-10.6,3.3,-.15,44],[680,-2,2.6,-10.6,2.9,-.15,42],[706.8,0,2.6,-10.6,3.14,-.15,44],[707,0,1.8,3,0,.05,50,1],[711.8,0,1.8,1,0,.05,50],[712,0,1.8,6,.1,.05,55,1],[718,0,1.8,6,-.2,.05,55],[719.8,0,1.8,6,-.2,.05,55],
 // 12:00 to 18:00: mostly within the crowd and from the stage front; the bar at 12:24, the DJ box at 14:29
 // and the MC by the salmon wall of the DJ box from 15:05. Crowd shots are placed by estimate.
 [720,-2,1.7,-2,2.7,0,40,1],[726,-1.5,1.7,-2.5,3.2,0,38],[731.8,-1,1.7,-2,-2.6,0,42],[732,-1,1.75,-1,.2,.1,48,1],[738.8,0,1.75,-1.5,-.2,.1,48],
 [739,1,1.85,7,.1,.08,58,1],[743.8,0,1.85,7,-.1,.08,58],[744,-2,1.75,9,2.2,0,50,1],[748.8,-2.5,1.75,10.5,2.83,0,46],[749,0,1.75,2,.2,.1,50,1],[756,-1,1.75,0,-.3,.1,50],[769.8,1,1.75,-2,.1,.1,48],
 [770,1,1.7,-3,2.6,0,40,1],[780,2,1.7,-3.5,-2.8,0,40],[790,0,1.7,-4,2.9,0,40],[800.8,-1,1.7,-4.5,3.3,0,42],[801,-1,1.75,-3,.2,.1,48,1],[808,0,1.75,-3,-.3,.1,48],[815.8,1,1.7,-3.5,2.8,0,42],
 [816,-1,2.6,-10.6,3,-.2,42,1],[830,1.5,2.6,-10.6,3.3,-.2,42],[846,0,2.6,-10.6,3.1,-.2,40],[856.8,0,2.6,-10.6,3.14,-.1,48],[857,1,2.6,-10.6,3.3,-.2,44],[868.8,-2,2.6,-10.6,2.8,-.2,44],
 [869,-9.2,1.7,-5.5,.15,.2,40,1],[872,-10,1.7,-6.5,0,.2,30],[875.8,-10,1.7,-6.5,-.1,.15,34],[876,-2,1.75,0,.2,.1,48,1],[882,-1,1.75,2,2.9,.15,36],[887.8,-1,1.75,1,.1,.1,48],
 [888,0,2.6,-10.6,3.14,-.2,42,1],[896,2,2.6,-10.6,3.4,-.2,44],[904.8,-1,2.6,-10.6,3,-.25,38],
 [905,-9.4,2.5,-10,.3,0,40,1],[911,-9.2,2.5,-10,.1,0,40],[912,-9.2,2.5,-10.2,.5,-.3,40],[913,-9.3,2.5,-10,.2,0,34],[921.8,-9.5,2.5,-10,.4,0,34],
 [922,-6,1.8,3,.5,.1,55,1],[927,-4,1.8,4,.2,.1,55],[933.8,-2,1.8,4,-.1,.1,55],[934,-2,1.7,2,2.6,0,34,1],[935.8,-2,1.7,2,2.6,0,34],
 [936,-1,1.75,0,.1,.12,50,1],[950,1,1.75,-1,-.2,.12,48],[962,0,1.75,-2,.2,.15,46],[975.8,-1,1.75,-2,.1,.1,46],
 [976,0,1.7,-3,2.7,0,38,1],[985,1,1.7,-3,3.3,0,40],[995,0,1.7,-4,2.9,0,40],[1001,-.5,1.7,-4,3.1,0,30],[1007.8,-.5,1.7,-4,3.1,0,26],[1008,1,1.7,-3,-2.6,0,38,1],[1013.8,1,1.7,-3,-2.9,0,38],
 [1014,0,1.8,2,0,.12,52,1],[1016.8,0,1.8,2,.1,.12,52],[1017,0,2.6,-10.6,3.14,-.15,46,1],[1030,-1.5,2.6,-10.6,2.9,-.15,46],[1045,1.5,2.6,-10.6,3.4,-.15,46],[1059.8,0,2.6,-10.6,3.14,-.15,46],
 [1060,1,2.6,-10.6,3.3,-.25,40,1],[1070,-1,2.6,-10.6,2.9,-.2,38],[1079.8,0,2.6,-10.6,3.14,-.2,42],
 // 18:00 to 27:57: stage front and crowd passes, the DJ box front at 21:07 and 24:55, the queue outside from
 // 22:28, the ticket office at 23:03, the lobby at 23:10, the dressing room at 23:24, the view out of the DJ box
 // at 24:32, and the MC on stage at 27:11. Crowd shots are placed by estimate.
 [1080,0,2.6,-10.6,3.14,-.2,42,1],[1100,1.5,2.6,-10.6,3.3,-.2,40],[1122.8,-1,2.6,-10.6,3,-.2,42],[1123,0,1.8,-1,0,.12,50,1],[1130.8,.5,1.8,-2,.1,.12,50],
 [1131,1,1.7,-3,2.7,0,38,1],[1140,0,1.7,-2,.3,.05,42],[1150,-1,1.7,-3,-2.8,0,38],[1163.8,0,1.7,-4,2.9,0,40],[1164,0,1.75,-1,.1,.12,48,1],[1180,-1,1.75,-2,-.2,.12,48],[1198.8,1,1.75,-2,.2,.1,46],
 [1199,1,1.7,-3,2.9,0,30,1],[1204.8,1,1.7,-3,3.2,0,30],[1205,1,1.85,7,.1,.08,56,1],[1212.8,0,1.85,6,-.1,.08,50],[1213,0,1.75,0,.1,.15,48,1],[1228.8,-1,1.75,-1,-.2,.12,48],
 [1229,-9.5,1.7,6.5,.9,0,45,1],[1232,-9,1.7,7,1.4,0,45],[1235,-2.5,1.75,10.5,2.83,0,46],[1237.8,-2.5,1.75,10.5,2.7,0,46],[1238,-2,1.8,10,.2,.08,55,1],[1247.8,0,1.8,9,-.1,.1,55],[1248,0,1.8,5,0,.1,50,1],[1258.8,.5,1.8,3,.1,.1,48],
 [1259,-3,1.7,2,2.6,0,38,1],[1266.8,-3,1.7,2,3,0,38],[1267,-10,1.7,-6.3,0,.25,34,1],[1270,-10,1.7,-6.3,.1,.1,40],[1276.8,-9.6,1.7,-6,.2,.1,44],
 [1277,0,2.6,-10.6,3.14,-.2,42,1],[1295,2,2.6,-10.6,3.4,-.2,42],[1311.8,-1.5,2.6,-10.6,2.9,-.22,40],[1312,0,2.6,-10.6,3.14,-.12,46],[1336.8,1,2.6,-10.6,3.3,-.12,46],
 [1337,0,1.8,0,0,.12,50,1],[1344.8,-.5,1.8,-1,.1,.12,50],[1345,2,1.8,8,-.2,.1,44,1],[1347.8,2,1.8,8,0,.1,50],
 [1348,-23,1.7,4,-1.05,0,48,1],[1352,-23,1.7,4.5,-1.3,0,48],[1356.8,-23.5,1.7,5,-.8,0,48],[1357,-24,1.7,5.5,-1.4,0,50],[1363,-25,1.7,6,-.9,0,50],[1367,-26,1.7,6.5,-1.2,0,50],[1379.8,-27,1.7,6.5,-1,0,50],
 [1380,-27.5,1.7,6.5,-1.05,.03,48,1],[1382.8,-27.5,1.7,6.5,-1.1,.03,48],[1383,-17.2,1.7,-.4,0,0,46,1],[1387.8,-17.2,1.7,-.4,.15,0,46],
 [1388,-17.4,1.7,-.2,-1.9,0,48,1],[1395,-17.3,1.7,0,-1.7,0,48],[1403.8,-17.3,1.7,0,-2,0,45],
 [1404,-9.3,1.5,-13.8,.3,-.05,50,1],[1406,-9.3,1.5,-13.8,0,-.05,46],[1408,-9.3,1.5,-13.8,-1.1,-.05,50],[1409,-8.6,1.6,-13.7,1.2,0,44],[1415,-8.6,1.6,-13.7,1.2,0,40],[1417.8,-9,1.6,-13.8,-1,-.1,48],
 [1418,0,1.8,2,0,.1,50,1],[1430,-1,1.8,0,.15,.1,50],[1445,1,1.8,-1,-.15,.12,48],[1456.8,0,1.8,-1,0,.12,48],[1457,1,1.75,7,2.8,.12,38,1],[1463.8,1,1.75,7,2.9,.12,36],[1464,0,1.75,3,.2,.05,48,1],[1471.8,0,1.75,3,-.2,.05,48],
 [1472,-9.9,2.65,-11.4,2.9,-.12,48,1],[1478,-9.9,2.65,-11.4,3.2,-.1,48],[1485.8,-9.9,2.65,-11.4,2.8,-.1,48],[1486,-6.5,1.7,0,1.57,.1,48,1],[1494.8,-6.5,1.7,1,1.5,.1,48],
 [1495,-9.8,1.7,-6,.1,.2,40,1],[1501.8,-10,1.7,-6,0,.15,40],[1502,-3,1.7,6,2.7,0,38,1],[1510,-2,1.7,7,3.1,0,40],[1517.8,-2,1.75,8,.2,.05,50],
 [1518,-2,2.6,-10.6,3,-.15,44,1],[1533.8,2,2.6,-10.6,3.3,-.15,44],[1534,3,2.6,-11.3,1.9,0,36,1],[1535.8,3,2.6,-11.3,2.4,-.1,40],[1536,0,2.6,-10.6,3.14,-.2,42,1],[1550,-2,2.6,-10.6,2.9,-.2,40],[1564.8,1,2.6,-10.6,3.3,-.2,40],
 [1565,4,2.6,-10.8,2.8,-.1,42,1],[1571.8,4,2.6,-10.8,3,-.15,42],[1572,0,2.6,-10.6,3.14,-.2,42,1],[1590,1.5,2.6,-10.6,3.3,-.2,38],[1610,-1,2.6,-10.6,3,-.25,34],[1630.8,.5,2.6,-10.6,3.2,-.2,42],
 [1631,3,2.6,-11.5,1.9,0,44,1],[1637,2.5,2.6,-11.3,1.7,0,36],[1643.8,3,2.6,-11.5,2,0,34],[1644,0,2.6,-10.6,3.14,-.2,42,1],[1660,-1,2.6,-10.6,3,-.18,44],[1677.4,1,2.6,-10.6,3.3,-.2,42],
 // 27:57 to 39:57: stage front and on-stage shots, the DJ box at 30:23, Ultra-Sonic's keyboards and banner from
 // the stage side at 32:38 and 34:00, then the long view from the back of the room. Crowd shots are estimates.
 [1677.5,0,2.6,-10.6,3.14,-.2,42,1],[1680.8,0,2.6,-10.6,3.2,-.2,42],[1681,3.5,2.6,-11.3,1.9,0,42,1],[1686,3.5,2.6,-11.3,2.2,0,40],[1691.8,3.5,2.6,-11.3,1.8,0,38],
 [1692,0,2.6,-10.6,3.14,-.2,40,1],[1703.8,1,2.6,-10.6,3.3,-.2,42],[1704,0,2.6,-10.6,3.14,-.1,46],[1710.8,0,2.6,-10.6,3.14,-.1,46],[1711,0,1.7,-5,2.9,0,40,1],[1720,1,1.7,-5,3.3,0,38],[1728.8,0,1.7,-5,3,0,40],
 [1729,0,2.8,-10.6,3.14,-.08,52,1],[1737,.5,2.8,-10.6,3.25,-.08,50],[1745.8,0,2.8,-10.6,3.1,-.08,52],[1746,0,1.9,5,0,.1,48,1],[1760,-1,1.9,5,.1,.12,46],[1773.8,0,1.9,5,-.05,.12,48],[1774,-1,1.7,4,2.8,0,32,1],[1775.8,-1,1.7,4,2.8,0,32],
 [1776,5,2.6,-11.5,2.6,-.05,44,1],[1781,4,2.6,-11.3,2.2,0,40],[1783.8,3.5,2.6,-11.3,1.9,0,36],[1784,0,2.6,-10.6,3.14,-.2,40,1],[1800,1,2.6,-10.6,3.3,-.2,38],[1815,-1,2.6,-10.6,3,-.2,40],[1822.8,0,2.6,-10.6,3.14,-.15,44],
 [1823,-9.9,2.65,-11.4,2.9,-.1,46,1],[1831,-9.9,2.65,-11.4,3.15,-.1,46],[1839.8,-9.9,2.65,-11.4,2.85,-.12,46],[1840,0,2.6,-10.6,3.14,-.2,40,1],[1855,1.5,2.6,-10.6,3.3,-.2,38],[1869.8,-1,2.6,-10.6,3,-.2,40],
 [1870,4,2.6,-12,2.5,-.05,46,1],[1880,4.5,2.6,-12.2,2.4,-.05,46],[1895.8,4,2.6,-12,2.6,-.05,46],[1896,-2,2.6,-11,1.9,0,36,1],[1902.8,-2,2.6,-11,1.8,0,36],[1903,0,2.6,-10.6,3.14,-.2,42,1],[1923.8,1,2.6,-10.6,3.3,-.2,40],
 [1924,-10,1.7,-6.8,0,.35,26,1],[1927.8,-10,1.7,-6.8,.1,.3,26],[1928,0,1.85,3,0,.12,48,1],[1942,-1,1.85,2,.1,.12,44],[1943,-1,1.85,2,-.15,.1,30],[1954.8,-1,1.85,2,-.2,.1,30],
 [1955,-5,2.6,-11,-1,0,46,1],[1962,-4.5,2.6,-11,-1,0,40],[1967,-4.5,2.6,-11,-1.3,0,36],[1968,-4.5,2.6,-11,-.9,.05,40],[1985.8,-4.5,2.6,-11,-1,.05,40],[1986,-5.5,2.6,-10.9,-2.9,-.1,46,1],[1993.8,-5.5,2.6,-10.9,-3.1,-.1,46],[1994,-5.5,2.4,-10.9,-2.9,-.5,46],[1998.8,-5.5,2.4,-10.9,-2.9,-.5,46],
 [1999,1,1.9,4,0,.12,48,1],[2015,0,1.9,5,.1,.12,48],[2016,0,1.75,5,2.8,0,36],[2027.8,0,1.75,5,3.3,0,36],[2028,0,1.85,5,.1,.1,46,1],[2036.8,0,1.85,5,-.1,.1,46],
 [2037,-5,2.6,-11,-1.1,0,44,1],[2045,-4.5,2.6,-11,-1,.05,40],[2055.8,-4.5,2.6,-11,-1.3,.05,44],[2056,0,2.6,-10.6,3.14,-.2,42,1],[2066.8,1,2.6,-10.6,3.3,-.2,40],[2067,1,1.7,-4,.2,.05,42,1],[2075,0,1.7,-3,2.9,0,38],[2085.8,-1,1.7,-3,3.2,0,38],
 [2086,0,1.9,4,0,.12,48,1],[2092.8,0,1.9,5,.05,.12,48],[2093,0,2.3,8.5,0,.06,26,1],[2106,.3,2.3,8.5,.03,.06,24],[2107,0,2.3,8.5,0,.08,40],[2128,0,2.3,8.5,-.03,.08,36],[2145,0,2.3,8.5,.03,.07,30],[2160,0,2.3,8.5,0,.06,26],[2164,0,2.3,8.5,0,.08,44],[2171,0,2.3,8.5,.05,.08,44],[2172,0,2.3,8.5,0,.06,26],[2192,0,2.3,8.5,-.02,.06,28],[2193,0,2.3,8.5,0,.07,46],[2209,0,2.3,8.5,.03,.07,40],[2225.8,0,2.3,8.5,0,.06,28],
 [2226,-1,1.75,9,2.6,0,36,1],[2240,0,1.75,9.5,3.2,0,36],[2255,1,1.75,9,-2.7,0,38],[2274.8,0,1.75,9,3,0,36],[2275,0,2.3,8.5,0,.08,52,1],[2290,0,2.3,8.5,.03,.08,48],[2291,0,2.3,8.5,0,.06,24],[2309,0,2.3,8.5,.02,.06,24],[2310,0,2.3,8.5,0,.07,48],[2313.8,0,2.3,8.5,0,.07,52],
 [2314,-1,1.75,9,2.8,0,38,1],[2321.8,-1,1.75,9,3.1,0,38],[2322,0,2.3,8.5,0,.08,50,1],[2327,0,2.3,8.5,0,.07,36],[2343.8,0,2.3,8.5,.04,.08,50],[2344,0,1.75,8,2.8,0,38,1],[2353,-1,1.75,7,2.6,.05,42],[2370,1,1.75,7,.3,0,38],[2385,0,1.75,7.5,-2.8,0,38],[2396.8,0,1.75,7.5,3,0,38],
 // 39:57 to 55:59: the back of the room, then the stage side for most of Ultra-Sonic's set, cutting between the
 // keyboards and banner and the view across the stage to the MC, the dancers and the crowd. Crowd close-ups
 // and the exact spot on the stage side are estimates.
 [2397,0,1.75,7.5,3.15,0,38,1],[2417.4,0,1.75,7.5,2.65,0,38],[2437.8,0,1.75,7.5,3.07,0,38],[2438,0,2.3,8.5,-.03,.08,48,1],[2446.8,0,2.3,8.5,.03,.08,48],[2447,0,1.7,5,2.9,0,40,1],[2458.8,0,1.7,5,2.9,0,40],
 [2459,0,2.3,8.5,-.03,.08,48,1],[2473.4,0,2.3,8.5,.03,.08,48],[2487.8,0,2.3,8.5,-.02,.08,48],[2488,0,1.75,7.5,3.15,0,38,1],[2494.8,0,1.75,7.5,2.65,0,38],[2495,-4.5,2.6,-11,-.95,.05,40,1],[2504.8,-4.5,2.6,-11,-1.05,.05,40],
 [2505,-6.5,2.6,-12.6,-2.08,-.05,46,1],[2515.9,-6.5,2.6,-12.6,-1.92,-.05,46],[2526.8,-6.5,2.6,-12.6,-2.05,-.05,46],[2527,0,2.3,8.5,-.03,.08,48,1],[2530.8,0,2.3,8.5,.03,.08,48],[2531,0,2.3,8.5,.01,.06,28,1],[2535.8,0,2.3,8.5,-.01,.06,28],
 [2536,0,2.3,8.5,-.03,.08,48,1],[2544.8,0,2.3,8.5,.03,.08,48],[2545,0,2.3,8.5,.01,.06,28,1],[2546.8,0,2.3,8.5,-.01,.06,28],[2547,0,2.3,8.5,-.03,.08,48,1],[2565.9,0,2.3,8.5,.03,.08,48],[2584.8,0,2.3,8.5,-.02,.08,48],
 [2585,0,2.3,8.5,.01,.06,28,1],[2592.8,0,2.3,8.5,-.01,.06,28],[2593,0,1.75,7.5,2.65,0,38,1],[2614.9,0,1.75,7.5,3.15,0,38],[2636.8,0,1.75,7.5,2.73,0,38],[2637,2,1.8,2,.15,.1,48,1],[2686.4,2,1.8,2,.05,.1,48],
 [2735.8,2,1.8,2,.13,.1,48],[2736,0,2.3,8.5,-.03,.08,48,1],[2755.8,0,2.3,8.5,.03,.08,48],[2756,0,1.75,7.5,3.15,0,38,1],[2769.4,0,1.75,7.5,2.65,0,38],[2782.8,0,1.75,7.5,3.07,0,38],[2783,-6.5,1.7,0,1.47,.1,46,1],
 [2792.8,-6.5,1.7,0,1.67,.1,46],[2793,-6,1.7,-5,.75,.1,44,1],[2804.8,-6,1.7,-5,.45,.1,44],[2805,-6.5,2.6,-12.6,-1.92,-.05,46,1],[2820.9,-6.5,2.6,-12.6,-2.08,-.05,46],[2836.8,-6.5,2.6,-12.6,-1.95,-.05,46],[2837,-10,1.7,-6.5,.04,.2,32,1],
 [2847.8,-10,1.7,-6.5,-.04,.2,32],[2848,-4.5,2.6,-11,-.95,.05,40,1],[2849.8,-4.5,2.6,-11,-1.05,.05,40],[2850,-6.5,2.6,-12.6,-2.08,-.05,46,1],[2852.8,-6.5,2.6,-12.6,-1.92,-.05,46],[2853,-6.5,2.6,-12.6,-1.84,-.05,28,1],[2871.8,-6.5,2.6,-12.6,-1.96,-.05,28],
 [2872,-4.5,2.6,-11,-1.05,.05,40,1],[2876.8,-4.5,2.6,-11,-.95,.05,40],[2877,-6.5,2.6,-12.6,-1.92,-.05,46,1],[2880.8,-6.5,2.6,-12.6,-2.08,-.05,46],[2881,-4.5,2.6,-11,-1.05,.05,40,1],[2898.4,-4.5,2.6,-11,-.95,.05,40],[2915.8,-4.5,2.6,-11,-1.03,.05,40],
 [2916,-6.5,2.6,-12.6,-1.92,-.05,46,1],[2923.8,-6.5,2.6,-12.6,-2.08,-.05,46],[2924,-4.5,2.6,-11,-1.05,.05,40,1],[2933.8,-4.5,2.6,-11,-.95,.05,40],[2934,-6.5,2.6,-12.6,-1.92,-.05,46,1],[2971.4,-6.5,2.6,-12.6,-2.08,-.05,46],[3008.8,-6.5,2.6,-12.6,-1.95,-.05,46],
 [3009,-6.5,2.6,-12.6,-1.96,-.05,28,1],[3023.4,-6.5,2.6,-12.6,-1.84,-.05,28],[3037.8,-6.5,2.6,-12.6,-1.94,-.05,28],[3038,-4.5,2.6,-11,-.95,.05,40,1],[3040.8,-4.5,2.6,-11,-1.05,.05,40],[3041,-6.5,2.6,-12.6,-1.96,-.05,28,1],[3053.4,-6.5,2.6,-12.6,-1.84,-.05,28],
 [3065.8,-6.5,2.6,-12.6,-1.94,-.05,28],[3066,-4.5,2.6,-11,-.95,.05,40,1],[3068.8,-4.5,2.6,-11,-1.05,.05,40],[3069,-6.5,2.6,-12.6,-2.08,-.05,46,1],[3072.8,-6.5,2.6,-12.6,-1.92,-.05,46],[3073,-4.5,2.6,-11,-.95,.05,40,1],[3082.8,-4.5,2.6,-11,-1.05,.05,40],
 [3083,-6.5,2.6,-12.6,-1.96,-.05,28,1],[3100.8,-6.5,2.6,-12.6,-1.84,-.05,28],[3101,-6.5,2.6,-12.6,-1.92,-.05,46,1],[3111.8,-6.5,2.6,-12.6,-2.08,-.05,46],[3112,-6.5,2.6,-12.6,-1.96,-.05,28,1],[3117.8,-6.5,2.6,-12.6,-1.84,-.05,28],[3118,1,1.75,-2,2.65,0,38,1],
 [3138.9,1,1.75,-2,3.15,0,38],[3159.8,1,1.75,-2,2.73,0,38],[3160,-6.5,1.7,0,1.67,.1,46,1],[3164.8,-6.5,1.7,0,1.47,.1,46],[3165,-6,1.7,-5,.45,.1,44,1],[3176.8,-6,1.7,-5,.75,.1,44],[3177,-4.5,2.6,-11,-1.05,.05,40,1],
 [3182.8,-4.5,2.6,-11,-.95,.05,40],[3183,-6.5,2.6,-12.6,-1.92,-.05,46,1],[3188.8,-6.5,2.6,-12.6,-2.08,-.05,46],[3189,-4.5,2.6,-11,-1.05,.05,40,1],[3194.8,-4.5,2.6,-11,-.95,.05,40],[3195,-6.5,2.6,-12.6,-1.84,-.05,28,1],[3200.8,-6.5,2.6,-12.6,-1.96,-.05,28],
 [3201,-6.5,2.6,-12.6,-2.08,-.05,46,1],[3202.8,-6.5,2.6,-12.6,-1.92,-.05,46],[3203,-6.5,2.6,-12.6,-1.84,-.05,28,1],[3212.8,-6.5,2.6,-12.6,-1.96,-.05,28],[3213,-6.5,2.6,-12.6,-2.08,-.05,46,1],[3216.8,-6.5,2.6,-12.6,-1.92,-.05,46],[3217,-4.5,2.6,-11,-.95,.05,40,1],
 [3220.8,-4.5,2.6,-11,-1.05,.05,40],[3221,-6.5,2.6,-12.6,-1.96,-.05,28,1],[3232.4,-6.5,2.6,-12.6,-1.84,-.05,28],[3243.8,-6.5,2.6,-12.6,-1.94,-.05,28],[3244,-4.5,2.6,-11,-.95,.05,40,1],[3246.8,-4.5,2.6,-11,-1.05,.05,40],[3247,-6.5,2.6,-12.6,-1.96,-.05,28,1],
 [3251.8,-6.5,2.6,-12.6,-1.84,-.05,28],[3252,-4,2.6,-10.7,-2.8,-.3,40,1],[3266.8,-4,2.6,-10.7,-3,-.3,40],[3267,-6.5,2.6,-12.6,-2.08,-.05,46,1],[3284.8,-6.5,2.6,-12.6,-1.92,-.05,46],[3285,-4,2.6,-10.7,-2.8,-.3,40,1],[3291.8,-4,2.6,-10.7,-3,-.3,40],
 [3292,-6.5,2.6,-12.6,-1.96,-.05,28,1],[3297.8,-6.5,2.6,-12.6,-1.84,-.05,28],[3298,-4,2.6,-10.7,-2.8,-.3,40,1],[3303.8,-4,2.6,-10.7,-3,-.3,40],[3304,-6.5,2.6,-12.6,-2.08,-.05,46,1],[3318.4,-6.5,2.6,-12.6,-1.92,-.05,46],[3332.8,-6.5,2.6,-12.6,-2.05,-.05,46],
 [3333,-6.5,2.6,-12.6,-1.84,-.05,28,1],[3346.05,-6.5,2.6,-12.6,-1.96,-.05,28],[3359.1,5.5,2.6,-11.8,2.16,-.05,28]];
let eyeAt=null;const eyeEnd=3359.3,nightNow=()=>(starts[tapeNow]??0)+localSec,eyeOn=()=>nightNow()<eyeEnd;
function eyePose(t){let k=eyePath.findLastIndex(r=>t>=r[0]);if(k<0)k=0;const a=eyePath[k],b=eyePath[k+1];if(!b||b[7])return a;const u=(t-a[0])/(b[0]-a[0]),e=u*u*(3-2*u);return a.map((v,i)=>v+(b[i]-v)*e)}
let mvKey=null,mvOn=true,mvT=0,mvBase=null,mvSet=[0,0];
function camDrift(dt,walking){
 if(activeView==='eye'&&entered){if(eyeAt==null&&!eyeOn()){chooseView('fly');return}const e=eyePose(eyeAt??nightNow());cam.position.set(e[1],e[2],e[3]);yaw=e[4];pitch=e[5];const z=Math.tan(Math.PI/5)/Math.tan(e[6]*Math.PI/360);mvKey=null;if(z!==autoZ){autoZ=z;applyFov()}return}
 if(activeView==='fly'||!entered||safe){mvKey=null;if(autoZ!==1){autoZ=1;applyFov()}return}
 const m=camMoves[activeView]??camMoves.rig;
 if(mvKey!==activeView){mvKey=activeView;mvT=0;mvOn=true;mvBase=[cam.position.x,cam.position.z,yaw,pitch]}
 else if(yaw!==mvSet[0]||pitch!==mvSet[1]||walking)mvOn=false;
 let z=1;
 if(mvOn){mvT+=dt;const [bx,bz,by,bp]=mvBase,sw=Math.sin(mvT*.23)*m.sway,dl=Math.sin(mvT*.17)*m.dolly;
  if(m.orbit){const [cx,cy,cz]=m.orbit,a=m.mid+m.amp*Math.sin(mvT*m.w),r=m.r+.35*Math.sin(mvT*.5),h=m.h+.3*Math.sin(mvT*.41);
   cam.position.set(cx+r*Math.sin(a),h,cz+r*Math.cos(a));yaw=Math.atan2(cam.position.x-cx,cam.position.z-cz);pitch=Math.atan2(cy-h,r);mvSet=[yaw,pitch];
   if(zoom===1){const ph=mvT%5.2,k=ph<1.6?0:ph<1.85?(ph-1.6)/.25:ph<3.3?1:ph<3.55?1-(ph-3.3)/.25:0;z=1+(m.zoom-1)*k*k*(3-2*k)}}
  else{yaw=by+Math.sin(mvT*.33)*m.pan;pitch=bp+Math.sin(mvT*.27)*.035;mvSet=[yaw,pitch];
  cam.position.x=bx+Math.cos(by)*sw-Math.sin(by)*dl;cam.position.z=bz-Math.sin(by)*sw-Math.cos(by)*dl}
  if(!m.orbit&&m.zoom&&zoom===1){const ph=mvT%8.5,k=ph<3?0:ph<3.5?(ph-3)/.5:ph<5.6?1:ph<6?1-(ph-5.6)/.4:0;z=1+(m.zoom-1)*k*k*(3-2*k)}}
 if(z!==autoZ){autoZ=z;applyFov()}
}
let activeView='fly';function setView(key){const p=poses[key];if(!p)return;mvKey=null;if(zoom!==1)setZoom(1);activeView=key;flyOff[0]=flyOff[1]=0;free=['tech','high','booth','side','synth','audience','back'].includes(key);document.body.classList.toggle('free',free);cam.position.set(...p.slice(0,3));yaw=p[3];pitch=p[4];document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===key));}
setView('fly');
const ambient=new THREE.HemisphereLight(0xc3b5ff,0x9c4424,.7);scene.add(ambient);
const fill=new THREE.DirectionalLight(0x8876cd,1.15);fill.position.set(0,5,8);scene.add(fill);
const stageFill=new THREE.DirectionalLight(0xffa6d4,1.8);stageFill.position.set(3,4,-9);scene.add(stageFill);
const stageBack=new THREE.DirectionalLight(0x738bff,1.3);stageBack.position.set(-4,4,-15);scene.add(stageBack);
const mat=(color,roughness=.75,metalness=0,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const boxGeo=new THREE.BoxGeometry(1,1,1), sphereGeo=new THREE.SphereGeometry(1,16,10), cylGeo=new THREE.CylinderGeometry(1,1,1,14);
let into=scene;const meshes=[];function mesh(geo,m,x,y,z,sx=1,sy=1,sz=1,parent=into){const obj=new THREE.Mesh(geo,m);obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);parent.add(obj);return obj}
function box(m,x,y,z,sx,sy,sz,parent){return mesh(boxGeo,m,x,y,z,sx,sy,sz,parent)}
function sphere(m,x,y,z,sx,sy,sz,parent){return mesh(sphereGeo,m,x,y,z,sx,sy,sz,parent)}
function cylinder(m,x,y,z,sx,sy,sz,parent){return mesh(cylGeo,m,x,y,z,sx,sy,sz,parent)}
function canvasTexture(canvas,repeatX=1,repeatY=1){const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
function paint(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c}
const wood=canvasTexture(paint(512,512,(g,w,h)=>{let r=rng(2);g.fillStyle='#77502f';g.fillRect(0,0,w,h);for(let a=0;a<8;a++)for(let b=0;b<8;b++){let x=a*64,y=b*64,vert=(a+b)%2;for(let k=0;k<4;k++){let v=105+r()*50;g.fillStyle='rgb('+v+','+(v*.65)+','+(v*.39)+')';g.fillRect(x+(vert?k*16:0),y+(vert?0:k*16),vert?15:63,vert?63:15);g.strokeStyle='#37241455';g.strokeRect(x+(vert?k*16:0),y+(vert?0:k*16),vert?15:63,vert?63:15);for(let j=0;j<6;j++){g.strokeStyle='rgba(245,180,105,'+(r()*.13)+')';g.beginPath();if(vert){let s=x+k*16+r()*15;g.moveTo(s,y);g.lineTo(s+(r()-.5)*3,y+63)}else{let s=y+k*16+r()*15;g.moveTo(x,s);g.lineTo(x+63,s+(r()-.5)*3)}g.stroke()}}}}),5.5,8);
const carpet=canvasTexture(paint(256,256,(g,w,h)=>{g.fillStyle='#35262c';g.fillRect(0,0,w,h);let r=rng(4);for(let j=0;j<5000;j++){g.fillStyle=['#66505a33','#75616a33','#1a151a66'][j%3];g.fillRect(r()*w,r()*h,2,1)}}),4,8);
const wallTex=canvasTexture(paint(128,128,(g,w,h)=>{g.fillStyle='#7a3e3e';g.fillRect(0,0,w,h);let r=rng(6);for(let i=0;i<3000;i++){g.fillStyle=i%2?'#ba807011':'#15060812';g.fillRect(r()*w,r()*h,2,2)}}),3,1);
const floorMat=mat(0xffffff,.63,.04,{map:wood}), carpetMat=mat(0xffffff,.96,0,{map:carpet}), wallMat=mat(0xa77a74,.85,0,{map:wallTex}), darkWall=mat(0x34262f), ceilingMat=mat(0x34303b), beamMat=mat(0x292630,.8), stageMat=mat(0x21202b,.74), steel=mat(0x4e5056,.4,.62), black=mat(0x171820,.8);
box(floorMat,0,-.12,0,23.8,.2,32);
box(carpetMat,-10.5,0,.1,3.2,.03,32);box(carpetMat,10.5,0,.1,3.2,.03,32);box(carpetMat,0,.01,12.61,23.65,.035,6.76);
slab(12,2.7,-.08,.35,5.4,32.16,wallMat);box(darkWall,0,2.7,-16,24,5.4,.35);box(ceilingMat,0,5.42,0,24.3,.28,32.3);
// Side walls as the lights-on footage shows them (tape 7 06:48 to 06:58, tape 1 01:36): a low dark red wall
// about waist high with a deep dark ledge, grey carpet in front of it, and the red wall above washed by
// downlights in bright patches under a dark bulkhead.
const lowWall=mat(0x5e222c,.9),ledgeMat=mat(0x2a1a20,.6),washTex=canvasTexture(paint(64,128,(g,w,h)=>{let a=g.createLinearGradient(0,0,0,h);a.addColorStop(0,'rgba(255,120,120,.95)');a.addColorStop(.45,'rgba(255,90,96,.45)');a.addColorStop(1,'rgba(255,80,90,0)');g.fillStyle=a;g.fillRect(0,0,w,h);let e=g.createLinearGradient(0,0,w,0);e.addColorStop(0,'rgba(0,0,0,1)');e.addColorStop(.18,'rgba(0,0,0,0)');e.addColorStop(.82,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,1)');g.globalCompositeOperation='destination-out';g.fillStyle=e;g.fillRect(0,0,w,h)})),washMat=new THREE.MeshBasicMaterial({map:washTex,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
for(const [x,zc,len] of [[-11.75,-1.52,9.85],[-11.75,8.75,4.3],[11.75,-4.75,22.1]]){const side=Math.sign(x);box(lowWall,x-side*.1,.5,zc,.32,1,len);box(ledgeMat,x-side*.13,1.03,zc,.42,.06,len);
 if(len>5)for(let z=(x<0?-3:-9);z<12;z+=6){const w=mesh(new THREE.PlaneGeometry(2.6,2.9),washMat,x-side*.1,3.02,z);w.rotation.y=-side*Math.PI/2}
box(darkWall,x,4.8,0,.27,.65,31.6);for(let z=(x<0?-6:-12);z<12;z+=6){box(darkWall,x,2.75,z,.34,5.4,.48);box(steel,x,3.3,z+.65,.12,.24,.35)}}

for(let z=-14;z<=14;z+=7){box(beamMat,0,5.13,z,23.6,.35,.68);for(let x=-9;x<=9;x+=6){box(beamMat,x,5.25,z+2.8,1.1,.13,4.9);}}
const glowCanvas=paint(128,128,(g,w,h)=>{let a=g.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'rgba(255,255,255,1)');a.addColorStop(.12,'rgba(255,255,255,.75)');a.addColorStop(.35,'rgba(255,255,255,.22)');a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,w,h)}),glowTex=canvasTexture(glowCanvas);
function glow(x,y,z,color,size=1,opacity=.7){let s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));s.position.set(x,y,z);s.scale.set(size,size,1);into.add(s);return s}
const warmLights=[];
for(const side of [-1,1])for(let z=-11;z<=12;z+=4.3){let x=side*11.75;box(black,x,3.8,z,.23,.2,.4);let light=mesh(new THREE.SphereGeometry(.13,12,8),new THREE.MeshBasicMaterial({color:0xffb982}),x-side*.18,3.75,z);glow(x-side*.23,3.72,z,0xff885b,1.35,.5);const p=new THREE.PointLight(0xff976c,13,6,2);p.position.set(x-side*.65,3.45,z);scene.add(p);warmLights.push(p)}
for(let x=-8;x<=8;x+=4){let light=box(black,x,5.09,10.5,.45,.21,.45);glow(x,4.98,10.5,0xffdec7,.48,.5)}
// Raised black performance platform, step units and audio equipment.
// Mal: there was a gap about 1.5 to 2 m wide between the edge of the DJ box and the speaker stack at the start
// of the stage, and you could walk through it. So the stage stops short of the DJ box on that side.
box(stageMat,.8,.44,-12.9,15.2,.88,5.75);box(mat(0x0d0c13),.8,.44,-9.99,15.3,.88,.15);box(steel,.8,.88,-9.9,15.3,.06,.11);box(mat(0x0d0c13),-6.82,.44,-12.9,.06,.88,5.75);
const grille=canvasTexture(paint(128,128,(g,w,h)=>{g.fillStyle='#101015';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=5)for(let y=0;y<h;y+=5){g.fillStyle='#4b4851';g.fillRect(x,y,1.5,1.5)}}),2,2);
const grilleMat=mat(0xffffff,.9,.05,{map:grille}),wooferMat=mat(0x0b0b10,.9),rimMat=mat(0x35333d,.4,.4);
function speaker(x,y,z,w,h,d){box(black,x,y,z,w,h,d);box(grilleMat,x,y,z+d/2+.013,w*.89,h*.92,.035);let woofer=cylinder(rimMat,x,y-h*.15,z+d/2+.027,w*.34,.015,w*.34);woofer.rotation.x=Math.PI/2;let cone=cylinder(wooferMat,x,y-h*.15,z+d/2+.043,w*.29,.015,w*.29);cone.rotation.x=Math.PI/2;box(steel,x,y+h*.42,z+d/2+.03,w*.21,h*.045,.02)}
for(const side of [-1,1]){const sx=side<0?-6:7.55;speaker(sx,.72,-9.75,1.3,1.35,1.15);speaker(sx,2.02,-9.9,1.23,1.23,1.02);speaker(sx,3.03,-10.02,1.1,.83,.9);speaker(side<0?-4.6:5.5,1.12,-10.36,.77,.47,.65);speaker(side<0?-6.1:8.1,1.25,-14.8,1.05,1.5,.95)}
// Vintage live PA/DJ console, rack cases, keyboard, record decks.
box(black,0,1.48,-13.36,4.7,1.17,1.05);box(steel,0,2.09,-13.36,4.9,.09,1.22);box(black,0,2.15,-13.38,4.7,.08,1.05);
const redLed=new THREE.MeshBasicMaterial({color:0xed2338}),greenLed=new THREE.MeshBasicMaterial({color:0x6ffd74}),amberLed=new THREE.MeshBasicMaterial({color:0xffb94d});
for(let x=-2.1;x<=2.12;x+=.3){box(rimMat,x,1.45,-12.82,.24,.83,.038);for(let k=0;k<3;k++)box(k===0?redLed:greenLed,x-.06+k*.06,1.8,-12.79,.026,.03,.025)}
for(const side of [-1,1]){let x=side*1.65;box(steel,x,2.23,-13.36,1.22,.12,.78);cylinder(black,x,2.315,-13.36,.32,.035,.32);cylinder(rimMat,x,2.34,-13.36,.065,.013,.065);box(steel,x+.38,2.36,-13.34,.025,.026,.53);box(amberLed,x+.39,2.3,-13.68,.05,.02,.04)}
box(rimMat,0,2.25,-13.35,1.3,.13,.85);for(let x=-.52;x<.57;x+=.13){for(let z=-13.65;z<-13.29;z+=.12)cylinder(black,x,2.335,z,.036,.04,.036);box(black,x,2.34,-13.1,.03,.025,.24);box(steel,x,2.36,-13.12+range(-.06,.06),.06,.02,.045)}
// White key ends and playing surface toward the player (-Z).
box(black,-3.65,1.75,-13.1,1.77,.14,.72);
const ivory=mat(0xe9e7d9);
for(let j=0;j<29;j++){let x=-2.854-j*.057;box(ivory,x,1.841,-13.27,.054,.044,.36);
if(j%7!==2&&j%7!==6&&j<28)box(black,x-.028,1.889,-13.2,.035,.058,.21)}
box(rimMat,-3.65,1.85,-12.93,1.72,.12,.31);
for(let j=0;j<14;j++){box(black,-4.38+j*.043,1.925,-12.99,.026,.035,.024);box(j%3?steel:redLed,-3.35+j*.034,1.92,-13,.025,.022,.06)}
box(greenLed,-3.62,1.918,-12.95,.19,.02,.07);
for(const x of [-4.3,-3]){let b=box(steel,x,1.33,-13.05,.08,.88,.08);b.rotation.z=(x<-4?-.3:.3)}
// Pale pad sampler beside the keyboard, as on tape 3 at 15:14: display at the top,
// a four-by-four pad grid at the lower right, and a sheet of notes tucked behind it.
{const body=mat(0xcfcdc4,.6),pad=mat(0x57575c,.8),sx=-2.42,sz=-13.14,sy=1.86;
 box(black,sx,1.4,sz,.5,.86,.42);box(body,sx,sy,sz,.47,.07,.44);
 box(new THREE.MeshBasicMaterial({color:0x9fb38a}),sx+.02,sy+.04,sz+.15,.17,.012,.05);
 for(let a=0;a<4;a++)for(let b=0;b<4;b++)box(pad,sx-.05-a*.052,sy+.04,sz-.17+b*.052,.043,.012,.043);
 for(let k=0;k<5;k++)box(pad,sx+.19,sy+.04,sz-.16+k*.05,.03,.012,.025);
 box(redLed,sx+.13,sy+.04,sz-.17,.03,.012,.02);box(mat(0xe9e6da),sx-.02,sy+.045,sz+.25,.3,.004,.2).rotation.y=.2}
// Fabric backdrop.
const backdrop=paint(1024,512,(g,w,h)=>{}), projectionTex=canvasTexture(backdrop);
const projectionMat=new THREE.MeshBasicMaterial({map:projectionTex,color:0xc7b4ff});
box(mat(0x11101c),0,3.1,-15.67,14.5,4.3,.10);// Mal, tape 1 01:16: the banner is fixed to the ceiling in front of the rear wall and falls back to the wall, where
// its lower edge is fixed, so it hangs at an angle rather than flat against a straight wall.
// Mal, 01:06 to 01:16: it is loosely tied to the ceiling and dragged back so that it meets the wall in its lower
// half. So the cloth is slack, not a flat sheet: the lower half lies on the wall, the upper half sweeps forward to
// the ties and droops between them. How far forward the ties are is an estimate.
const screen=mesh(new THREE.PlaneGeometry(11.9,4.12,24,14),projectionMat,0,3.3,-15.56);screen.material.side=THREE.DoubleSide;
{const q=screen.geometry.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),t=Math.max(0,((y+2.06)/4.12-.45)/.55),sag=Math.sin(Math.PI*(x+5.95)/2.975)**2;
  q.setZ(i,1.75*t**1.6+.05*Math.sin(x*2.1)*t);q.setY(i,y-.38*t*t-.2*sag*t*t)}q.needsUpdate=true;screen.geometry.computeVertexNormals()}
for(const x of [-5.95,-2.975,0,2.975,5.95])box(steel,x,5.17,-13.81,.015,.46,.015);
// Painted fluoro banner behind the stage, after tape 2 at 05:00 and tape 4 at 27:45: a dark
// cloth with a ringed mandala of blue crackle cells and red-orange flame shapes, and pale
// mottled lobes either side. No lettering can be read on the tapes, so none is drawn.
let bannerDone=false;
function project(t){
 if(bannerDone)return;bannerDone=true;
 let g=backdrop.getContext('2d'),w=backdrop.width,h=backdrop.height,sd=7;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
 g.fillStyle='#120d2e';g.fillRect(0,0,w,h);
 // Pale mottled lobes, left and right.
 for(let side of [-1,1])for(let k=0;k<2;k++){
  g.save();g.translate(w/2+side*(330+k*105),h*(.5-.06*k));g.rotate(side*(.5+k*.16));
  g.beginPath();g.ellipse(0,0,58,190-k*40,0,0,TAU);g.fillStyle='#3a3f9c';g.fill();g.lineWidth=5;g.strokeStyle='#9fb4ff';g.stroke();g.clip();
  for(let i=0;i<150;i++){g.fillStyle=['#e9ecff','#f7b6df','#9fc4ff','#c9a2ff','#5a63d8'][Math.floor(r()*5)];g.globalAlpha=.55+r()*.4;g.beginPath();g.ellipse((r()-.5)*120,(r()-.5)*380,5+r()*11,4+r()*8,r()*3,0,TAU);g.fill()}
  g.restore()
 }
 g.save();g.translate(w/2,h*.47);g.scale(1.5,1);
 const ring=(r0,r1,n,fill,line)=>{for(let i=0;i<n;i++){let a0=i*TAU/n,a1=(i+1)*TAU/n,j0=(r()-.5)*.05,j1=(r()-.5)*.05;g.beginPath();g.arc(0,0,r1,a0+j0,a1+j1);g.arc(0,0,r0,a1+j1,a0+j0,true);g.closePath();g.fillStyle=fill[Math.floor(r()*fill.length)];g.fill();g.lineWidth=2.4;g.strokeStyle=line;g.stroke()}};
 const flames=(rad,len,n,dir)=>{for(let i=0;i<n;i++){let a=(i+.5)*TAU/n,wd=TAU/n*.46,tip=rad+dir*len*(.75+r()*.4);g.beginPath();g.moveTo(Math.cos(a-wd)*rad,Math.sin(a-wd)*rad);
  g.lineTo(Math.cos(a-wd*.35)*(rad+dir*len*.45),Math.sin(a-wd*.35)*(rad+dir*len*.45));g.lineTo(Math.cos(a-wd*.2)*(rad+dir*len*.2),Math.sin(a-wd*.2)*(rad+dir*len*.2));
  g.lineTo(Math.cos(a)*tip,Math.sin(a)*tip);g.lineTo(Math.cos(a+wd*.2)*(rad+dir*len*.2),Math.sin(a+wd*.2)*(rad+dir*len*.2));g.lineTo(Math.cos(a+wd*.35)*(rad+dir*len*.45),Math.sin(a+wd*.35)*(rad+dir*len*.45));
  g.lineTo(Math.cos(a+wd)*rad,Math.sin(a+wd)*rad);g.closePath();g.fillStyle=i%2?'#ff5a2c':'#f2362f';g.fill();g.lineWidth=2;g.strokeStyle='#ffb07a';g.stroke()}};
 const blues=['#20286f','#2a2f86','#1b2160','#343aa0','#272a78'];
 ring(196,232,34,blues,'#8fb2ff');ring(160,196,28,blues,'#a9c6ff');
 g.beginPath();g.arc(0,0,160,0,TAU);g.fillStyle='#1a1648';g.fill();flames(158,-46,16,1);
 ring(84,112,18,blues,'#8fb2ff');flames(84,34,12,1);
 g.beginPath();g.arc(0,0,84,0,TAU);g.fillStyle='#241a5c';g.fill();g.lineWidth=4;g.strokeStyle='#c7b4ff';g.stroke();
 flames(20,52,11,1);g.beginPath();g.arc(0,0,22,0,TAU);g.fillStyle='#ff7a3a';g.fill();g.beginPath();g.arc(0,0,10,0,TAU);g.fillStyle='#ffd9a0';g.fill();
 g.lineWidth=5;g.strokeStyle='#b9a2ff';g.beginPath();g.arc(0,0,234,0,TAU);g.stroke();
 g.restore();
 let v=g.createRadialGradient(w/2,h/2,120,w/2,h/2,w*.62);v.addColorStop(0,'#0b082000');v.addColorStop(1,'#0b0820b0');g.fillStyle=v;g.fillRect(0,0,w,h);
 // The banner reads ENTROPY (Mal). The logo follows the Entropy III flyer: a slanted white
 // wordmark with a dark red edge across a tall Roman three in teal and lime.
 g.fillStyle='#0d0a2599';g.fillRect(0,0,w,h);
 g.save();g.translate(w/2,h*.52);
 const pillar=(x0,x1,spread)=>{const top=-150,bot=170,mid=-28;
  g.beginPath();g.moveTo(x0,top);g.lineTo(x1,top);g.lineTo(x1+spread*.45,mid);g.lineTo(x0+spread*.45-(spread?0:0),mid);g.closePath();g.fillStyle='#3fa3b4';g.fill();
  g.beginPath();g.moveTo(x0+spread*.45,mid);g.lineTo(x1+spread*.45,mid);g.lineTo(x1+spread,bot);g.lineTo(x0+spread,bot);g.closePath();g.fillStyle='#cfe06a';g.fill();
  g.beginPath();g.moveTo(x0,top);g.lineTo(x1,top);g.lineTo(x1+spread,bot);g.lineTo(x0+spread,bot);g.closePath();g.lineWidth=5;g.strokeStyle='#f6e9c8';g.stroke();g.lineWidth=2;g.strokeStyle='#5a1030';g.stroke()};
 pillar(-118,-52,-120);pillar(-34,34,0);pillar(52,118,120);
 g.fillStyle='#cfe06a';g.strokeStyle='#f6e9c8';g.lineWidth=5;
 for(const [y,x0,x1] of [[-168,-150,150],[176,-262,262]]){g.beginPath();g.rect(x0,y,x1-x0,20);g.fillStyle=y<0?'#3fa3b4':'#cfe06a';g.fill();g.stroke()}
 g.transform(1,0,-.32,1,0,0);
 g.lineWidth=3;g.strokeStyle='#f6e9c8aa';for(const y of [-62,2])for(const sx of [-1,1]){g.beginPath();g.moveTo(sx*250,y);g.lineTo(sx*395,y);g.stroke()}
 g.font='italic 900 118px Impact,"Arial Black","Helvetica Neue",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
 g.lineWidth=26;g.strokeStyle='#f6e9c8';g.strokeText('Entropy',0,-30);g.lineWidth=18;g.strokeStyle='#5a0f2a';g.strokeText('Entropy',0,-30);
 g.fillStyle='#ffffff';g.fillText('Entropy',0,-30);
 g.restore();
 projectionTex.needsUpdate=true
}
project(0);
const uvMat=new THREE.MeshBasicMaterial({color:0x7f37ff});box(uvMat,0,.98,-10.025,10.5,.045,.035);for(let x=-4;x<5;x+=2){box(uvMat,x,1.05,-10.03,1.3,.048,.035);glow(x,.98,-9.99,0x7737ff,.62,.6)}
// Overhead truss and par cans rather than a modern LED rig.
function rod(m,a,b,r=.04,parent=scene){const d=new THREE.Vector3().subVectors(b,a);const obj=mesh(cylGeo,m,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,d.length(),r,parent);obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return obj}
for(let x=-7.5;x<7.5;x+=.75){for(let j=0;j<2;j++){rod(steel,new THREE.Vector3(x,4.7-j*.26,-10.65),new THREE.Vector3(x+.75,4.7-j*.26,-10.65),.035);rod(steel,new THREE.Vector3(x,4.7,-10.65),new THREE.Vector3(x+.75,4.44,-10.65),.022)}}
const beamGeo=new THREE.ConeGeometry(1,1,32,1,true);beamGeo.translate(0,-.5,0);
// Beams in the footage are brightest at the lens and dissolve into the haze.
const beamFade=new THREE.CanvasTexture(paint(4,128,(g,w,h)=>{let a=g.createLinearGradient(0,0,0,h);a.addColorStop(0,'rgba(255,255,255,1)');a.addColorStop(.12,'rgba(255,255,255,.62)');a.addColorStop(.45,'rgba(255,255,255,.26)');a.addColorStop(1,'rgba(255,255,255,.03)');g.fillStyle=a;g.fillRect(0,0,w,h)}));
const pal=[0x477aff,0x8d40ff,0x36ff91,0xffc26b,0x72b6ff,0xff489e,0xe7e9ff,0x39ffc2];
const spots=[];
for(let i=0;i<10;i++){
 let x=-7.4+i*1.64,z=-10.7-(i%2)*3.1,y=4.43,group=new THREE.Group;group.position.set(x,y,z);scene.add(group);const body=cylinder(black,0,.05,0,.17,.47,.17,group);const rim=cylinder(steel,0,-.2,0,.2,.08,.2,group);const lens=cylinder(new THREE.MeshBasicMaterial({color:pal[i%pal.length]}),0,-.25,0,.159,.035,.159,group);
 let m=new THREE.MeshBasicMaterial({color:pal[i%pal.length],map:beamFade,transparent:true,opacity:.085,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});
 const cone=mesh(beamGeo,m,0,-.27,0,2.1,15,2.1,group);const tight=mesh(beamGeo,m.clone(),0,-.28,0,.59,15,.59,group);tight.material.opacity=.05;const glowSprite=glow(x,y,z,pal[i%pal.length],1.8,.7);spots.push({group,cone,tight,lens,glowSprite,i,origin:new THREE.Vector3(x,y,z)})
}
const movingLights=[];for(let i=0;i<3;i++){let l=new THREE.SpotLight(pal[i],26,32,.64,.7,1.25);l.position.copy(spots[i*4].origin);scene.add(l,l.target);movingLights.push(l)}
const lasers=[];for(let k=0;k<2;k++){const positions=new Float32Array(3*2*12);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));let m=new THREE.LineBasicMaterial({color:k?0x46ff64:0x58a4ff,transparent:true,opacity:.62,blending:THREE.AdditiveBlending,depthWrite:false});const l=new THREE.LineSegments(geo,m);l.frustumCulled=false;scene.add(l);lasers.push({l,positions,k});glow((k?1:-1)*6.6,4.15,-11.1,k?0x72ff79:0x6699ff,1.2,.8)}
// Long soft haze particles create fog-rich 1990s club atmosphere.
const dustGeo=new THREE.BufferGeometry();let dust=new Float32Array(240*3);for(let i=0;i<240;i++){dust[i*3]=range(-11,11);dust[i*3+1]=range(.5,5);dust[i*3+2]=range(-14,15)}dustGeo.setAttribute('position',new THREE.BufferAttribute(dust,3));const dustPts=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xa4a5ff,size:.035,transparent:true,opacity:.42,depthWrite:false,map:glowTex,blending:THREE.AdditiveBlending}));scene.add(dustPts);
// Smoke banks. The camcorder saw the wash colour hanging in the air more than on people.
const hazeBanks=[];if(!software)for(let i=0;i<26;i++){let s=glow(range(-10,10),range(1.4,4.6),range(-11,13),0x4288ff,range(7,13),.0);s.material.fog=false;hazeBanks.push({s,x:s.position.x,z:s.position.z,y:s.position.y,ph:rand()*TAU,k:range(.5,1.2)})}
// Individually posed low-poly human anatomy rendered using instanced geometry.
// Audience-left booth. Dimensions are approximate, two decks, recessed operator well.
const boothX=-9.975,boxZ=-10.15,vinyl=[],deckLamps=[],boothDiscs=[],litFace=c=>new THREE.MeshBasicMaterial({color:c,toneMapped:false});
const walnut=mat(0x502936),lip=mat(0xc27a62),terracotta=mat(0xb0604b,.8),silver=mat(0xa3a4b1,.31,.57),jade=litFace(0x83ff9b),neon=litFace(0x9670ff);
function booth(x,y,z,w,h,d,m=black){return box(m,boothX+x,y,boxZ+z,w,h,d)}
function disc(x,y,z,r,h,m){let d=cylinder(m,boothX+x,y,boxZ+z,r,h,r);boothDiscs.push(d);return d}
// Mal, tape 1 04:06: the corner of the DJ box is not square but cut off at 45 degrees. On the tape it is the
// front corner at the stage end of the painted cloth, beside the gap.
booth(-.3,.43,-.6,3.05,.86,2.83,stageMat);booth(1.525,.43,-.905,.6,.86,2.22,stageMat);
// Steps up into the DJ box at its rear, on the stage side (Mal points to tape 1 15:08 for the steps to the DJ box).
// The tape does not show the steps themselves, so their number and exact spot are estimates.
for(let k=0;k<3;k++){const h=.86-.215*(k+1);box(stageMat,-8.0+k*.3,h/2,-11.75,.3,h,.85)}
booth(-.3,1.39,.71,3.06,1.14,.18,terracotta);
booth(0,1.81,.1,3.54,.12,.68,terracotta);booth(-.3,1.81,.6,2.94,.12,.36,terracotta);
booth(-.3,1.99,.7,3.1,.09,.22,lip);
booth(-.3,1.91,.813,2.85,.036,.035,jade);
{const g=new THREE.Group();g.position.set(boothX+1.53,0,boxZ+.5);g.rotation.y=Math.PI/4;scene.add(g);box(terracotta,0,.98,0,.86,1.96,.16,g);box(lip,0,1.99,0,.9,.09,.2,g)}
booth(-.3,.97,.81,2.85,.03,.03,neon);
for(let s of [-1,1]){
 const cut=s>0?.6:0,gx=s*.88-cut/2;
 booth(1.745*s,1.36,-.24-cut/2,.14,1.06,1.92-cut,terracotta);booth(1.745*s,1.93,-.24-cut/2,.17,.1,1.92-cut,lip);
 if(s<0)booth(1.77*s,1.38,.82,.08,1.09,.07,steel);
 booth(gx,1.435,.817,1.6-cut,.74,.045,mat(0x201929));booth(gx,1.45,.848,1.47-cut,.63,.025,grilleMat);
 for(let a of [-1,1])booth(gx+a*(.76-cut/2),1.45,.864,.025,.66,.025,silver);
}
// Desk layout from the lights-on walk-through at the start of tape 1, with Mal's corrections. Three Technics
// SL-1200s in all. The two seen side by side at 00:24 to 00:26 stood at the right edge of the desk, with the black
// mixer to their left (Mal). The sole deck at 00:20 to 00:21 was on the left hand side of the box, on the desk facing the
// stage, and to its right, on the desk at the corner, was the PA control with a microphone jutting out of its top (Mal).
{const red=mat(0xc23a4a,.7),blue=mat(0x4a5fb8,.7);
 for(const x of [-.56,-1.22]){booth(x,1.91,.18,.62,.08,.5,mat(0x8b8c80,.45,.4));disc(x+.05,1.967,.2,.225,.051,steel);disc(x+.05,2,.2,.212,.022,wooferMat);
  disc(x+.05,2.016,.2,.2,.006,red);for(const r of [.155,.095])disc(x+.05,2.02,.2,r,.004,r>.12?blue:red);disc(x+.05,2.022,.2,.045,.004,blue);disc(x+.05,2.03,.2,.012,.02,steel);
  let needle=booth(x-.2,2.039,.2,.016,.022,.27,silver);needle.rotation.y=-.36;disc(x-.25,2.02,.05,.036,.055,black);
  let marker=booth(x+.05,2.027,.2,.1,.004,.01,litFace(0xffffff));vinyl.push(marker);
  booth(x+.26,1.957,.36,.07,.015,.05,black);booth(x+.27,1.96,.0,.05,.015,.05,amberLed);booth(x-.27,1.957,.3,.03,.015,.2,black)}
 // Black mixer on the DJ's left of the decks (00:24, 00:30): rows of knobs over short faders.
 booth(.06,1.935,.18,.5,.15,.56,black);
 for(let k=-2;k<=2;k++){let x=.06+k*.09;for(let i=0;i<4;i++)disc(x,2.03,.02+i*.07,.02,.045,i?steel:amberLed);
  booth(x,2.014,.33,.02,.018,.16,steel);booth(x,2.027,.33+.04*Math.sin(k),.06,.026,.025,silver);
  for(let j=0;j<5;j++)deckLamps.push(booth(x+.03,2.013,-.06+j*.02,.013,.01,.014,litFace(j<4?0x50ff76:0xff763a)))}
 // Mal: the sole turntable was on the desk facing the stage, so the desk returns along the stage side of the box and
 // that deck is turned to face the stage. The PA controller box and microphone sat on the desk at the corner where
 // the two runs of desk meet, flat on the desktop rather than up on the edge.
 booth(1.37,1.81,-.72,.62,.12,1.0,terracotta);
 {const g=new THREE.Group();g.position.set(boothX+1.36,0,boxZ-.78);g.rotation.y=-Math.PI/2;scene.add(g);
  box(mat(0x8b8c80,.45,.4),0,1.91,0,.62,.08,.5,g);for(const [m,y,r,h] of [[steel,1.967,.225,.051],[wooferMat,2,.212,.022],[red,2.016,.2,.006],[blue,2.02,.155,.004],[red,2.021,.095,.004],[blue,2.022,.045,.004]]){const d=cylinder(m,.05,y,.02,r,h,r,g);boothDiscs.push(d)}
  const needle=box(silver,-.2,2.039,.02,.016,.022,.27,g);needle.rotation.y=-.36;cylinder(black,-.25,2.02,-.13,.036,.055,.036,g);
  const marker=box(litFace(0xffffff),.05,2.027,.02,.1,.004,.01,g);vinyl.push(marker);box(amberLed,.27,1.96,-.18,.05,.015,.05,g)}
 // Mal: the PA control and its microphone were beige.
 // Mal, 00:20: the PA controller sat in a birch-look box with a black control panel and switches, angled up towards
 // the user. The tape shows rows of small knobs, a display in the middle, two white switches along the bottom and a
 // dark microphone on a stem beside it.
 {const birch=mat(0xd8b98a,.6),pb=mat(0x17171a,.5);const g=new THREE.Group();g.position.set(boothX+1.2,1.87,boxZ+.08);g.rotation.y=Math.PI*1.25;scene.add(g); // low edge of the panel towards the DJ (Mal)
  box(birch,0,.06,0,.56,.12,.4,g);box(birch,0,.17,-.14,.56,.1,.12,g);const t=new THREE.Group();t.position.set(0,.2,.01);t.rotation.x=.42;g.add(t);
  box(birch,0,0,0,.56,.04,.42,t);box(pb,0,.022,0,.47,.012,.33,t);box(mat(0x2a3038,.3),0,.03,-.01,.14,.004,.09,t);
  for(let r=0;r<4;r++)for(let c=0;c<6;c++){if(c>1&&c<4&&r>0&&r<3)continue;box(litFace(0xbfc3c8),-.19+c*.076,.034,-.12+r*.058,.014,.012,.014,t)}
  for(const x of [-.06,.07])box(litFace(0xf2f0ea),x,.034,.125,.035,.012,.022,t);
  box(pb,-.33,.3,-.1,.014,.6,.014,g);const mic=box(pb,-.33,.62,-.06,.04,.04,.13,g);mic.rotation.x=.5;box(pb,-.33,.01,-.1,.1,.02,.1,g)}}
for(let i=0;i<17;i++)booth(-1.52+i*.032,1.6,-1.45,.025,.49,.54,mat([0x666262,0x392f51,0x973348,0xd0b883][i%4]));
booth(-1.25,1.23,-1.45,.7,.63,.69,black);
// DJ box details from the lights-on walk-through at the start of tape 1 (00:16 to 00:30, 03:36 to 03:44):
// salmon-painted timber joinery, a red spiral slipmat, black clip lamps on the front ledge, a cream
// telephone on the bench, an amplifier set into the back panel, a shelf with small pale boxes, a wedge
// monitor, a blacklight tube above, and a UV-painted cloth hung over the front.
{const red=mat(0xc23a4a,.7),blue=mat(0x4a5fb8,.7),creamP=mat(0xe6dcc0,.6);
 for(const x of [-.55,.3,.95]){booth(x,2.05,.6,.05,.13,.05,black);booth(x,2.13,.5,.07,.05,.2,black);booth(x,2.1,.4,.06,.02,.05,litFace(0xffd9a0))}
 // Mal, 00:26 to 00:27: the landline phone sat on a shelf to the right of the DJ, and next to it a large black
 // monitor speaker angled towards the DJ. The shelf is lower than the desk on the tape; its length is an estimate.
 booth(-1.5,1.6,-.68,.42,.06,.95,terracotta);booth(-1.5,1.66,-.38,.2,.05,.3,creamP);booth(-1.55,1.7,-.38,.06,.045,.27,creamP);booth(-1.45,1.69,-.35,.09,.012,.13,mat(0x6b6a58));
 {const g=new THREE.Group();g.position.set(boothX-1.5,1.95,boxZ-.9);g.rotation.y=1.14;scene.add(g);box(black,0,0,0,.38,.62,.32,g);box(grilleMat,0,0,.165,.33,.56,.02,g);
  for(const [y,r] of [[-.1,.13],[.18,.06]]){const c=cylinder(rimMat,0,y,.18,r,.012,r,g);c.rotation.x=Math.PI/2}}
 booth(.55,1.72,-1.52,1.0,.36,.3,terracotta);booth(.55,1.72,-1.36,.86,.24,.03,black);for(let k=0;k<6;k++)disc(.2+k*.14,1.72,-1.34,.022,.02,silver).rotation.x=Math.PI/2;booth(.55,1.8,-1.34,.5,.03,.012,litFace(0x9dffb0));
 booth(.2,2.32,-1.6,2.4,.05,.34,terracotta);for(let k=0;k<4;k++)booth(-.6+k*.3,2.42,-1.6,.2,.15,.18,creamP);
 // 00:29 to 00:30 (Mal): a second, smaller monitor speaker sits on the floor, angled up towards where the DJ stands
 // at the turntables. The tape shows it by the desk edge with a red badge on its grille.
 {const g=new THREE.Group();g.position.set(boothX-1.25,1.05,boxZ-.5);g.rotation.set(.5,Math.PI*.75,0,'YXZ');scene.add(g);box(black,0,0,0,.32,.44,.28,g);box(grilleMat,0,0,.145,.28,.4,.02,g);const c=cylinder(rimMat,0,.02,.16,.11,.012,.11,g);c.rotation.x=Math.PI/2;box(litFace(0xd0303a),0,-.17,.158,.04,.02,.005,g)}
 // Tape 1 04:02, from the floor in front of the box: two violet neon tubes end to end across the back of the box
 // at head height, with the DJ silhouetted against them (Mal: the neon backlight).
 // Mal, 04:01: the tube light is fixed to the wall behind the DJ, at the rear of the box, behind his face.
 // Mal, 04:03: the neon tube was directly above the CD storage on the rear wall. The tape shows two tubes end to end
 // with the rows of CD spines beneath them. Mal: both sat further left seen from the dance floor; at 04:02 the join
 // between the tubes is right behind the DJ's head, so they are centred behind the DJ.
 booth(0,2.3,-1.95,3.66,2.9,.1,mat(0x6a2b3a));for(const x of [-.95,.05])booth(x,3.3,-1.86,.9,.07,.07,uvMat);glow(boothX-.45,3.3,boxZ-1.75,0x7737ff,2.6,.7);fillLamp(boothX+.1,2.7,boxZ-1.2,0x6a3cff,5,3.5);
 // The cloth over the front is hand painted: pale blue with a red spiral on a stalk and red flame shapes (tape 1 04:02, tape 4 03:48).
 const cloth=canvasTexture(paint(512,256,(g,w,h)=>{const r=rng(1997);g.fillStyle='#7fb4c4';g.fillRect(0,0,w,h);g.globalAlpha=.35;for(let i=0;i<40;i++){g.fillStyle=['#5f9db5','#9fd0d8','#6aa7a0'][i%3];g.beginPath();g.ellipse(r()*w,r()*h,20+r()*50,8+r()*18,r()*3,0,7);g.fill()}g.globalAlpha=1;
  g.strokeStyle='#b5552e';g.lineWidth=20;g.lineCap='round';g.beginPath();g.moveTo(w*.06,h*.98);g.quadraticCurveTo(w*.22,h*.7,w*.4,h*.42);g.stroke();
  g.strokeStyle='#d8482f';g.lineWidth=7;g.beginPath();for(let k=0;k<70;k++){const an=k*.42,q=3+k*.95,x=w*.47+Math.cos(an)*q*1.5,y=h*.34+Math.sin(an)*q*.62;k?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
  g.fillStyle='#d93a35';for(let i=0;i<9;i++){const x=w*(.55+i*.05),t=h*(.5+r()*.25);g.beginPath();g.moveTo(x-w*.035,h);g.quadraticCurveTo(x-w*.01,t+h*.2,x,t);g.quadraticCurveTo(x+w*.02,t+h*.22,x+w*.04,h);g.fill()}
  g.fillStyle='#e8c25a';for(let i=0;i<5;i++){g.beginPath();g.arc(w*(.1+r()*.8),h*(.1+r()*.3),4+r()*5,0,7);g.fill()}}));
 const drape=mesh(new THREE.PlaneGeometry(2.3,.92),new THREE.MeshBasicMaterial({map:cloth,toneMapped:false}),boothX-.5,1.42,boxZ+.885);drape.userData.cloth=true;
 // Tape 1 00:16 to 00:19, from the stage: the painted cloth is also seen on the side of the box that faces the stage.
 const drape2=mesh(new THREE.PlaneGeometry(1.6,.92),drape.material,boothX+1.83,1.42,boxZ-.15);drape2.rotation.y=Math.PI/2;drape2.userData.cloth=true}
const boothGlow=new THREE.PointLight(0x94baff,4.4,4);boothGlow.position.set(boothX,3.05,-9.88);scene.add(boothGlow);
// Rear service counter, a side passage to the street and the room behind the decks.
// The gaps between camera shots are filled in with estimated dimensions.
const signage=[],cream=litFace(0xdacaba),chalk=litFace(0xeae3ce),coral=litFace(0xa84b46),tileRed=litFace(0x662a33),softWhite=litFace(0xfff7dd),mint=litFace(0xa6e7cb),brass=litFace(0xc19c64),rail=mat(0x32222a),signal=litFace(0xff8661),shadeBlue=litFace(0x304353);
function placard(x,y,z,w,h,txt,back='#261e2a',ink='#ffe7ae',flip=false){
 let panel=paint(768,128,(g,W,H)=>{g.fillStyle=back;g.fillRect(0,0,W,H);g.fillStyle=ink;g.fillRect(8,6,W-16,3);g.fillRect(8,H-9,W-16,3);g.textAlign='center';g.font='bold 78px Arial';g.fillText(txt,W/2,92,W-38)});
 let obj=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:canvasTexture(panel),toneMapped:false}),x,y,z);
 if(flip)obj.rotation.y=Math.PI;if(into===scene)signage.push({panel,x,y,z,w,h,flip});
}
function slab(x,y,z,w,h,d,m){let b=box(m,x,y,z,w,h,d);b.userData.structure=true;return b}
function tiles(x,z,w,d,m){const b=box(m,x,-.05,z,w,.10,d);b.userData.ground=true;meshes.push(b)}
function strip(x,y,z,w){box(steel,x,y+.05,z,w+.09,.11,.24);box(softWhite,x,y-.03,z,w,.05,.18);glow(x,y-.065,z,0xffedc0,1.5,.2)}
function fillLamp(x,y,z,co,p,d){const l=new THREE.PointLight(co,p,d,2);l.position.set(x,y,z);into.add(l)}
// Long luminous front broken up by metal mullions, service shelf, and backlit glass-door fridges behind
// the bar, which read as a row of bright white upright panels in the lights-on pan (tape 7 06:40, Mal).
// Back of the room as Mal describes it (sketch 3, 23 Dec 2026): the bar runs along the back wall and its left end
// angles down towards the south into a recess; the passage to the toilets is at the lower right, past the bar.
// At the rear left is a larger, darkened room for the tattooist and the masseuse, open to the main room and
// walled only on its outside faces, with a flanged corner showing on the outside of the building. Sizes are estimates.
slab(4.75,2.7,16,11.5,5.4,.32,wallMat);slab(11.25,4.0,16,1.5,2.8,.32,darkWall);
{// Mal: the bar's second run is about as long as the first and at a right angle to it, so the rear of the hall carries
 // on south beside the small room, with the wall behind that run on its east side.
 slab(-1.1,2.7,19.6,.32,5.4,7.2,wallMat);slab(-4.05,2.7,23.15,6.2,5.4,.32,wallMat);box(mat(0x3a2a33,.9),-7,4.3,19.5,.3,2.2,7.3);
 box(ceilingMat,-4.3,5.42,19.6,6.7,.28,7.3);tiles(-4.3,19.6,6.6,7.2,carpetMat);
 // Passage to the toilets, lit red (tape 1 01:35 shows a lit red doorway with a figure in it).
 // Tape 1 01:37, from the left of the stage: the doorway glows red at the far end, to the left of the bar.
 box(litFace(0xd2483a),11.25,1.3,17.25,1.5,2.6,.08);glow(11.25,1.4,16.3,0xff5a40,3,.5);slab(10.5,1.3,17.4,.15,2.6,2.8,coral);slab(12,1.3,17.4,.15,2.6,2.8,coral);box(litFace(0xb8403a),11.25,1.3,18.8,1.5,2.6,.1);box(darkWall,11.25,2.65,17.4,1.6,.12,2.9);tiles(11.25,17.4,1.5,2.8,cream);fillLamp(11.25,2.2,17.6,0xff6a50,7,4);glow(11.25,1.5,18.6,0xff6a50,2.2,.35);
 // The room at the rear left.
 const dk=mat(0x3a2a33,.9);slab(-13.75,1.6,23,13.5,3.2,.3,dk);slab(-20.5,1.6,15.42,.3,3.2,3.85,dk);slab(-20.5,1.6,21.07,.3,3.2,3.85,dk);slab(-20.5,2.65,18.25,.3,1.1,1.8,dk);slab(-15,1.6,11,6,3.2,.3,dk);
 const f=slab(-19.25,1.6,12.25,3.54,3.2,.3,dk);f.rotation.y=Math.PI/4;
 box(darkWall,-13.75,3.3,17,13.8,.15,12.3);box(darkWall,-7,4.35,15.75,.2,2.1,9.5);box(darkWall,-9.5,4.35,11,5,2.1,.2);tiles(-13.75,17,13.5,12,carpetMat)}
placard(11.25,2.85,15.82,1.3,.3,'TOILETS','#261e2a','#ffe7ae',true);
// Mal, tape 1 05:02: a giant octopus mannequin stood on scaffolding to give it height. The tape (04:54 to
// 05:07) shows orange brown tentacles over a tube frame with the stage lights far off beyond it, so it stood
// towards the rear of the hall. The rear right corner is Mal's own guess and is not confirmed.
{// Remodelled from every frame at 04:52 to 05:07 (Mal). The head is a bulbous mantle tipped back just under the ceiling
 // beams. Its eyes are large, about a quarter of the head's width: a dark blue disc with a pale horseshoe that glows
 // under the UV light, and a red patch beneath. The tentacles are nearly as thick as the head; they arch up over the
 // scaffold's standing tubes, which poke through between them, then hang to the floor, with a paler underside and a
 // whitish frilled edge. The scaffold is a tube tower with a ladder frame at one side.
 const OX=10.4,OZ=10.7,H=2.3,skin2=mat(0xd9772c,.75,0,{emissive:0x5a2a0a}),pale=mat(0xf0b98a,.8,0,{emissive:0x4a2c1a}),frill=mat(0xf1e4d6,.8,0,{emissive:0x4a4038});
 for(const a of [-.75,.75])for(const b of [-.75,.75]){cylinder(steel,OX+a,(H+1.3)/2,OZ+b,.03,H+1.3,.03)}
 for(const y of [1.0,2.0,H])for(const a of [-.75,.75]){box(steel,OX+a,y,OZ,.05,.05,1.5);box(steel,OX,y,OZ+a,1.5,.05,.05)}
 for(const a of [-.75,.75]){const d=box(steel,OX+a,1.5,OZ,.04,.04,1.8);d.rotation.x=.55}
 for(let k=0;k<7;k++)box(steel,OX-.75,.4+k*.38,OZ-.45,.03,.03,.6);cylinder(steel,OX-.75,H/2,OZ-.15,.025,H,.025);
 box(mat(0x2a2a2e,.9),OX,H+.04,OZ,1.6,.06,1.6);
 {const g=new THREE.Group();g.position.set(OX,H+1.5,OZ+.1);g.rotation.x=.38;g.scale.setScalar(1.08);scene.add(g);sphere(skin2,0,0,0,.95,.8,.95,g);sphere(skin2,0,.62,.12,.84,.9,.9,g);sphere(pale,0,-.42,0,.84,.45,.84,g);
  for(const e of [-1,1]){const q=new THREE.Group();q.position.set(e*.6,.3,-.66);q.lookAt(new THREE.Vector3(OX+e*3,H+1.2,OZ-3));g.add(q);q.rotation.set(0,-e*.8,0);
   const disc=cylinder(litFace(0x27306e),0,0,0,.3,.04,.3,q);disc.rotation.x=Math.PI/2;
   const u=new THREE.Mesh(new THREE.TorusGeometry(.16,.035,8,20,Math.PI*1.35),litFace(0xd8ff7a));u.position.set(0,.02,-.035);u.rotation.z=Math.PI*1.33;q.add(u);
   const m=cylinder(litFace(0xe8482e),0,-.4,.02,.2,.04,.1,q);m.rotation.x=Math.PI/2}}
 // Mal: the octopus had a lighter underside and long, thick tentacles. Their placement (Mal): the ends of the two
 // front tentacles hung from the ceiling on wire, longer than the rest and jutting out over the dance floor (04:56),
 // slumped in the middle where they partly touch the floor;
 // three at the rear dangle to the floor and one on its right is propped up by scaffolding (05:06). The last two are
 // not clear on the tape and are guesses.
 const seg=(x,y,z,nx,ny,nz,r)=>{const g=new THREE.Group();g.position.set((x+nx)/2,(y+ny)/2,(z+nz)/2);g.lookAt(nx,ny,nz);scene.add(g);const L=Math.hypot(nx-x,ny-y,nz-z);
  const c=cylinder(skin2,0,0,0,r*1.2,L+.08,r*.75,g);c.rotation.x=Math.PI/2;const u2=cylinder(pale,0,-r*.3,0,r*1.05,L+.06,r*.55,g);u2.rotation.x=Math.PI/2;box(frill,r*1.15,-r*.38,0,.05,r*.22,L+.04,g);sphere(skin2,x,y,z,r*1.02,r*.8,r*1.02)};
 for(const [k,[a,kind]] of [[-2.4,'front'],[-1.7,'front'],[Math.PI,'prop'],[.85,'hang'],[1.57,'hang'],[2.25,'hang'],[0,'hang'],[-.75,'hang']].entries()){
  let x=OX+Math.cos(a)*.8,y=H+.5,z=OZ+Math.sin(a)*.8;const n=kind==='front'?13:12;
  for(let j=0;j<n;j++){const r=(kind==='front'?.42:.4)-(kind==='front'?.022:.025)*j,b=a+(kind==='hang'?.3:.12)*Math.sin(k*1.7+j*.6);let out,dy;
   if(kind==='front'){out=j<2?.5:j<7?.34:.46;dy=j<2?.15:j<7?-.72:j<9?0:.5} // Mal: slumped in the middle, partly on the floor
   else if(kind==='prop'){out=j<5?.45:j<10?.1:.4;dy=j===0?.12:j<5?0:j<10?-.5:-.06}
   else{out=j<2?.5:j<3?.45:j<9?.13:.45;dy=j===0?.12:j===1?0:j===2?-.2:j<9?-.44*(1+.1*Math.sin(k*2.1)):-.08}
   const nx=Math.min(11.72,x+Math.cos(b)*out),ny=Math.max(.14,y+dy),nz=z+Math.sin(b)*out;seg(x,y,z,nx,ny,nz,r);x=nx;y=ny;z=nz}
  sphere(skin2,x,y,z,.11,.09,.11);
  if(kind==='front')box(steel,x,(y+5.3)/2,z,.012,5.3-y,.012);
  if(kind==='prop'){const px=OX-2.3;for(const b of [-.45,.45])cylinder(steel,px,(H+.3)/2,OZ+b,.025,H+.3,.025);box(steel,px,H+.28,OZ,.05,.05,.95);box(steel,px,1.2,OZ,.04,.04,.95)}}
 fillLamp(OX-.8,4.2,OZ-1.4,0x8a5cff,7,5)}
// Mal: neon tubes ran under the lip of the bar counter and lit its front from above. Tape 1 02:11 shows the
// front glowing warm white, so that colour is used.
const barFront=litFace(0xe6dcc6),barNeon=new THREE.MeshBasicMaterial({color:0xfff4d8});for(const x of [1,4.5])glow(x,.9,13.15,0xfff0cc,3.2,.3);
// Mal: the bar wrapped around two walls at right angles. One run faces the stage along the rear wall; a short
// 45 degree corner joins it to a second run of about the same length at a right angle, which the small room juts off.
slab(8.4,1.6,13.45,3.1,3.2,.2,mat(0x3a2a33,.9));
for(let i=2;i<5;i++){
 let x=-6.9+i*3.10;
 box(rail,x,.57,13.64,3.105,1.14,.61);box(barFront,x,.57,13.317,3.055,.84,.05);box(barNeon,x,.95,13.285,3.04,.078,.025);
 box(brass,x,.13,13.253,3.1,.05,.055);box(rail,x,1.14,13.58,3.11,.105,.94);box(brass,x,1.116,13.101,3.1,.028,.014);
 box(cream,x,1.5,15.75,3.11,2.96,.08);box(walnut,x,3.25,14.77,3.11,.55,2.11);box(rail,x,2.95,14.71,3.11,.1,2.24);
 strip(x,2.85,14.42,1.43);
 if(i%2===0){
 box(rail,x,1.1,15.37,2.36,2.2,.56);
 for(let j of [-1,1]){let a=x+j*.56;box(litFace(0xeef6f1),a,1.1,15.07,1.04,1.97,.05);glow(a,1.3,14.95,0xe8fff4,2.6,.28);box(softWhite,a+.46*j,1.15,15.016,.046,1.86,.03);
 for(let h=0;h<4;h++){let y=.55+.40*h;box(steel,a,y,14.974,.94,.043,.16);for(let k=0;k<5;k++){let u=a-.36+.17*k;box([jade,redLed,amberLed,chalk][(h+k)%4],u,y+.13,14.99,.103,.21,.09)}}box(black,a-j*.41,1.21,14.91,.04,.52,.05)}
 }else{
 box(walnut,x,.54,15.4,3.09,1.09,.58);for(let y of [1.1,1.63]){box(rail,x,y,15.44,3.04,.06,.43);for(let j=0;j<10;j++){let u=x-1.2+j*.27;box([shadeBlue,walnut,steel][j%3],u,y+.16,15.33,.13,.25,.13);box(chalk,u,y+.18,15.25,.115,.085,.01)}}
 box(steel,x,1.29,13.56,.56,.21,.42);box(black,x,1.46,13.67,.46,.17,.16);box(greenLed,x,1.47,13.58,.27,.058,.02);fillLamp(x,2.55,14.52,0xffddad,7,4);
 }
}
placard(3.1,3.26,13.69,3.45,.47,'B A R   /   COLD DRINKS','#32212b','#ffe3ac',true);
// The angled left end of the bar.
{const flange=(x,z,len,rot)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);
  box(rail,0,.57,0,len,1.14,.61,g);box(barFront,0,.57,-.323,len-.05,.84,.05,g);box(barNeon,0,.95,-.355,len-.06,.078,.025,g);box(brass,0,.13,-.387,len,.05,.055,g);box(rail,0,1.14,-.06,len+.04,.105,.94,g)};
 // Mal, tape 1 04:20 and 05:25: the corner is not rounded but set at 45 degrees, roughly at the centre of the
 // bar, which carries on from there into the small room at the rear. Lengths are estimates.
 flange(-2.83,14.17,1.75,Math.PI/4);flange(-3.45,18.75,8.4,Math.PI/2);
 for(const z of [17.4,20.6]){box(black,-1.42,1.45,z,.3,1.9,1.3);box(litFace(0xeaf2ff),-1.58,1.5,z,.03,1.5,1.1);for(let k=0;k<3;k++)box(black,-1.6,1.05+k*.45,z,.03,.03,1.1)}fillLamp(-2.6,2.6,20.5,0xffe0c8,6,5);
 // 04:14 and 05:26: red lit coolers stand on the counter; 05:29: a till at the far end.
 for(const [x,z] of [[1.6,13.75],[6.2,13.75]]){box(litFace(0xdc3327),x,1.36,z,.95,.34,.42);box(litFace(0xf6efe6),x,1.34,z-.215,.8,.05,.01);glow(x,1.4,z-.3,0xff4030,1.3,.35)}
 for(const z of [16.2,20.3]){box(litFace(0xdc3327),-3.38,1.36,z,.42,.34,.95);glow(-3.75,1.4,z,0xff4030,1.3,.35)}
 // Mal, 05:24 to 05:30, shot from the small room facing the bar: a grey cash register near the end of the run, a
 // rack of glassware against the wall, and a woman leaning on the wall behind the register, smoking.
 box(mat(0xa9a79f,.6),-3.3,1.4,22.3,.5,.42,.5);box(mat(0x8d8b84,.6),-3.42,1.66,22.3,.2,.12,.4);box(mat(0xa9a79f,.6),-3.2,1.24,22.3,.62,.1,.56);
 for(let k=0;k<4;k++){box(steel,-2.2,.95+k*.42,22.85,1.1,.02,.34);for(let j=0;j<6;j++)box(litFace(0xcfd8e6),-2.65+j*.18,1.05+k*.42,22.85,.09,.16,.09)}for(const a of [-.55,.55])box(steel,-2.2+a,1.35,22.85,.03,1.9,.03);
 box(mat(0xf4f1e8,.8),-1.70,1.48,22.2,.08,.014,.014);box(litFace(0xff6a2a),-1.745,1.48,22.2,.014,.016,.016); /* her cigarette, held at the mouth */fillLamp(-3.2,2.4,16,0xffe0c8,5,4)}
// Entry lobby and window. The frontage follows the photograph on the venue's own old website
// (The Embassy Ballroom, 115 President Street): a white rendered wall, timber double doors in a
// dark glazed surround, stepped slit windows either side, a steel space-frame canopy on tall
// columns, palms, globe lamps, a lawn and a white plinth sign. Sizes are read off that one photo.
// Mal (23 Dec 2026): the entrance was on the left hand side of the venue. The whole entry, frontage and forecourt
// are built facing south and then turned a quarter turn, so the street is on the left and the passage comes
// through the left wall.
const entry=new THREE.Group();entry.rotation.y=-Math.PI/2;entry.position.set(4,0,11.2);scene.add(entry);into=entry;
tiles(-8,19.08,8.5,6.5,cream);tiles(-5,27,29,10,mat(0x9c907f));
// Mal: the entrance did not open onto the dance floor. The ticket box was to the left of the entrance; from
// there you turned down an angled passage that came out in the main room facing the bar. Tape 1 02:10 to 02:30
// shows the red lobby with the timber doors, the lit ticket window to their right as seen from inside, a bench,
// a tall plant, pictures on the wall and white-framed glass cabinets of ballroom dancing gear along the passage.
// Sizes and the angle of the passage are estimates.
// Tape 1 02:14 looks down the passage: salmon red walls and a pale floor (Mal).
const salmon=litFace(0xc2574f);
slab(-13.6,.535,20.8,.2,1.07,2.7,salmon);slab(-13.6,2.565,20.8,.2,1.07,2.7,salmon);slab(-13.6,1.55,19.8,.2,.96,.7,salmon);slab(-13.6,1.55,21.9,.2,.96,.5,salmon);slab(-12.85,1.54,22,1.5,3.08,.29,salmon);box(litFace(0xcdb6a8),-12.9,3.15,20.75,1.6,.16,2.7);tiles(-12.9,20.75,1.5,2.6,cream);slab(-7.9,1.55,20.8,.2,3.1,2.7,salmon);
slab(-12.45,1.55,19.5,2.5,3.1,.2,salmon);slab(-8.15,1.55,19.5,.5,3.1,.2,salmon);
{const diag=(x,z)=>{const w=slab(x,1.55,z,5.1,3.1,.2,salmon);w.rotation.y=Math.PI/4};diag(-9.4,17.75);diag(-6.6,17.75);
 // Glass cabinets on the passage wall.
 const g=new THREE.Group();g.position.set(-9.27,0,17.62);g.rotation.y=Math.PI/4;into.add(g);const glass=new THREE.MeshBasicMaterial({color:0x2b3440}),glitter=[litFace(0xf2d77a),litFace(0xe9e9f2),litFace(0xe0607a),litFace(0x9fd4ff)];
 for(const u of [-1.25,1.25]){box(chalk,u,1.5,.05,2.2,1.5,.06,g);box(glass,u,1.5,.085,2.04,1.34,.03,g);for(const v of [-.51,.51])box(chalk,u+v,1.5,.1,.05,1.34,.04,g);
  for(let r=0;r<2;r++){box(chalk,u,1.02+r*.6,.14,2.04,.03,.12,g);for(let k=0;k<5;k++){const c=glitter[(k+r)%4];box(c,u-.8+k*.4,1.08+r*.6,.15,.2,.08,.09,g);box(c,u-.72+k*.4,1.14+r*.6,.15,.05,.1,.05,g)}}}
 fillLamp(-8.2,2.5,17.6,0xffe3c4,8,4.5)}
// Ticket box behind the lobby's left wall, with its lit window.
// Tape 1 23:03, looking in through the ticket window (Mal): pale walls, a poster on the back wall, cash trays on
// the counter and a woman with fair curly hair in a white top serving.
{const pw=litFace(0xe9d9d6);box(pw,-15.3,1.55,20.9,.1,3.1,2.5);box(pw,-14.45,1.55,22.1,1.7,3.1,.1);box(pw,-14.45,1.55,19.72,1.7,3.1,.1);box(litFace(0xcdb6a8),-14.45,3.1,20.9,1.7,.08,2.5);
 box(litFace(0x2f5fb0),-15.23,1.95,20.45,.02,.74,.52);box(litFace(0xf0cf3a),-15.215,1.82,20.45,.02,.3,.4);box(litFace(0xe9b7a0),-15.215,2.1,20.4,.02,.2,.16);
 for(const z of [20.4,20.75])box(litFace(0xe6d27a),-13.72,1.07,z,.3,.07,.26);box(litFace(0xf2f0ea),-13.75,1.06,21.3,.26,.05,.34)}
box(chalk,-13.48,1.05,20.9,.14,.08,1.66);box(chalk,-13.48,2.05,20.9,.1,.07,1.6);for(const z of [20.13,20.9,21.67])box(chalk,-13.48,1.55,z,.1,.95,.06);
box(cream,-13.36,1.0,20.9,.34,.06,1.6);glow(-13.4,1.6,20.9,0xfff0c0,2.2,.4);fillLamp(-12.6,2,20.9,0xfff0d0,6,3.5);
// Bench and plant by the doors, pictures on the wall. The plant stands in a cylindrical stainless steel pot
// (Mal, tape 1 02:17).
// Tape 1 02:20, from the end of the passage: ticket window ahead, main doors on the left, and a table for
// searching bags (Mal). A dark mat lies inside the doors.
box(litFace(0xd98a6a),-12.6,.74,21.3,.62,.05,1.3);for(const z of [20.75,21.85])for(const x of [-12.85,-12.35])box(steel,x,.36,z,.04,.72,.04);
box(mat(0x2a2a2e,.95),-10,.012,21.35,1.7,.02,1.0);
// Tape 1 02:22: a pale statue of a standing woman, in the Greek style, against the red wall to the right of
// the ticket window, with a wreath of flowers on her head. Mal thinks it may be Aphrodite (not confirmed).
{const st=litFace(0xe4d3bb),X=-12.0,Z=19.84;box(st,X,.09,Z,.5,.18,.4);
 for(const k of [-1,1])box(st,X+k*.075,.56,Z+.01*k,.12,.78,.13);box(st,X,1.0,Z,.3,.2,.17);box(st,X,1.24,Z,.25,.34,.15);box(st,X,1.44,Z,.33,.1,.16);
 box(st,X,1.54,Z,.09,.1,.09);box(st,X,1.68,Z,.17,.2,.18);box(litFace(0xd9b9a0),X,1.79,Z,.25,.09,.25);
 box(st,X-.18,1.2,Z+.02,.08,.42,.09);const a1=box(st,X-.1,.98,Z+.1,.08,.3,.08);a1.rotation.z=-.9;
 const a2=box(st,X+.12,1.3,Z+.1,.08,.32,.08);a2.rotation.z=1.1;box(st,X+.19,1.33,Z+.03,.08,.22,.09);
 // 02:23: the door into the ticket office beside the window, and prints or paintings on the wall by the statue (Mal).
 box(mat(0x1c1418,.9),-13.15,1.02,19.61,.8,2.04,.04);// 23:10, from the ticket counter (Mal): the tall plant is nearest, then the statue, then the two prints.
 for(const [x,y,c] of [[X+.34,2.12,0x4a3a34],[X+.66,1.78,0x5a4638]]){box(mat(0x1c1418,.8),x,y,19.615,.3,.42,.02);box(litFace(c),x,y,19.63,.23,.34,.02)}
glow(X,1.5,Z+.3,0xffd0b0,1.6,.25)}
cylinder(mat(0xc9ccd0,.25,.9),-12.6,.27,19.92,.21,.54,.21);cylinder(mat(0x4a3a2a,.9),-12.6,1.1,19.92,.03,1.2,.03);for(let k=0;k<11;k++){const l=box(mat(k%3?0x2f5a2e:0x8a7a4a,.9),-12.6+Math.cos(k*.9)*.24,1.0+k*.13,19.92+Math.sin(k*.9)*.2,.62,.03,.13);l.rotation.y=k*.9;l.rotation.z=.75}
box(litFace(0xd8c6b0),-7.99,1.9,21.3,.03,.6,.45);box(litFace(0xcbb39a),-7.99,1.9,20.3,.03,.7,.5);
box(litFace(0xcdb6a8),-8,3.15,19,8.35,.16,6.43);
for(let k=0;k<8;k++)box(steel,-8,.008,16+k*.8,8,.012,.014);
for(let k=0;k<10;k++)box(steel,-12+.8*k,.008,19,.014,.012,6.1);
for(let z of [17.5,20.6]){strip(-9.4,3,z,1.7);fillLamp(-9.1,2.66,z,0xffdbb8,10,4.8)}
slab(-11.48,1.54,22,1.22,3.08,.29,coral);slab(-9.43,2.76,22,2.94,.64,.29,coral);

const render=litFace(0xd9d7cf),timber=mat(0x7a4a2a,.7),pane=new THREE.MeshBasicMaterial({color:0x10141c}),frameBlue=mat(0x6f8296,.45,.5);
for(let x of [-10.86,-8.04]){
 box(tileRed,x,1.22,22,.16,2.44,.34);box(cream,x,1.2,22.2,.055,2.4,.09);
 box(timber,x,1.22,22.67,.098,2.42,1.26);
 box(cream,x,1.22,23.29,.11,2.43,.063);box(brass,x+(x<-9?.12:-.12),1.19,23.16,.052,.51,.055);
}
slab(-4.075,1.92,21.95,7.75,3.84,.4,render);slab(-15.4,1.92,21.95,6.6,3.84,.4,render);
slab(-9.6,4.74,21.95,18.8,1.8,.4,render);box(chalk,-9.6,5.68,21.95,19,.09,.52);slab(-23.45,2.82,21.95,9.5,5.64,.4,render);
// Dark glazed surround: panes beside and above the doors, in black mullions.
box(pane,-11.48,1.5,22.19,1.2,2.9,.06);box(pane,-8.05,3.3,22.19,8.1,1.55,.06);
for(let x of [-11,-8,-5])fillLamp(x,4.6,24.6,0xffe2c0,9,8);
for(let x of [-12.1,-10.86,-9.45,-8.04])box(black,x,2.05,22.24,.09,4.1,.08);
for(let y of [2.5,3.3,4.1])box(black,-8.05,y,22.24,8.1,.09,.08);
// Stepped slit windows and wall lights either side of the entry.
for(let [x0,dir] of [[-14.6,1]]){
 for(let r=0;r<5;r++)for(let c=0;c<(r<3?2:1);c++)box(pane,x0+dir*(c*.3+(r<3?0:.3)),3.55-r*.34,22.17,.24,.28,.04);
 box(softWhite,x0+dir*1.6,3.35,22.2,.16,.26,.12);glow(x0+dir*1.6,3.3,22.34,0xffe2b0,1.3,.45)}
// Space-frame canopy over the forecourt on four tall columns.
{const tubeMat=frameBlue,inst=[],A=new THREE.Vector3(),B=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),d=new THREE.Vector3(),m4=new THREE.Matrix4();
 const tube=(a,b)=>inst.push([a,b]),x0=-19.05,z0=22.6,mod=2.2,nx=11,nz=3,yb=5.75,yt=7.05;
 for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){let x=x0+i*mod,z=z0+k*mod;
  if(i<nx)tube([x,yb,z],[x+mod,yb,z]);if(k<nz)tube([x,yb,z],[x,yb,z+mod]);
  if(i<nx&&k<nz){let c=[x+mod/2,yt,z+mod/2];for(let [ax,az] of [[0,0],[1,0],[0,1],[1,1]])tube([x+ax*mod,yb,z+az*mod],c);
   if(i<nx-1)tube(c,[c[0]+mod,yt,c[2]]);if(k<nz-1)tube(c,[c[0],yt,c[2]+mod])}}
 const im=new THREE.InstancedMesh(cylGeo,tubeMat,inst.length);
 inst.forEach(([a,b],n)=>{A.fromArray(a);B.fromArray(b);d.subVectors(B,A);const len=d.length();q.setFromUnitVectors(up,d.normalize());m4.compose(A.clone().add(B).multiplyScalar(.5),q,new THREE.Vector3(.035,len,.035));im.setMatrixAt(n,m4)});
 into.add(im);
 for(let x of [-14.65,-3.65])for(let z of [24.8,29.2])cylinder(frameBlue,x,2.875,z,.13,5.75,.13)}
// Tape 1 02:29, from the centre of the entrance looking out: a white plastic chain strung as a rope barrier
// and a white van parked outside (Mal). Where each stood is an estimate.
{const wp=litFace(0xf1f0ea);for(let k=0;k<5;k++){const z=23.4+k*1.7;cylinder(wp,-11.15,.48,z,.035,.96,.035);cylinder(wp,-11.15,.02,z,.16,.04,.16);
  if(k<4)for(let j=0;j<6;j++){const u=(j+.5)/6;box(wp,-11.15,.9-.22*Math.sin(u*Math.PI),z+u*1.7,.03,.035,.3)}}
 const X=.9,Z=27.2,dk=mat(0x15171c,.6);box(wp,X,1.15,Z,1.9,1.7,4.7);box(wp,X,.62,Z+2.6,1.85,.64,.6);box(dk,X,1.5,Z+2.37,1.7,.62,.05);
 for(const sx of [-.96,.96]){box(dk,X+sx,1.5,Z+1.7,.03,.5,.9);for(const dz of [-1.5,1.7])cylinder(dk,X+sx*.95,.34,Z+dz,.34,.68,.34).rotation.z=Math.PI/2}}
// Globe lamps, palms, garden bed, lawn and the plinth sign.
for(let x of [-13.6,-2.4]){cylinder(frameBlue,x,1.2,30.2,.045,2.4,.045);sphere(softWhite,x,2.52,30.2,.19,.19,.19);glow(x,2.52,30.2,0xfff1d0,2.2,.6);fillLamp(x,2.4,30,0xffe6c0,7,7)}
{const trunk=mat(0x6b5a48,.9),frond=mat(0x3f6b34,.8);
 for(let [px,pz,h,lean] of [[-16.2,28.6,5.2,.5],[3.2,27.8,4.6,-.4]]){
  for(let k=0;k<6;k++)cylinder(trunk,px+lean*(k/5)**2,h*(k+.5)/6,pz,.17-.012*k,h/6+.03,.17-.012*k);
  for(let f=0;f<11;f++){const a=f/11*Math.PI*2,g=new THREE.Group();g.position.set(px+lean,h,pz);g.rotation.y=a;into.add(g);
   const b1=box(frond,.75,.12,0,1.5,.04,.34,g);b1.rotation.z=.2;const b2=box(frond,1.9,-.22,0,1.2,.035,.26,g);b2.rotation.z=-.55}}}
tiles(-1,37.5,48,11,mat(0x3f6a35));tiles(-5,31.5,29,1,mat(0x5a4a3a));
for(let k=0;k<14;k++){let x=-18+k*2.05+(k%3)*.3;if(Math.abs(x+9.3)<2.2)continue;k%2?box(mat(0x6d6258,.95),x,.14,31.5,.5,.3,.42):sphere(mat(0x2e5a2c,.9),x,.25,31.45,.36,.3,.36)}
{const pl=box(render,-.2,.6,30.6,2.3,1.2,.9);pl.rotation.x=-.12;for(let j=0;j<2;j++)box(pane,-.75+j*.5,.82,31.07,.34,.2,.03)}
for(let z of [25,27,29,31])box(steel,-5,.012,z,28,.015,.033);
for(let z of [24,26,28,30]){box(steel,-8.16,.48,z,.057,.96,.057);box(steel,-8.16,.044,z,.33,.065,.33)}
box(rail,-8.16,.91,27,.045,.068,6.06);
into=scene;

// Left wall. The dressing room model is removed (Mal): only the way to it is shown.
{const lw=mat(0x7d3e43);slab(-12,2.7,-1.435,.35,5.4,10.07,lw);slab(-12,4.25,5,.35,2.3,2.8,lw);slab(-12,2.7,8.7,.35,5.4,4.6,lw)}slab(-12,2.7,-11.25,.35,5.4,9.5,wallMat);
// Mal: tape 1 00:07 to 00:08 is the passage at the rear of the DJ box that led to the dressing room. It shows
// orange walls lit warm. A wall closes the back of the DJ box, with the lit passage mouth at its left end.
{const lit=litFace(0xe58a4c),Z=-13.3;slab(-8.85,2.2,Z,4.1,4.4,.16,mat(0x6a2b3a));slab(-11.35,3.35,Z,.95,2.1,.16,mat(0x6a2b3a));
 // Mal, tape 1 23:24 to 23:38: the dressing room, reached through this passage. The tape shows pale walls with a
 // dark timber rail, a framed picture in orange, and people sitting along the walls. Its size and exact spot are
 // estimates: it fills the space behind this wall, between the hall's side wall and the stage.
 {const cr=litFace(0xd9cfc0),dk=mat(0x3a2a22,.8),Z2=-15.75;box(cr,-9.45,1.3,Z2,4.9,2.6,.1);box(cr,-11.78,1.3,-14.55,.08,2.6,2.5);box(cr,-7.05,1.3,-14.55,.1,2.6,2.5);box(cr,-8.9,1.3,Z-.1,3.9,2.6,.05);
  box(litFace(0xc9bfb0),-9.45,2.62,-14.55,4.9,.06,2.5);tiles(-9.45,-14.55,4.7,2.4,mat(0x6a5a52,.95));
  box(dk,-9.45,1.75,Z2+.07,4.8,.07,.04);box(dk,-7.12,1.75,-14.55,.04,.07,2.4);box(dk,-11.72,1.75,-14.9,.04,.07,1.7);
  box(dk,-8.6,1.35,Z2+.08,.62,.8,.03);box(litFace(0xd8663a),-8.6,1.35,Z2+.1,.5,.68,.02);box(litFace(0xf2f0ea),-10.6,1.5,Z2+.08,.9,.7,.03);
  box(dk,-9.3,.44,Z2+.3,3.6,.08,.42);for(const x of [-11,-9.3,-7.6])box(dk,x,.2,Z2+.3,.06,.4,.38);box(dk,-7.32,.44,-14.3,.42,.08,1.5);
  fillLamp(-9.4,2.3,-14.5,0xffe6c8,7,4.5);fillLamp(-11.35,1.9,Z-.6,0xffb070,4,3)}
 box(rail,-11.35,2.32,Z+.06,1.05,.09,.1);box(rail,-10.86,1.16,Z+.06,.09,2.32,.1);glow(-11.35,1.6,Z-.2,0xffb070,2.2,.5);fillLamp(-11.3,1.8,Z+.6,0xffb070,5,3.5)}
// The venue's own CD collection, in a cabinet at the rear of the DJ box (tape 1 00:42 to 00:47, identified by
// Mal). It was for balls and dance events and was not used on the night.
{const cd=canvasTexture(paint(512,256,(g,w,h)=>{const r=rng(45);g.fillStyle='#15121c';g.fillRect(0,0,w,h);for(let j=0;j<4;j++){const y=6+j*62;for(let x=6;x<w-6;){const t=3+r()*4;g.fillStyle=r()<.62?['#e9e6ee','#cfd3e6','#f4f1e4'][Math.floor(r()*3)]:['#39305c','#7a3148','#2b4a6b','#111'][Math.floor(r()*4)];if(r()>.08)g.fillRect(x,y+r()*4,t,52);x+=t+1.5}g.fillStyle='#2b2433';g.fillRect(0,y+55,w,7)}}));
 mesh(new THREE.PlaneGeometry(1.9,.8),new THREE.MeshBasicMaterial({map:cd,toneMapped:false,color:0x8f8fb8}),boothX-.45,2.78,boxZ-1.89);
 booth(-.45,3.25,-1.91,2.0,.9,.03,black)}

// Mal, from tape 1 00:31: a low wall with a metal tube railing on top separated the dance floor from the carpeted
// section on the left. It ran along almost all of that side and opened to an entrance at the rear.
{const X=-8.88,Z0=-7.6,Z1=7.3,L=Z1-Z0,lw=mat(0x3a3038,.9),cap=mat(0x2a1a20,.6),tube=mat(0xc98a4a,.35,.7);
 box(lw,X,.36,Z0+L/2,.22,.72,L);box(cap,X,.735,Z0+L/2,.28,.03,L+.04);
 for(let k=0;k<=12;k++)cylinder(tube,X,.9,Z0+.08+k*(L-.16)/12,.022,.3,.022);
 const r=cylinder(tube,X,1.05,Z0+L/2,.028,L,.028);r.rotation.x=Math.PI/2}
// Hand painted banners hung high on the left wall, each above a wall light (tape 1 00:47 to 00:50, filmed from
// the left rear; Mal). Painted from those frames: the artwork is a best reading of blurred footage.
{const P=[
 [8.6,3.2,2.3,0x2a2a8c,(g,w,h)=>{const r=rng(7);g.fillStyle='#5f9a35';g.fillRect(0,0,w,h);for(let i=0;i<60;i++){g.strokeStyle=['#c9d84a','#3f7a2c','#9fc43c','#e6e36a'][i%4];g.lineWidth=6+r()*14;g.beginPath();const x=r()*w,y=r()*h*.8;g.moveTo(x,y);g.bezierCurveTo(x+r()*90-45,y+r()*70,x+r()*120-60,y+r()*60-30,x+r()*160-80,y+r()*110);g.stroke()}
   g.fillStyle='#26248f';for(let k=0;k<7;k++){const an=Math.PI*(.06+k*.147),L=h*(k%2?.78:.92);g.save();g.translate(w/2,h*1.02);g.rotate(an-Math.PI/2);g.beginPath();g.ellipse(0,-L/2,w*.085,L/2,0,0,7);g.fill();g.restore()}
   g.fillStyle='#e3dc52';for(const sx of [-1,1]){g.beginPath();g.moveTo(w/2+sx*w*.2,h*.62);g.lineTo(w/2+sx*w*.44,h*.3);g.lineTo(w/2+sx*w*.3,h*.66);g.fill()}
   g.fillStyle='#17134f';g.beginPath();g.ellipse(w/2,h*.36,w*.085,h*.2,0,0,7);g.fill();g.fillStyle='#26248f';g.fillRect(0,h*.9,w,h*.1)}],
 [1.2,2.3,2.6,0x6c55c8,(g,w,h)=>{g.fillStyle='#d98a5e';g.fillRect(0,0,w,h);g.fillStyle='#6a55cf';g.beginPath();g.moveTo(w*.2,h*.3);g.quadraticCurveTo(w*.5,h*.12,w*.84,h*.3);g.lineTo(w*.9,h);g.lineTo(w*.24,h);g.fill();
   g.fillStyle='#8a70e0';g.beginPath();g.moveTo(w*.34,h*.6);g.lineTo(w*.74,h*.6);g.lineTo(w*.8,h);g.lineTo(w*.32,h);g.fill();g.fillStyle='#3c3fb6';g.beginPath();g.ellipse(w*.52,h*.2,w*.1,h*.09,0,0,7);g.fill();
   g.fillStyle='#2a2140';g.fillRect(w*.27,h*.52,w*.09,h*.4);g.fillRect(w*.72,h*.52,w*.09,h*.4);g.strokeStyle='#4a3aa8';g.lineWidth=5;for(let k=0;k<5;k++){g.beginPath();g.moveTo(w*(.3+k*.11),h*.34);g.lineTo(w*(.36+k*.1),h*.58);g.stroke()}}],
 [-3.0,1.6,2.0,0x8aa6b8,(g,w,h)=>{g.fillStyle='#8fb0c2';g.fillRect(0,0,w,h);g.fillStyle='#5f8fa8';g.fillRect(0,0,w,h*.3);g.fillStyle='#15151c';g.beginPath();g.moveTo(w*.3,h*.25);g.lineTo(w*.62,h*.2);g.lineTo(w*.7,h*.62);g.lineTo(w*.5,h*.86);g.lineTo(w*.34,h*.6);g.fill();g.fillStyle='#e8e2a0';g.beginPath();g.ellipse(w*.56,h*.8,w*.1,h*.09,0,0,7);g.fill()}]];
 for(const [z,w,h,c,draw] of P){const y=3.75;box(litFace(c),-11.8,y,z,.03,h,w);box(black,-11.79,y+h/2+.03,z,.05,.05,w+.1);
  const m=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:canvasTexture(paint(384,Math.round(384*h/w),draw)),toneMapped:false,color:0xb8b8c8}),-11.775,y,z);m.rotation.y=Math.PI/2;
  glow(-11.6,2.3,z,0xff7a4a,1.6,.35)}}
// Fire exit doors at the top right of the venue (Mal), beside the stage, with the event's yellow generator outside
// them (Mal; tape 1 01:18 to 01:26, filmed in daylight before doors, looking in at the side of the stage).
{const white=mat(0xd9d6cf,.7),yel=mat(0xe8b21c,.6),Z=-13.6;
 for(const k of [-1,1])box(white,11.68,1.1,Z+k*.52,.3,2.2,1.0);box(darkWall,11.66,1.1,Z,.31,2.2,.04);box(steel,11.5,1.05,Z-.3,.04,.05,.36);box(steel,11.5,1.05,Z+.3,.04,.05,.36);box(rail,11.66,2.26,Z,.34,.1,2.2);
 box(litFace(0x35c46a),11.48,2.5,Z,.04,.2,.56);glow(11.4,2.5,Z,0x35c46a,.8,.3);
 box(yel,14.4,.95,Z-1.2,1.5,1.5,3.0);box(mat(0x2a2a2a),14.4,.14,Z-1.2,1.3,.28,2.8);box(mat(0x1c1c1c),13.64,1.25,Z-1.9,.02,.3,.7);box(mat(0xc8402a),13.64,.95,Z-1.9,.02,.12,.6);for(let k=0;k<4;k++)box(mat(0x8a6a10),13.64,.5+k*.09,Z-.5,.02,.04,.8);
 tiles(14.6,Z-1,5,7,mat(0x8f8f8c,.95));
 for(const k of [-1,1]){const r=box(steel,13.3,1.4,Z+.9+k*.2,.04,2.9,.04);r.rotation.z=.2}for(let k=0;k<7;k++)box(steel,13.05+k*.08,.35+k*.38,Z+.9,.03,.03,.4)}
// Tape 1 01:53: Mallorca Lee spraying the concrete of the car park at the rear of the venue in fluoro green. It
// read, on three lines: a smiley face and ML (Mallorca Lee), US/OZ (Ultra-Sonic, Australian tour), 97 (Mal). Placed on the concrete
// about halfway along the edge of the car park beside the building (Mal, from a present-day aerial photo). The
// car park is taken to be on the fire exit side; that side is an estimate.
tiles(15.6,1.5,7,29,mat(0x8f8f8c,.95));
{const gf=canvasTexture(paint(512,384,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle=g.fillStyle='#8dff3a';g.lineWidth=8;g.lineCap='round';g.beginPath();g.arc(120,70,48,0,7);g.stroke();g.beginPath();g.arc(120,74,27,.25,2.9);g.stroke();for(const x of [103,137]){g.beginPath();g.arc(x,54,6,0,7);g.fill()}g.font='italic bold 96px Arial';g.fillText('ML',210,106);g.fillText('US/OZ',70,230);g.fillText('97',190,350)}));
 const m=mesh(new THREE.PlaneGeometry(2.0,1.5),new THREE.MeshBasicMaterial({map:gf,transparent:true,toneMapped:false}),13.9,.012,0);m.rotation.x=-Math.PI/2;m.rotation.z=Math.PI/2}
// A scan light sat on top of each speaker stack beside the stage (tape 1 00:41, Mal).
for(const s of [-1,1]){const sx=s<0?-6:7.55;box(black,sx,3.56,-10.02,.5,.22,.4);const h=box(black,sx,3.86,-9.98,.36,.42,.5);h.rotation.x=.35;box(litFace(0xbfe4ff),sx,3.8,-9.72,.2,.2,.03).rotation.x=.35;box(litFace(0xff5030),sx+.16,3.6,-9.81,.04,.04,.02)}
// A low brick wall, about one brick wide.
const brickCanvas=paint(1024,256,(g,w,h)=>{
 let r=rng(171);g.fillStyle='#b99984';g.fillRect(0,0,w,h);
 for(let j=0;j<7;j++)for(let i=-1;i<12;i++){
  let x=(i+(j%2)*.5)*w/12,y=j*h/7;
  g.fillStyle=['#a55441','#b66752','#803e32','#904a39','#a6624f','#974e3a'][Math.floor(r()*6)];g.fillRect(x+1.8,y+1.6,w/12-3.6,h/7-3.2);
  g.fillStyle='#431d2444';g.fillRect(x+2,y+31,w/12-4,3)
 }
 for(let i=0;i<28000;i++){g.fillStyle=r()<.5?'#f7c99f23':'#2f141726';g.fillRect(r()*w,r()*h,2,1)}
});
const brick=mat(0xffd7cb,.92,0,{map:canvasTexture(brickCanvas)}),pipe=mat(0xbcc1c7,.24,.58,{emissive:0x34313e}),coping=mat(0xb26046);
const tubes=[];
function tube(x,y,z,h,r,horiz=false){
 let obj=cylinder(pipe,x,y,z,r,h,r);if(horiz)obj.rotation.z=Math.PI/2;
 tubes.push({x,y,z,h,r,horiz})
}
for(let i=0;i<6;i++){
 let x=(i-2.5)*3.02;
 box(brick,x,.31,9.26,3.02,.62,.23);box(coping,x,.645,9.26,3.02,.05,.25);
 for(let flip of [false,true])signage.push({panel:brickCanvas,x,y:.31,z:9.26+(flip?-.118:.118),w:3.02,h:.62,flip})
}
// Raised dance boxes on the open floor (Mal). The lights-on footage on tape 7 from about
// 03:15 shows two, one behind the other in line with the rear bar (06:34, 06:49): open steel frames about chest high with
// a dark square deck and cross braces, and empty water bottles piled underneath by the end.
// Their exact floor positions are estimates.
const danceBoxes=[[.8,3.0],[1.4,6.0]],houseOnly=[];
{const deck=mat(0x16201f,.7),steel2=mat(0x2c2c33,.45,.5),bottle=mat(0xa9c4dc,.35,.1),H=1.2;
for(let [x,z] of danceBoxes){
 box(deck,x,H,z,1.25,.06,1.25);
 for(let sx of [-1,1])for(let sz of [-1,1])box(steel2,x+sx*.59,H/2-.015,z+sz*.59,.045,H-.03,.045);
 for(let sgn of [-1,1]){box(steel2,x,H-.06,z+sgn*.59,1.2,.04,.04);box(steel2,x+sgn*.59,H-.06,z,.04,.04,1.2);box(steel2,x,.12,z+sgn*.59,1.2,.035,.035);box(steel2,x+sgn*.59,.12,z,.035,.035,1.2);
  let a=box(steel2,x,H/2+.03,z+sgn*.59,1.52,.025,.025);a.rotation.z=sgn*.72;let b=box(steel2,x+sgn*.59,H/2+.03,z,.025,.025,1.52);b.rotation.x=sgn*.72}
 for(let k=0;k<26;k++){let a=k*2.4,r=.12+.42*((k*37)%10)/10,o=box(bottle,x+Math.cos(a)*r,.04+(k%3)*.03,z+Math.sin(a)*r,.07,.07,.21);o.rotation.y=k*1.7;houseOnly.push(o)}
}}
// Rows of ceiling downlights, seen once the house lights come up on tape 7.
const downMat=new THREE.MeshBasicMaterial({color:0x2c2a30});
for(let x=-7.5;x<8;x+=3)for(let z=-7;z<12;z+=3){box(downMat,x,5.27,z,.24,.03,.24);houseOnly.push(glow(x,5.2,z,0xffe9cf,1.5,.55))}
// One brick wide, with a single rail along the top (Mal, who stood on it).
for(let z of [9.26]){
 tube(0,1.03,z,18.1,.032,true);
 for(let j=-6;j<6;j++){let x=1.51*(j+.5);tube(x,.85,z,.36,.025);tube(x,.69,z,.042,.052)}
 for(let x of [-9.016,9.016])tube(x,.85,z,.36,.032)
}
// Mal, tape 1 05:13: an exit led from the small room to an outdoor area. Which outside wall it was in is a guess.
// 05:33 (Mal): outside is the outdoor section and chillout area, against the exterior of the small room, with white
// lattice work along its boundary. Its size and the red lights strung over it are read loosely from the tape.
// Mal: the double doors to the outdoor chillout area face the bar from the opposite side of the room, so they are in
// the room's west wall and the chillout area lies beyond it.
{const wl=litFace(0xe9e7df);tiles(-23.1,18.25,5,8,mat(0x8c8479,.95));
 const lattice=(x,z,len,rot)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;scene.add(g);for(let u=-len/2;u<=len/2+.01;u+=.25)box(wl,u,1,0,.035,2,.03,g);for(let y=.12;y<2.05;y+=.25)box(wl,0,y,0,len,.035,.03,g);for(const u of [-len/2,len/2])box(wl,u,1.05,0,.09,2.1,.09,g)};
 lattice(-25.6,18.25,8,Math.PI/2);lattice(-23.1,14.25,5,0);lattice(-23.1,22.25,5,0);
 for(let k=0;k<9;k++){const z=14.65+k*.9;sphere(litFace(0xff4038),-25.3,2.35-.18*Math.sin(k/8*Math.PI),z,.05,.05,.05)}glow(-25,2.2,18.25,0xff5040,3,.25);fillLamp(-23,2.6,18.25,0xffd8b0,6,7);
 // Tape 1 22:24 to 22:34 (Mal): a white painted brick wall runs the length of this section below the lattice, and
 // a ball light on a pole stands among trees beside the line of people. Their spots are estimates.
 box(wl,-25.8,.6,18.25,.22,1.2,8.5);for(let y=.2;y<1.2;y+=.2)box(mat(0xbdbab2,.9),-25.915,y,18.25,.01,.012,8.5);
 {const leaf=mat(0x2e5a2c,.9),bark=mat(0x5a4a3a,.9);for(const [x,z,h] of [[-28.6,6.5,3.4],[-28.7,13.2,3.9],[-28.5,19.6,3.2]]){cylinder(bark,x,h/2,z,.14,h,.14);sphere(leaf,x,h+.5,z,1.5,1.2,1.5);sphere(leaf,x+.7,h+.1,z+.5,1,.9,1);sphere(leaf,x-.6,h,z-.6,1.1,.9,1.1)}
  cylinder(frameBlue,-27.7,1.2,13.6,.045,2.4,.045);sphere(softWhite,-27.7,2.52,13.6,.19,.19,.19);glow(-27.7,2.52,13.6,0xfff1d0,2.2,.6);fillLamp(-27.5,2.4,13.6,0xffe6c0,7,7)}
 // Mal: the chillout area had a pergola roof with lighting hanging from it. Tape 1 05:32 to 05:34, shot through the
 // doors, shows red lamps on chains and a ball on a chain that Mal reads as a disco ball. The roof's height and the
 // spacing of its timbers are estimates.
 {const Y=2.5;for(const x of [-25.55,-23.1,-20.75])for(const z of [14.3,18.25,22.2])box(wl,x,Y/2,z,.1,Y,.1);
  for(const z of [14.3,18.25,22.2])box(wl,-23.15,Y,z,5,.12,.08);for(let x=-25.5;x<-20.6;x+=.6)box(wl,x,Y+.09,18.25,.05,.07,8.1);for(let z=14.6;z<22.2;z+=.8)box(wl,-23.15,Y+.15,z,5,.03,.04);
  const red=litFace(0xff3a34),chain=mat(0x8a8d94,.4,.7);for(const [x,z,d] of [[-24.4,15.4,.45],[-22.3,16.3,.55],[-24.6,17.9,.5],[-22.1,19.3,.45],[-24.2,20.6,.55],[-22.6,21.5,.5]]){box(chain,x,Y-d/2,z,.012,d,.012);sphere(red,x,Y-d-.08,z,.1,.09,.1)}
  box(chain,-23.3,Y-.3,18.3,.012,.6,.012);sphere(mat(0xc9ccd4,.15,.95),-23.3,Y-.74,18.3,.15,.15,.15);for(let k=0;k<10;k++)box(litFace(k%2?0xffd0c8:0xffffff),-23.3+.15*Math.cos(k*2.4),Y-.74+.1*Math.sin(k*1.7),18.3+.15*Math.sin(k*2.4),.025,.025,.025);glow(-23.3,Y-.74,18.3,0xff8070,1.4,.3)}
 for(const [x,z] of [[-22.8,16.05],[-24.2,19.85]]){box(wl,x,.45,z,.5,.06,.5);for(const a of [-.2,.2])for(const b of [-.2,.2])box(wl,x+a,.22,z+b,.04,.44,.04)}
 for(const z of [17.35,19.15])box(chalk,-20.68,1.05,z,.06,2.1,.08);box(chalk,-20.68,2.14,18.25,.06,.08,1.88);box(litFace(0x2fd060),-20.3,2.42,18.25,.04,.18,.5);
 for(const k of [-1,1]){const d=box(mat(0xd9d6cf,.7),-21.1,1.05,18.25+k*1.2,.9,2.05,.05);d.rotation.y=k*.25}}
// The tattooist and the masseuse, seen on tape 1 at 05:09 to 05:22, in the room at the rear left. Their places
// inside the room are estimates.
// Mal, tape 1 05:09 to 05:23, shot from the top right of the room facing the doors to the courtyard: the massage
// table is out in the room and the tattoo artist sits with his back to the angled section of wall, so the tattoo
// setup is in the flanged corner. RM places the massage setup and RT the tattoo setup.
const RM=[-29.8,5.56],roomG=new THREE.Group();roomG.position.set(RM[0],0,RM[1]);scene.add(roomG);into=roomG;
// The tattoo setup is turned an eighth of a turn so the artist's back is square to the angled wall (Mal).
const RT=[-33.57,-.46],roomT=new THREE.Group();roomT.position.set(-19.4,0,-6.74);roomT.rotation.y=-Math.PI/4;scene.add(roomT);
const rust=mat(0x954941,.8,0,{emissive:0x321919}),linen=mat(0xe2dfd3,.9,0,{emissive:0x423c39}),towelling=mat(0x96b1c9);
strip(15,2.99,10.51,1.23);
// Tape 1 02:12: turning right from the bar end of the dance floor shows the room with fold out tables at the
// front and the massage table at the rear (Mal). The tables have orange tops.
{const top=mat(0xe07a4c,.7,0,{emissive:0x3a1c10});for(const [x,z,r] of [[-10.3,14.3,0],[-11.1,15.75,.5]]){const g=new THREE.Group();g.position.set(x-RM[0],0,z-RM[1]);g.rotation.y=r;into.add(g);box(top,0,.74,0,1.83,.04,.76,g);for(const a of [-.8,.8])for(const b of [-.3,.3])box(steel,a,.36,b,.04,.72,.04,g)}
 box(brass,-10.5-RM[0],.83,14.3-RM[1],.3,.14,.2);fillLamp(-10.6-RM[0],2.4,15-RM[1],0xffc9a0,5,4)}
fillLamp(14.7,2.57,10.49,0xffcf9b,11,5.7);fillLamp(16.24,1.82,13.67,0xffd295,6,3.2);
// Folding table and pillow.
for(let x of [14.17,15.79])for(let z of [10.43,11.04])box(steel,x,.364,z,.049,.728,.05);
box(black,15,.677,10.74,2.19,.147,.84);box(linen,15,.773,10.74,1.69,.071,.831);
box(linen,14.172,.819,10.74,.395,.112,.55);box(linen,15,.626,11.159,1.69,.345,.026);
box(towelling,15.55,.941,10.74,.86,.308,.67);box(towelling,15.55,.76,11.095,.86,.47,.065);
for(let z of [9.08,13.72]){
 into=z<10?roomG:roomT;let x=z<10?16.79:16.81;box(walnut,x,.788,z,.96,.076,1.73);
 for(let a of [-.35,.35])for(let b of [-.61,.61])box(steel,x+a,.391,z+b,.045,.78,.045);
 for(let k=0;k<4;k++)box([cream,brass,chalk,shadeBlue][k],x-.12,.926,z-.4+k*.225,.12,.192,.126)
}
into=roomG;for(let k=0;k<3;k++)box(linen,16.76,.892+k*.099,9.61,.68,.094,.37);
into=roomT;
// The work light, white chairs and green cup appear in the pan at 05:13.
for(const x of [14.67,15.88]){
 const back=x+(x<15?-.24:.24);
 box(linen,x,.449,13.96,.51,.079,.52);box(linen,back,.969,13.96,.066,.105,.49);
 for(let j=-2;j<=2;j++)box(linen,back,.707,13.96+j*.108,.042,.476,.034);
 for(let j of [-1,1])for(let k of [-1,1])box(linen,x+k*.21,.21,13.96+j*.21,.048,.42,.048)
}
box(black,13.98,.78,13.82,.55,.066,.86);
for(let z of [13.51,14.13])box(steel,13.98,.384,z,.47,.76,.045);
for(let i=0;i<4;i++)box([mint,redLed,chalk,shadeBlue][i],13.95,.88,13.56+i*.13,.083,.14,.085);
box(steel,14.03,1.35,14.16,.035,1.1,.035);box(softWhite,14.14,1.91,14.16,.28,.13,.18);
fillLamp(14.42,1.79,13.75,0xffdda0,3.5,2.8);
box(steel,16.38,1.29,13.51,.043,1.41,.043);box(softWhite,16.38,1.97,13.51,.23,.19,.2);glow(16.38,1.97,13.51,0xffd4ab,1.27,.59);
into=scene;


// Tape 1 01:26 to 01:33 (Mal: the sound engineer testing the equipment). Beside the racks stand tall pale speaker
// cabinets and a darker cabinet, and two warm-lit steps lead up to the stage.
{const pale=mat(0xd6cdb8,.8);box(pale,10.95,1.05,-10.75,.62,2.1,.6);box(pale,10.95,2.02,-10.44,.5,.1,.02);box(mat(0x4a4640,.8),10.2,.75,-10.75,.8,1.5,.7);for(const [dx,dy] of [[-.2,.3],[.2,.3],[-.2,-.2],[.2,-.2]])cylinder(black,10.2+dx,.8+dy,-10.39,.07,.02,.07).rotation.x=Math.PI/2;
 for(let j=0;j<2;j++){box(stageMat,9.0,.15+j*.29,-10.55-j*.32,1.0,.3+j*.58,.34);box(litFace(0xf0a050),9.0,.15+j*.29+.0+j*.14,-10.375-j*.32,.92,.2,.02)}glow(9,.5,-10.2,0xf0a050,1.2,.3)}
// Tape 1 03:49 (Mal): the lighting and staging control desk with CRT monitors, to the right of the stage on
// the east side. A desk lamp lights it. Its exact spot is an estimate.
{const X=9.75,Z=-7.9,crt=mat(0xcfc8b6,.7);box(black,X,.74,Z,.95,.05,2.5);for(const dz of [-1.15,1.15])for(const dx of [-.4,.4])box(steel,X+dx,.36,Z+dz,.05,.72,.05);
 // 03:49: a desk lamp, a CRT with a blue screen beside it and the operator standing at the desk. 03:51: a second
 // CRT in a pale case at the other end, the console with rows of lit buttons between them, and the dance floor beyond.
 // Mal: the CRTs sit at 45 degrees, turned in towards the operator, who sits at the centre of the desk.
 for(const [dz,c] of [[-.85,0x6aa8ff],[.95,0x58d0c0]]){const g=new THREE.Group();g.position.set(X-.12,0,Z+dz);g.rotation.y=dz<0?-Math.PI/4:Math.PI/4;scene.add(g);box(crt,0,1.0,0,.46,.42,.44,g);box(litFace(c),.235,1.01,0,.02,.3,.34,g);glow(X+.25,1.0,Z+dz*.8,c,.9,.3)}
 box(black,X+.85,.45,Z,.45,.06,.45);box(black,X+1.06,.75,Z,.05,.6,.45);
 const desk=box(mat(0x23232a,.6),X+.05,.83,Z+.05,.7,.06,1.1);desk.rotation.z=-.16;for(let k=0;k<18;k++)box(litFace([0xff5040,0xffc040,0x60ff80][k%3]),X-.15+(k%3)*.2,.86-(k%3)*.03,Z-.4+Math.floor(k/3)*.17,.035,.012,.035);
 sphere(litFace(0xffd9a0),X-.15,1.2,Z-1.15,.07,.07,.07);glow(X-.15,1.2,Z-1.15,0xffc080,1.4,.5);fillLamp(X+.3,1.5,Z-.8,0xffc890,4,3)}
// Audience-right rack faces and console. Relative sizes estimated from tape 1, 01:06.
for(let x of [8.67,9.29]){
 box(black,x,.85,-12.11,.61,1.64,.68);
 for(let edge of [-1,1])box(silver,x+edge*.285,.85,-11.76,.028,1.63,.04);
 for(let j=0;j<8;j++){
  let y=.212+j*.191;
  box(j%2?rimMat:wooferMat,x,y,-11.746,.533,.175,.047);
  box(steel,x-.065,y,-11.715,.302,.059,.015);
  box(j<2?redLed:greenLed,x+.183,y,-11.714,.039,.024,.017);
 }
}
for(let x of [9.95,10.72]){
 box(black,x,.52,-12.42,.76,.99,.78);
 box(steel,x,1.036,-12.42,.76,.06,.78);
 for(let j=0;j<8;j++){
  let u=x-.30+j*.086;
  box(black,u,1.072,-12.29,.018,.014,.31);
  box(j<6?ivory:redLed,u,1.097,-12.3+.091*Math.sin(j*4+x),.058,.03,.049);
  for(let k=0;k<3;k++)box(k===0?(j%4?jade:amberLed):black,u,1.098,-12.72+k*.083,.034,.043,.035)
 }
}
fillLamp(9.92,2.37,-12.15,0xffcb94,4,3.9);
// Mal, tape 1 01:08: amps and amplifier racks stood to the right of the stage, in the north east corner of the
// building. The frame shows road cases stacked two high with the lid of the top one open. They stand against the
// rear wall, leaving the way to the fire exit doors clear.
for(const [x,lid] of [[9.05,1],[10.0,0]]){
 for(let j=0;j<2;j++){const y=.36+j*.7;box(black,x,y,-15.25,.82,.66,.6);for(const e of [-1,1]){box(silver,x+e*.4,y,-14.94,.03,.66,.03);box(silver,x,y+e*.32,-14.94,.82,.03,.03)}
  for(let k=0;k<3;k++){box(k%2?rimMat:wooferMat,x,y-.2+k*.2,-14.945,.7,.17,.02);box(k?greenLed:redLed,x+.28,y-.2+k*.2,-14.93,.035,.022,.015)}}
 if(lid){const l=box(black,x,1.72,-15.5,.82,.6,.06);l.rotation.x=-.25;for(const e of [-1,1])box(silver,x+e*.4,1.72,-15.47,.03,.6,.03).rotation.x=-.25}
 else box(black,x,1.44,-15.25,.82,.06,.6)}
const tubeGroup=[],flashUnits=[],rays=[],rims=[],bubbleTubes=[],perTube=16;
for(let s of [-1,1]){
 for(let z of [-7,-1,5,11]){box(black,s*10,4.86,z,1.5,.19,.24);box(neon,s*10,4.745,z,1.38,.066,.07)}
 for(let x of [3.7,6.35]){box(black,x*s,3.94,-10.68,.82,.34,.37);let m=litFace(0x546488);box(m,x*s,3.94,-10.48,.72,.18,.03);let h=glow(x*s,3.93,-10.4,0xe1f3ff,3.5,.02);flashUnits.push({m,h})}
 for(let z of [-10.35,-13.8]){
  // Bubble tubes: upright clear cylinders of lit fluid with bubbles rising through them
  // (Mal; one is filmed close up on tape 2 at about 05:15).
  let x=6.55*s,m=new THREE.MeshBasicMaterial({color:0xe18736,transparent:true,opacity:.62});
  box(black,x,.98,z,.3,.2,.3);cylinder(m,x,1.83,z,.095,1.5,.095);cylinder(brass,x,2.6,z,.105,.06,.105);tubeGroup.push(m);bubbleTubes.push([x,1.08,z])
 }
 let lamp=new THREE.PointLight(0x5899ff,9,6.8);lamp.position.set(s*2.8,3.67,-10.01);scene.add(lamp);rims.push(lamp);
 for(let r=0;r<2;r++){
  let origin=new THREE.Vector3(s*(r?10.96:7.5),r?4.24:3.66,r?5.7:-9.7);
  box(black,origin.x,origin.y+.16,origin.z,.47,.54,.59);box(steel,origin.x,origin.y-.06,origin.z+(r?-.32:.32),.32,.25,.07);
  if(!r&&s===1){
   // Striped pale scanner housing, clear at 13:44 on the second tape.
   box(cream,7.5,3.78,-9.695,.74,.46,.659);
   for(let j=-3;j<=3;j++)box(j%2?black:amberLed,7.5+j*.092,3.956,-9.355,.092,.092,.025).rotation.z=.38;
   box(black,7.5,3.69,-9.339,.197,.147,.047);
   for(let j of [-1,1])box(silver,7.55+j*.473,3.045,-9.545,.051,.81,.061);
  }
  let halo=glow(origin.x,origin.y-.04,origin.z+(r?-.37:.38),0xffcc80,1.75,.85);
  let count=r?3:9;
  for(let j=0;j<count;j++){
   let m=new THREE.MeshBasicMaterial({color:0xffb054,map:beamFade,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.13,side:THREE.DoubleSide});
   let shaft=mesh(beamGeo,m,origin.x,origin.y,origin.z,.25,17,.25);rays.push({s,r,j,origin,shaft,halo,tip:new THREE.Vector3(),width:0})
  }
 }
}
let strobeOn=!matchMedia('(prefers-reduced-motion: reduce)').matches,flash=0,strobeDim=1,showColor=0x4288ff,attendance=1500,livePA=true,paT=99,beatTime=0,closing=false;
const dimLight=new THREE.Color(),hueColor=new THREE.Color(),scanDir=new THREE.Vector3();
// Tape 4, 19:54–20:02. Four samples a second of the colour changes at the stack.
const colours={w:0xffefc0,p:0xff2273,r:0xff4727,o:0xff8e27,b:0x306aff,v:0x9a3bff,y:0xffdf26,c:0x28dfff,g:0x18fa92};
const frames='ww pp ww pb pp vv wo rb ro bp pv pr yp wc cp yy pv bc pw cg cw cg wv gg gg gg gy gy gv bb pv cc'.split(' ');
let tapeNow=1,localSec=0;
// Lighting rigged in the ceiling along both sides of the dancefloor (Mal): a truss each side
// with cans angled in over the crowd. Spacing and count are estimates.
const sideLens=new THREE.MeshBasicMaterial({color:0x4288ff}),sideBeam=new THREE.MeshBasicMaterial({color:0x4288ff,map:beamFade,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.08,side:THREE.DoubleSide}),sideHalos=[];
for(let s of [-1,1]){
 box(steel,s*7.3,5.02,0,.09,.09,17.2);box(steel,s*7.3,4.84,0,.07,.07,17.2);
 for(let z=-8.4;z<=8.5;z+=1.2)box(steel,s*7.3,4.93,z,.05,.2,.05);
 for(let k=0;k<7;k++){
  let z=-7.8+k*2.6,o=new THREE.Vector3(s*7.3,4.62,z),aim=new THREE.Vector3(s*(k%2?1.2:3.4),0,z+(k%2?.8:-.8)),dir=aim.clone().sub(o).normalize();
  let can=box(black,o.x,o.y+.05,o.z,.24,.3,.24);can.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
  let lens=box(sideLens,o.x+dir.x*.17,o.y+.05+dir.y*.17,o.z+dir.z*.17,.2,.03,.2);lens.quaternion.copy(can.quaternion);
  sideHalos.push(glow(o.x+dir.x*.2,o.y+dir.y*.2,o.z+dir.z*.2,0x4288ff,.9,.5));
  if(!software){let shaft=mesh(beamGeo,sideBeam,o.x,o.y,o.z,.55,6.2,.55);shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);shaft.userData.sideBeam=true}
 }
}
// Warm backlight in the haze behind the stage, which turns the crowd and their raised hands
// into silhouettes from the back of the room (tape 2, 07:10 to 07:50).
const backlights=software?[]:[-4.5,0,4.5].map(x=>{const g=glow(x,2.9,-10.9,0xfff0c8,10,0);g.material.fog=false;return g});
const bubbleObj=new THREE.Object3D(),bubbleMesh=software?null:new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,5),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85}),bubbleTubes.length*perTube);
if(bubbleMesh){bubbleMesh.frustumCulled=false;scene.add(bubbleMesh)}
function rig(t,pulse){
 const tt=safe?t*.17:t,gate=(beatTime%32+32)%32;
 const seq=tapeNow===3&&localSec>=1194&&localSec<1202,idx=seq?Math.floor((localSec-1194)*4):Math.floor(tt*2.75)%32;
 const pair=frames[idx],gold=tapeNow===4||tapeNow===2&&localSec>=238&&localSec<336||tapeNow===3&&localSec>865&&localSec<945;
 const pattern=safe?0:seq?(idx>=23?2:1):gold?0:Math.floor(tt/5.33)%4;
 const hue=showColor,accent=safe?0x92bcff:gold?0xffe6ab:colours[pair[0]];
 // Short blackouts between hits, as on tape 4 around 19:54. Never in reduced effects.
 const dark=!safe&&!house&&!seq&&(tt*.31+Math.sin(tt*.07)*2)%1<.11;
 for(let h of hazeBanks){h.s.position.set(h.x+Math.sin(t*.05*h.k+h.ph)*2.2,h.y+Math.sin(t*.08+h.ph)*.3,h.z+Math.cos(t*.04*h.k+h.ph)*1.8);h.s.material.color.set(hue);h.s.material.opacity=house?.012:dark?.012:(.034+.03*pulse)*h.k}
 // Strobe as on the tape from 6:12 to 6:18, filmed from the centre of the stage facing the crowd: about three hard
 // blue-white hits a second that light the nearest dancers white, a blue haze afterglow with the crowd in silhouette,
 // then near black. Held to 2.8 hits a second (never more than three), and off under reduced motion.
 {const run=!safe&&strobeOn&&!house&&entered&&!paused&&(gate%16<7||tapeNow===0&&localSec>=372&&localSec<378.5),hit=run&&t*2.8%1<.17;
  flash=hit?1:run?flash*.72:flash*.5;if(flash<.02)flash=0;strobeDim+=((run?.12+.88*flash:1)-strobeDim)*(run?.6:.15)}
 for(let st of flashUnits){st.m.color.set(flash>.5?0xe6edff:0x242839);st.h.material.opacity=flash>.5?1:.012+.3*flash}
 for(let m of tubeGroup)m.color.set(house?0x55444f:livePA?0xff7a28:accent);
 sideLens.color.set(house?0x3a3840:hue);sideBeam.color.set(hue);sideBeam.opacity=house||dark?0:.05+.07*pulse;for(const h of sideHalos){h.material.color.set(hue);h.material.opacity=house?0:.35+.4*pulse}
 for(const b of backlights)b.material.opacity=house||dark?0:(livePA?.3+.38*pulse:.07+.1*pulse)+flash*.4;
 if(bubbleMesh){let n=0;for(const [bx,by,bz] of bubbleTubes)for(let k=0;k<perTube;k++){const u=(t*(.16+.05*(k%5))+k*.137)%1,a=k*2.4+t*1.3,r=.055*(.4+.6*((k*7)%5)/4),sz=.012+.006*(k%3);
  bubbleObj.position.set(bx+Math.cos(a)*r,by+u*1.46,bz+Math.sin(a)*r);bubbleObj.scale.setScalar(sz);bubbleObj.updateMatrix();bubbleMesh.setMatrixAt(n++,bubbleObj.matrix)}
  bubbleMesh.instanceMatrix.needsUpdate=true}
 for(let l of rims){l.color.set(flash>.5?0xe6edff:hue);l.intensity=house?2:6+pulse*8+flash*29}
 for(let marker of vinyl)marker.rotation.y=t*3.491;
 deckLamps.forEach((l,i)=>l.material.color.set((i%5)<1+(safe?2:pulse*4+Math.sin(t*6+i*.4))?(i%5<4?0x61ff77:0xff7034):0x102223));
 for(let a of rays){
  const {s,r,j,origin,shaft,halo,tip}=a;
  let phi=tt*(r?3.84:2.89)*s+j*TAU/(r?3:9),f=j/(r?2:8)-.5,sweep=Math.sin(tt*2.36+s*.6);
  const co=safe?0x88b0ff:gold?((tapeNow===2&&s===1&&localSec<290)?0xbb43fc:0xffe3a2):pattern===0?0xffe9be:pattern===3?(s<0?0x459fff:0x19ffab):colours[pair[+(f>0)]];
  let x,y;
  if(pattern===0){x=-s*6+Math.cos(phi)*5.2;y=3.28+1.67*Math.sin(phi)}
  if(pattern===1){x=-s*5+4.9*sweep+f*6;y=3.25+f*(2.6+Math.cos(tt*2))+.26*sweep}
  if(pattern===2){x=-s*5+sweep*6+f*2.17;y=3.38+Math.sin(tt*3.51)*1.27+f*.7}
  if(pattern===3){x=-s*2+f*17;y=3.3+Math.sin(tt*2.97+s)*.93+f*.47}
  tip.set(clamp(x,-11.7,11.7),clamp(y,1.92,5.16),r?-13:14.7);
  scanDir.subVectors(tip,origin);let len=scanDir.length();shaft.quaternion.setFromUnitVectors(down,scanDir.normalize());a.width=r?.23:pattern===2?.122:.139+.044*pulse;shaft.scale.set(a.width,len,a.width);
  a.on=!house&&(pattern!==2||j===0||j===5)&&(!r||pattern!==1);
  if(dark)a.on=false;
  shaft.material.color.set(co);shaft.material.opacity=!a.on?0:safe?.07:(r?.13:.24)+.16*pulse;
  if(!j){halo.material.color.set(co);halo.material.opacity=a.on?(safe?.52:.93):0}
 }
 screen.visible=!closing;neon.color.set(closing?0x434051:0x9670ff);
 if(!house){
 ambient.intensity=(.2+.24*pulse)*strobeDim+flash*.9;fill.color.set(hue);fill.intensity=(.62+.9*pulse)*strobeDim+flash*1.8;
 stageFill.color.set(hue).lerp(dimLight.set(0xffe8d8),.61);stageFill.intensity=(1.6+pulse)*strobeDim+flash*3;
 stageBack.color.set(accent);scene.fog.color.set(hue).multiplyScalar(dark?.03:.075+.05*pulse);scene.fog.density=.058;
 for(let st of spots){let co=st.i%4===0?accent:hue;for(let obj of [st.lens,st.cone,st.tight,st.glowSprite])obj.material.color.set(co);
 st.cone.material.opacity*=.35;st.tight.material.opacity*=1.6}
 for(let k=0;k<movingLights.length;k++)movingLights[k].color.copy(spots[k*4].lens.material.color)
 }
 if(cam.position.x>11.9||cam.position.z>16||cam.position.x< -11.7||cam.position.z< -12&&cam.position.x< -8.4){
 ambient.intensity=1.36;fill.color.set(0xffe1c6);stageFill.color.set(0xffdfc3);stageBack.color.set(0xd9dcff);scene.fog.density=.023;scene.fog.color.set(0x171321);for(let h of hazeBanks)h.s.material.opacity=0
 }
 // Thin planes and separate diverging pencil beams, alternating with the radial effects.
 for(let l of lasers){
  let s=l.k?1:-1,x=s*7.5,y=3.61,z=-9.36;
  l.l.visible=!house&&!safe&&!gold&&(pattern===2||pattern===3||seq);
  for(let j=0;j<12;j++){
   let u=j/11-.5,off=j*6,tx=-s*4.75+Math.sin(tt*2.75+s)*4.32+u*(pattern===2?3.7:13.8);
   l.positions.set([x,y,z,clamp(tx,-11.8,11.8),clamp(3.58+Math.sin(tt*2.97+s)*.93+u*(pattern===2?1.78:.26),2,5.1),15.65],off)
  }
  l.l.geometry.attributes.position.needsUpdate=true;l.l.material.opacity=.22+pulse*.37;
  l.l.material.color.set(seq?colours[pair[l.k]]:l.k?0x22ff97:0x3eabff)
 }
}
const count=1500,people=[],allGuests=[],positions=[];
const skins=[0xd6a17e,0x986446,0xe4b38f,0x7c5141,0xb87c55,0xe8bba0],clothes=[0xeeeeea,0x1e2633,0x25212b,0x181a22,0x34524e,0x652e42,0x5f6682,0x6b4937,0xc7ccd3,0x2f384e,0x783336],trousers=[0x292c42,0x333d4d,0x23242b,0x586179,0x313436,0x636063],hairColors=[0x271b18,0x32231d,0x161419,0x5a3d26,0x998062,0x604b30];
for(let row=0;row<45;row++)for(let k=0;k<39;k++){
 let x=(k-19)*.573+(row%2-.5)*.29+range(-.055,.055),z=-9.06+row*.454+range(-.071,.071);
 if(row>=40){
  if((k+row)%2===1||row===44||Math.abs(x-1.55)<3.4||Math.abs(x)>8.93)continue;
  z=10.04+(row-40)*.711+range(-.075,.075)
 }
 if(z>12.31||(z<-6.25&&x<-10.2)||(z<-7.7&&x<-7.4)||(Math.abs(x)<1.1&&z>2.2&&z<5.35))continue;
 positions.push({x,z,rank:rand()+Math.max(0,z-6)*.047+Math.max(0,Math.abs(x)-8)*.063});
}
if(positions.length<count)throw Error('Crowd layout capacity');positions.sort((a,b)=>a.rank-b.rank);positions.length=count;
const makePerson=(x,z,role='crowd',opts={})=>withGloves({x,z,role,y:role==='crowd'?0:.89,scale:role==='crowd'?range(.86,1.045):1.03,skin:pick(skins),shirt:pick(clothes),pants:pick(trousers),hair:pick(hairColors),phase:rand()*TAU,ang:role==='crowd'?range(-.43,.43)+Math.atan2(x,z+12):Math.PI,amp:range(.45,1.1),style:Math.floor(rand()*5),glow:rand()<.095,glowColor:pick([0x91ff1f,0x27c8ff,0xff397e,0xffd438]),...opts});
function withGloves(p){if(p.role==='crowd'&&(p.phase*997)%1<.08)p.gloves=true;return p}
// Stage MCs by host number: 0 MC Preecha, 1 DJ Kev, 4 Rob Fender. MCs carry no name label; only the DJ
// playing in the DJ box and UltraSonic on stage are labelled (Mal).
// DJ looks from attendee descriptions. Others keep the booth default.
const djLooks={'Mr.T':{cap:true,shirt:0xe9e7ee,top:'long'},// Tape 1 03:41 to 04:02: pale long sleeved top and a cap (Mal names him at 04:02).
 'DJ Hutcho':{cap:true,beard:true,glasses:true,shirt:0x1d1d24,pants:0x2b2e38},'DJ Kev':{shirt:0xf2efe8,pants:0x141418},
 // Paul Holden: white shirt, seen from behind in the DJ box on tape 2 at 02:27 (identified by Mal).
 'DJ Paul Holden':{shirt:0xf4f2ec,cap:false}};let djBase=null;
for(let i=count-1;i>0;i--){let k=Math.floor(rand()*(i+1));[positions[i],positions[k]]=[positions[k],positions[i]]}
positions.forEach(p=>allGuests.push(makePerson(p.x,p.z,'crowd',p.z>9?{ang:Math.PI+range(-.65,.65),amp:.16,style:4}:{})));
// Keep the original seeded guest positions and give repeatable cues to a minority.
allGuests.forEach((p,i)=>{
 p.glow=p.glow&&p.z<9;
 if(p.glow)p.glowColor=[0x95ff27,0xff6823,0x45ff85,0xff3939,0xf9ff4c,0x58bdff][i%6];
 // Whistles were everywhere on the floor: about one raver in nine has one on a cord and blows it every few seconds.
 p.whistle=!p.glow&&p.z<9&&i%9===4;
 p.offset=(i*1.61803%1)*9;p.whistleColor=[0xffd02a,0xff4fa3,0x7dff5a,0x3fd0ff,0xff7a1f][i%5];
 // Five days before Christmas: a few Santa hats, and white dust masks as on tape 1.
 p.santa=i%43===9;p.mask=!p.santa&&!p.whistle&&i%47===13;
 dress(p,i);
});
// Looks sampled from the camera tapes: white and black T-shirts with chest logos, football
// jerseys with numbers, singlets, crop and halter tops, bare chests, caps worn both ways,
// shaved heads, bleached crops, ponytails and long hair. Each guest keeps one look all night.
function dress(p,i){
 for(let [bx,bz] of danceBoxes)if(Math.abs(p.x-bx)<.9&&Math.abs(p.z-bz)<.9)p.z=bz+(p.z<bz?-1:1)*(.95+Math.abs(p.x-bx)*.2);
 const r=k=>{let x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)},of=(a,k)=>a[Math.floor(r(k)*a.length)];
 p.fem=r(1)<.36;p.bw=p.fem?.8+r(2)*.1:.93+r(2)*.22;p.bd=p.fem?.88+r(3)*.1:.95+r(3)*.28;
 if(p.fem)p.scale*=.935;
 const hc=r(5);if(hc<.11)p.hair=0xd3bd82;else if(hc<.17)p.hair=0xeee1a4;else if(hc<.2)p.hair=0x8b3d24;
 const hs=r(6);p.hairStyle=p.fem?(hs<.38?'long':hs<.64?'pony':hs<.86?'bob':'short'):(hs<.2?'shaved':hs<.5?'crop':hs<.74?'short':hs<.92?'spiky':'long');
 const hw=r(7);
 if(!p.santa&&!p.fem&&hw<.15){p.cap=true;p.capBack=r(8)<.38;p.capColor=of([0xf2f0ea,0x15161c,0x1c2a55,0xb3202a,0x2f5d3b,0x8f8f96],9)}
 else if(!p.santa&&hw>.97)p.beanie=of([0x1b1c22,0x7a2230,0x2b3b66,0xd8d5cc],9);
 const sh=r(15);p.shirt=sh<.3?of([0xf3f1ea,0xe9e7e0,0xdcdfe6],16):sh<.52?of([0x15161b,0x1c1d24,0x222430],16):sh<.72?of([0x1d2a4f,0x5f6470,0x8d9098,0x2f384e],16):of([0xd8541c,0xb5202c,0x8fd32a,0x39a7e0,0xe9c02a,0x7b3fa0,0x1f7a5a,0xd85a9a],16);
 const tt=r(10);p.top=p.fem?(tt<.3?'crop':tt<.52?'singlet':tt<.62?'bra':'tee'):(tt<.13?'singlet':tt<.23?'long':tt<.28?'bare':'tee');
 const light=((p.shirt>>16&255)*3+(p.shirt>>8&255)*6+(p.shirt&255))/10>140,pr=r(11);
 p.print=p.top==='tee'||p.top==='long'?(pr<.24?'logo':pr<.34?'number':pr<.45?'band':pr<.54?'back':pr<.6?'split':null):p.top==='singlet'&&pr<.3?'band':null;
 p.printColor=light?of([0x16254f,0xb3202a,0x15161b,0x1f7a5a,0xd8541c],12):of([0xf3f1ea,0xf3f1ea,0xe9c02a,0xd8541c,0x8fd32a,0x39a7e0],12);
 const pt=r(13);p.shorts=pt<(p.fem?.24:.08);p.baggy=!p.fem&&pt>.55;
 if(pt>.3&&pt<.62)p.pants=of([0x3d5a8c,0x4a6aa0,0x2c3f66,0x6f86ad],14);
 p.shoe=of([0xe9e9ea,0xe9e9ea,0x1c1c22,0x2b5fc4,0xb3202a,0x8a6a45],17);
 p.goatee=!p.fem&&r(18)<.09;p.shades=r(19)<.035;p.lip=p.fem?0xa8455a:0x6e3a33;
}
const sticks=[];
if(!software)for(const halo of [false,true]){
 const m=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,6),new THREE.MeshBasicMaterial({
  fog:false,transparent:halo,opacity:halo?.18:1,depthWrite:!halo,blending:halo?THREE.AdditiveBlending:THREE.NormalBlending
 }),count);
 m.frustumCulled=false;scene.add(m);sticks.push(m)
}
let whistleHold=false,lastCall=-Infinity;
function whistleCue(p,t,dx,dz,d2){
 const age=(t+p.offset)%9;
 p.lift=closing?0:whistleHold?1:clamp(Math.min(age/.34,(2.3-age)/.31),0,1);
 const note=age<.72?age-.38:age<1.3?age-.78:age-1.4;
 if(note<0||note>.125||d2>30||safe||muted||!entered||closing||!ac||!gain||
    (vimeo?!vRun:video.paused||video.seeking)||document.hidden||ac.currentTime-lastCall<.55||
    cam.position.x>11.9||cam.position.z>15.9||cam.position.x< -11.7)return;
 lastCall=ac.currentTime;
 const voice=ac.createOscillator(),amp=ac.createGain(),at=lastCall+.01,len=age<.72?.142:age<1.3?.226:.3;
 const freq=1690+23*p.offset;
 voice.frequency.setValueAtTime(freq*.91,at);
 voice.frequency.linearRampToValueAtTime(freq,at+.028);
 voice.frequency.linearRampToValueAtTime(freq*.964,at+len);
 amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(.031/(1+d2*.17),at+.023);
 amp.gain.linearRampToValueAtTime(0,at+len);
 voice.connect(amp);
 if(ac.createStereoPanner){const pan=ac.createStereoPanner();pan.pan.value=clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.sqrt(d2),-1,1);amp.connect(pan);pan.connect(gain)}
 else amp.connect(gain);
 voice.start(at);voice.stop(at+len+.01);
}
const nearLimit=64;
for(let i=0;i<nearLimit;i++)people.push(allGuests[i]);
people.push(makePerson(0,-11.73,'mc',{skin:0xf4c8a8,cap:true,shirt:0x20202a,pants:0x394056,hair:0x382118,phase:.3,scale:1.03}),makePerson(1.2,-13.96,'keys',{skin:0xe7ba97,shirt:0x171723,pants:0x424951,phase:1.4}),makePerson(-3.65,-13.68,'keys',{skin:0xe4b38f,shirt:0xe5e1e0,pants:0x303141,phase:2.6}),makePerson(boothX-.5,-10.61,'dj',{y:.86,skin:0xe7ba97,shirt:0x313348,pants:0x383a49,phase:1.6,scale:.984}));
const distant=[],farBody=new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true});
if(!software){
 for(let k=0;k<15;k++){let g=k===0?new THREE.CylinderGeometry(.24,.19,.68,7):[1,2,10].includes(k)?new THREE.SphereGeometry(1,7,5):k>8?new THREE.BoxGeometry(1,1,1):new THREE.CylinderGeometry(1,1,1,5);
 let m=new THREE.InstancedMesh(g,farBody,count);m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);distant.push(m)}
}
let nearN=0;const farVisible=[],workObj=new THREE.Object3D();
// Layered crowd lighting, from tape 3 01:47 to 01:56 (57:47 overall, Mal): the light comes from the stage end and from
// the moving cans, through thick haze. People near the stage or under a beam are lit; the rest stand in darkness and
// read as silhouettes against the bright haze behind them. Each guest gets a brightness from where they stand.
const pools=[];let lumNow=1,hazeLift=0,stageGlow=.6;
// The stage end is bathed in bright light that swells and drops away (tape 3 01:47 to 03:00). Three sheets of lit
// haze stand across the room, strongest at the stage, so the front of the crowd is washed out in light and everyone
// nearer the camera is a dark shape against it. A sheet fades as the camera nears it and is hidden from behind.
const hazeTex=(()=>{const cv=document.createElement('canvas'),w=cv.width=256,h=cv.height=128,g=cv.getContext('2d');const r=g.createRadialGradient(w/2,h*.42,4,w/2,h*.42,w*.55);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,h);const f=g.createLinearGradient(0,h*.72,0,h);f.addColorStop(0,'rgba(0,0,0,0)');f.addColorStop(1,'rgba(0,0,0,1)');g.globalCompositeOperation='destination-out';g.fillStyle=f;g.fillRect(0,0,w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t})();
const hazeSheets=[[-9.3,.62],[-6.2,.34],[-2.8,.17]].map(([z,k])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(27,6.4),new THREE.MeshBasicMaterial({map:hazeTex,color:0xffffff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));m.position.set(0,3.1,z);m.renderOrder=3;scene.add(m);return {m,z,k}});
const hazeTint=new THREE.Color();
function stageHaze(t,pulse){
 const swell=safe?.6:.12+.88*Math.pow(Math.max(0,Math.sin(t*.83+2.1*Math.sin(t*.29))),1.4);
 stageGlow+=((house||closing||!entered?0:Math.min(1,swell+flash*.5))-stageGlow)*.12;
 hazeTint.set(showColor).lerp(white,.35+.3*stageGlow);
 for(const {m,z,k} of hazeSheets){const near=clamp((cam.position.z-z-.6)/3.2,0,1);m.visible=stageGlow>.02&&near>0;m.material.opacity=k*near*(.25+.75*stageGlow)*(livePA?1:.8);m.material.color.copy(hazeTint)}
}
const white=new THREE.Color(0xffffff);
function crowdLight(t){
 pools.length=0;if(house||closing)return;const slow=safe?.15:5.4;
 for(const st of spots)pools.push(Math.sin(t*.36*slow+st.i*.91)*8.8,6+Math.cos(t*.24*slow+st.i)*6)
}
function lumAt(p,pulse){
 if(house||closing)return 1;if(p.z>9.6)return .5;
 let wash=clamp(1-(p.z+9.6)/6.5,0,1),pool=0;wash*=wash;
 for(let k=0;k<pools.length;k+=2){const dx=p.x-pools[k],dz=p.z-pools[k+1];pool+=Math.exp(-(dx*dx+dz*dz)/1.9)}
 pool=Math.min(1,pool);return Math.min(1.3,(.035+wash*(.2+.95*stageGlow+.25*pulse)+pool*pool*.95)*strobeDim+flash*.55)
}
function fillFloor(t){
 let stickCount=0;nearN=0;farVisible.length=0;const cs=Math.cos(yaw),sn=Math.sin(yaw);crowdLight(t);
 const beat=safe?.25:Math.max(.13,.45*Math.pow(Math.abs(Math.cos(beatTime*Math.PI)),6));
 for(let i=0;i<attendance;i++){
 let p=allGuests[i],dx=p.x-cam.position.x,dz=p.z-cam.position.z,d2=dx*dx+dz*dz;
 if(d2<1.12&&cam.position.y<2.7)continue;
 const lum=p.lum=lumAt(p,beat);
 if(p.whistle)whistleCue(p,t,dx,dz,d2);
 let dep=-(sn*dx+cs*dz);if(dep< -1.4||Math.abs(dx*cs-dz*sn)>Math.max(0,dep)*cam.aspect*.83+4.7)continue;
 if(d2<(p.whistle?p.lift>0?110:30:5.7)&&nearN<nearLimit){people[nearN++]=p;continue}
 let ph=(p.z>9?t*.53:beatTime*Math.PI)+p.phase,arm=Math.sin(ph*.5)*.17,up=!closing&&(p.style===0||p.style===1);
 p.bob=Math.abs(Math.sin(ph))*(.028+energy*.065)*p.amp;p.sway=Math.sin(ph*.47)*.055;p.arm=arm;
 if(software){if(cam.position.x<12&&cam.position.z<16.2&&!(cam.position.x< -8.45&&cam.position.z< -12))farVisible.push(p);continue}
 let scale=p.scale,idx=farVisible.length;farVisible.push(p);
 function put(k,x,y,z,w,h,d,tilt,color){const m=distant[k];workObj.position.set(p.x+x*scale,y*scale,p.z+z*scale);workObj.rotation.set(0,0,tilt);workObj.scale.set(w*scale,h*scale,d*scale);workObj.updateMatrix();m.setMatrixAt(idx,workObj.matrix);col.set(color).multiplyScalar(lum);m.setColorAt(idx,col)}
 let a=p.sway,b=p.bob,bw=p.bw||1,bd=p.bd||1,top=p.top,bareT=top==='bare'||top==='bra'||top==='crop',bareA=bareT||top==='singlet',hsT=p.hairStyle;
 put(0,a,1.105+b,0,bw,1,.67*bd,-a,bareT?p.skin:p.shirt);put(1,a,1.57+b,0,.127,.166,.13,0,p.skin);
 if(hsT==='shaved')put(2,a,1.652+b,.02,.128,.1,.128,0,p.skin);else put(2,a,1.646+b+(hsT==='spiky'?.02:0),.025,.135,hsT==='spiky'?.14:.116,.134,0,p.hair);
 if(top==='crop'||top==='bra')put(9,a,(top==='bra'?1.3:1.27)+b,0,.47*bw,top==='bra'?.15:.27,.34*bd,-a,p.shirt);
 else if(p.print)put(9,a,(p.print==='band'?1.25:1.24)+b,p.print==='back'?.15*bd:-.15*bd,(p.print==='band'?.42:p.print==='split'?.12:.2)*bw,p.print==='band'?.07:p.print==='split'?.4:.17,.04,-a,p.printColor);
 else put(9,0,-9,0,0,0,0,0,0);
 if(p.cap&&p.capColor!==undefined){put(10,a,1.69+b,.005,.139,.075,.142,0,p.capColor);put(11,a,1.675+b,p.capBack?.17:-.17,.15,.016,.13,0,p.capColor)}
 else if(p.beanie!==undefined){put(10,a,1.68+b,.01,.141,.105,.142,0,p.beanie);put(11,0,-9,0,0,0,0,0,0)}
 else{put(10,0,-9,0,0,0,0,0,0);if(hsT==='long'||hsT==='pony'||hsT==='bob')put(11,a,(hsT==='bob'?1.56:1.5)+b,hsT==='pony'?.15:.105,hsT==='pony'?.06:.22,hsT==='bob'?.16:.27,.07,0,p.hair);else put(11,0,-9,0,0,0,0,0,0)}
 for(let e=0;e<2;e++)put(12+e,a+(e?.05:-.05),1.592+b,-.116,p.shades?.075:.036,p.shades?.036:.02,.03,0,p.shades?0x08080a:0x2a1c18);
 put(14,a,1.512+b,-.113,.055,.012,.03,0,p.lip||0x6e3a33);
 for(let j=0;j<2;j++){let side=j?1:-1,u=(up&&(p.style===0||j))||(!closing&&p.glow&&j),r=u?.31+arm*.62: -.26+arm*.33;
 let lw=p.baggy?.125:p.fem?.086:.099;put(3+j,side*.125,.416+b*.5,0,lw,.83+b,lw*1.04,side*.083,p.pants);
 put(5+j,a+side*.26*bw,1.335+b+r*.45,0,.064,.36,.061,-side*(u?.45:-.29),bareA?p.skin:p.shirt);
 put(7+j,a+side*(u?.344:.32)*bw,1.335+b+r*1.32,-.084,.05,.343,.052,side*arm*2,top==='long'?p.shirt:p.skin);
 if(p.glow&&j&&!closing){
  const tilt=p.arm*3.75,x=a+.344-Math.sin(arm*2)*.1715,y=1.335+b+r*1.32+Math.cos(arm*2)*.1715;
  workObj.position.set(p.x+(x-.157*Math.sin(tilt))*scale,(y+.157*Math.cos(tilt))*scale,p.z-.084*scale);
  workObj.rotation.set(0,0,tilt);
  for(let k=0;k<2;k++){
   let radius=(k?.049:.017)*scale;
   workObj.scale.set(radius,.316*scale,radius);workObj.updateMatrix();
   sticks[k].setMatrixAt(stickCount,workObj.matrix);sticks[k].setColorAt(stickCount,col.set(p.glowColor))
  }
  stickCount++;
 }
 }
 }
 for(let m of sticks){m.count=stickCount;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 for(let m of distant){m.count=farVisible.length;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
}
function floorCanvas(queue,view,project,g,F,shade,w,h){
 for(let p of farVisible){
 let pos=view(p.x+p.sway,(1.57+p.bob)*p.scale,p.z);if(pos[2]<.18)continue;let [x,y,d]=project(pos),s=F/d*p.scale;if(x<-s||x>w+s||y>h+s||y<-2*s)continue;
 queue.push({z:d,draw:()=>{
 g.save();g.translate(x,y);g.scale(s,s);g.lineCap='round';let lit=house?1:.64;
 function line(x1,y1,x2,y2,width,color){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()}
 const skin=shade(p.skin,d,lit),shirt=shade(p.shirt,d,lit),pants=shade(p.pants,d,lit);
 for(let s of [-1,1]){let u=!closing&&(p.style===0||((p.style===1||p.glow)&&s===1)),y=u?-.05-p.arm:.43+p.arm*.5;
 line(s*.103,.79,s*.146-p.sway,1.49+p.bob,.193,pants);line(s*.19,.242,s*.309,y,.139,shirt);line(s*.309,y,s*.357+p.sway,u?y-.277:y+.23,.097,skin);
 if(!closing&&p.glow&&s===1){
  let color='#'+p.glowColor.toString(16).padStart(6,'0'),ax=.357+p.sway,ay=y-.277,tilt=p.arm*3.75;
  for(let [a,r] of [[.12,.112],[.26,.067],[1,.031]]){
   g.globalAlpha=a;line(ax,ay,ax-.316*Math.sin(tilt),ay-.316*Math.cos(tilt),r,color)
  }
 }}
 line(0,.329,-p.sway,.719,.413,shirt);line(0,.062,0,.17,.132,skin);
 g.fillStyle=skin;g.beginPath();g.ellipse(0,0,.123,.163,0,0,TAU);g.fill();g.fillStyle=shade(p.hair,d,lit);g.beginPath();let toward=cam.position.z<p.z&&p.z<9;
 g.ellipse(0,toward?-.099:-.046,.134,toward?.092:.135,0,0,TAU);g.fill();
 if(toward&&d<11){g.fillStyle='#292032';for(let side of [-1,1]){g.beginPath();g.ellipse(.048*side,.003,.014,.011,0,0,TAU);g.fill()}}
 g.restore()
 }})
 }
}
// Joint positions drive both the solid stage meshes and the compatibility renderer.
// Ultra-Sonic from 47:50 to 52:00 and from 54:29 to 55:52 on the night's timeline (tape 2, 1192 to 1443 s and 1591 to 1675 s), logged from the footage one
// frame a second. The camera is on the stage and cuts between Mallorca Lee and the dancers, so each is only seen part
// of the time: unseen stretches hold the last seen place, and positions across the stage are estimates.
// Dancer cues: [start second, move, distance from centre, bend]. Moves: 0 running step, 1 arms overhead,
// 2 one arm straight out, 3 low crouch, 4 hands on hips.
const usDance=[[1192,1,1.9,0],[1203,4,2.2,0],[1262,1,3.3,0],[1305,1,1.9,0],[1314,0,1.7,0],[1332,1,1.0,0],[1346,1,1.0,1],[1354,0,1.6,0],[1377,1,1.6,0],[1383,2,1.7,0],[1394,4,2.2,0],[1406,1,1.5,0],[1413,3,1.3,1],[1424,3,1.5,.4],[1432,0,1.6,0],[1438,2,1.8,0],[1443,-1,1.9,0],
 // 54:29 to 55:52 (tape 2, 1591 to 1675 s): arm out at the crowd, running step, bend at about 54:53, arms overhead at 55:06, high knees, arm out at about 55:42.
 [1591,2,1.8,0],[1594,0,1.7,0],[1615,3,1.6,1],[1620,0,1.7,0],[1627,1,1.5,0],[1631,3,1.5,.5],[1634,0,1.7,0],[1645,1,1.7,0],[1647,0,1.7,0],[1664,2,1.7,0],[1669,4,1.8,0],[1675,-1,1.9,0]];
// Mallorca Lee cues: [second, x, z, facing, crouch]. He works between the keyboard rack by the banner and the stage front.
const usMC=[[1192,.5,-13.2,2.3,0],[1236,.5,-13.2,2.3,0],[1241,.3,-10.9,3.14,0],[1243,.3,-10.9,3.14,0],[1247,.5,-13.2,2.3,0],[1256,.5,-13.2,2.3,0],[1259,0,-10.5,3.14,0],[1291,0,-10.5,3.14,0],[1294,1.7,-10.35,3.0,0],[1300,1.7,-10.35,3.0,0],[1301.5,1.7,-10.3,3.0,1],[1303,1.7,-10.35,3.0,0],[1306,-.2,-11.6,3.14,0],[1393,-.2,-11.6,3.14,0],[1397,.5,-13.2,2.3,0],[1405,.5,-13.2,2.3,.5],[1409,0,-11.73,3.14,0],[1443,0,-11.73,3.14,-1],
 // 54:29 to 55:52: seen once, at the stage front with the mic up at about 55:10.
 [1620,0,-11.73,3.14,0],[1626,-.8,-10.5,3.14,0],[1640,-.8,-10.5,3.14,0],[1646,0,-11.73,3.14,0],[1675,0,-11.73,3.14,-1]];
const usCue=(list,t)=>{let k=list.findLastIndex(c=>t>=c[0]);return k<0||k>=list.length-1||list[k][1]<0&&list[k].length===4||list[k][4]<0?null:[list[k],list[k+1],(t-list[k][0])/(list[k+1][0]-list[k][0])]};
let usSpread=1.9;const dancers=[],unitY=new THREE.Vector3(0,1,0),ballGeo=new THREE.SphereGeometry(1,14,10),linkGeo=new THREE.CylinderGeometry(.83,1,1,12);
// UltraSonic's two dancers in white, mapped from tape 2 at about 22:00 to 26:40. The tape is
// 256 by 192 and the shots are short, so this follows the moves that can be made out, in
// eight-beat phrases: a high-knee running step with pumping arms, both arms overhead, one arm
// held straight out at the crowd with the other hand on the hip, a low wide crouch with the
// arms out, a hip sway with both hands on the hips, and a turn. The order is an estimate.
// Outfits from the same shots: white long-sleeved crop tops, white shorts, white boots.
for(let i=0;i<2;i++){
 const root=new THREE.Group();scene.add(root);let pieces=[],mats=new Map(),index=0,mirror=i?1:-1;
 const skin=i?0xcb8964:0xe5ad87,hair=i?0x37202b:0x946039,kit=i?0xe5ebff:0xf7f2dc,trim=i?0x6733d8:0x2a344b;
 function piece(type,color){
 let obj=pieces[index++];if(obj)return obj;
 if(!mats.has(color))mats.set(color,mat(color,.54,.03,{emissive:color===kit?0x25213b:0x000000}));
 obj=new THREE.Mesh(type==='blob'?ballGeo:linkGeo,mats.get(color));root.add(obj);pieces.push(obj);return obj}
 function blob(p,w,h,d,color){let obj=piece('blob',color);obj.position.copy(p);obj.scale.set(w,h,d)}
 function bar(a,b,w,d,color){let obj=piece('bar',color),diff=b.clone().sub(a);obj.position.copy(a).lerp(b,.5);obj.scale.set(w,diff.length(),d);obj.quaternion.setFromUnitVectors(unitY,diff.normalize())}
 function update(b,t){
 root.visible=livePA&&!closing&&paT>=paEnter;if(!root.visible)return;
 const V=(x,y,z)=>new THREE.Vector3(x,y,z),sin=Math.sin,cos=Math.cos,ph=Math.PI*b+mirror*.11,step=sin(ph*.5),wave=sin(ph*.25),bounce=.032*cos(2*ph),cue=usCue(usDance,t),section=cue?cue[0][1]:(Math.floor(b/8)%6+6)%6;
 let dip=section===3?.55+.45*Math.pow((1-cos(ph*.5))*.5,1.7):0;
 if(cue&&cue[0][3])dip=cue[0][3]*Math.sin(Math.min(1,cue[2]*1.2)*Math.PI)**(section===3?.35:2);
 index=0;if(cue){usSpread+=(cue[0][2]-usSpread)*.04;root.position.set(mirror*(usSpread+.2*wave)+(t>=1203&&t<1208&&mirror>0?.8:0),.902,-10.66-.12*step-(t>=1203&&t<1208&&mirror>0?2.4*Math.sin((t-1203)/5*Math.PI):0))}else root.position.set(mirror*(1.92+.33*wave),.902,-10.66-.12*step);if(paT<paEnter+11){const w=paWalk(3.1+(mirror>0?0:.9));root.position.x=paDoor[0]+(root.position.x-paDoor[0])*w;root.position.z=paDoor[1]+(root.position.z-paDoor[1])*w}root.rotation.y=mirror*(.32*wave-.14)+(section===5?Math.PI*(1-cos(ph*.25)):0);
 const hip=V(step*.096,.893+bounce-.197*dip,.02-.12*dip),chest=hip.clone().add(V(-step*.12,.406-.14*dip,.043+.306*dip)),neck=chest.clone().add(V(-.017*step,.119-.053*dip,.062*dip)),head=neck.clone().add(V(.012*wave,.145-.045*dip,.026+.051*dip));
 const waist=hip.clone().lerp(chest,.34),rib=hip.clone().lerp(chest,.62);
 bar(hip,waist,.142,.118,skin);bar(rib,waist,.16,.122,skin);bar(chest,rib,.183,.13,kit);blob(chest,.192,.093,.119,kit);blob(hip,.177,.124,.134,kit);bar(waist,waist.clone().add(V(0,.034,0)),.144,.12,trim);
 bar(chest,neck,.069,.07,skin);blob(head,.112,.143,.113,skin);
 blob(head.clone().add(V(0,.064,-.03)),.125,.113,.117,hair);
 for(let side of [-1,1]){
 let temple=head.clone().add(V(side*.1,.027,-.029)),curl=temple.clone().add(V(.043*wave+side*.022,-.184,-.094)),end=curl.clone().add(V(.051*step,-.182,.051*sin(ph*.45)));
 bar(temple,curl,.059,.081,hair);bar(curl,end,.055,.065,hair);blob(end,.046,.061,.052,hair);
 blob(head.clone().add(V(side*.041,.008,.106)),.014,.009,.007,0x2a1924);
 let lift=Math.max(0,side*step)*(section===0?2.3:section===4?.25:1),foot=V(side*(.188+(section===3?.14:0)+.107*Math.min(lift,1)),.065+.108*lift,side*.064*wave+.084*lift),joint=hip.clone().add(V(side*.099,0,0));
 let knee=joint.clone().lerp(foot,.53);knee.z+=Math.sqrt(Math.max(.002,.43**2-joint.distanceToSquared(foot)*.25));knee.x+=side*.035;
 let cuff=joint.clone().lerp(knee,.38);bar(joint,cuff,.099,.106,kit);bar(cuff,knee,.085,.087,skin);blob(knee,.069,.071,.069,skin);
 let boot=knee.clone().lerp(foot,.24);bar(knee,boot,.069,.068,skin);bar(boot,foot,.078,.082,0xf2f0ea);bar(boot,boot.clone().lerp(foot,.12),.081,.088,kit);blob(foot.clone().add(V(0,0,.045)),.077,.068,.137,0xe6e4de);
 let shoulder=chest.clone().add(V(side*.165,.01,0)),angle=section===0?.93+.82*sin(ph+side*1.5):section===1||section===5?2.37+.43*cos(ph):section===3?1.5+.12*sin(ph):1.0;
 angle*=1-dip*.2;let elbow=shoulder.clone().add(V(side*.274*sin(angle),-.274*cos(angle),.068)),reach=angle+(1.05+.4*step)*(1-dip);
 let hand=elbow.clone().add(V(side*.221*sin(reach),-.221*cos(reach),.114+.04*sin(ph+side)));
 if(section===3)hand=elbow.clone().add(V(side*.21,.03+.03*sin(ph),.06));
 if(section===4||section===2&&side!==mirror){elbow=shoulder.clone().add(V(side*.21,-.19,-.1));hand=hip.clone().add(V(side*.165,.05,.0))}
 if(section===2&&side===mirror){let jab=.5+.5*sin(ph);elbow=shoulder.clone().add(V(side*.06,-.03-.05*(1-jab),.2+.07*jab));hand=elbow.clone().add(V(side*.02,.03,.16+.06*jab))}
 blob(shoulder,.065,.073,.068,kit);bar(shoulder,elbow,.058,.056,kit);blob(elbow,.046,.046,.046,kit);bar(elbow,hand,.048,.047,kit);bar(hand.clone().lerp(elbow,.2),hand,.043,.043,trim);blob(hand,.041,.061,.041,skin);
 }
 blob(head.clone().add(V(0,-.047,.107)),.026,.007,.005,0x95354a)
 }
 dancers.push({root,pieces,update})
}
function stageCanvas(queue,view,project,g,F,shade,poly){
 let vec=new THREE.Vector3();
 function at(o,x,y,z){vec.set(x,y,z).applyMatrix4(o.matrixWorld);return view(vec.x,vec.y,vec.z)}
 function surface(o,discOnly){
 let center=at(o,0,0,0);if(center[2]<.13)return;let color=o.material.color.getHex(),d=center[2],pr=project(center),mult=house?1:1.36;
 if(o.geometry===ballGeo){let rx=F*o.scale.x/d,ry=F*o.scale.y/d;queue.push({z:d,draw:()=>{let grad=g.createRadialGradient(pr[0]-rx*.37,pr[1]-ry*.42,0,pr[0],pr[1],Math.max(rx,ry)*1.2);grad.addColorStop(0,shade(color,d,mult*1.08));grad.addColorStop(1,shade(color,d,mult*.61));g.fillStyle=grad;g.beginPath();g.ellipse(pr[0],pr[1],rx,ry,0,0,TAU);g.fill()}});return}
 let nr=discOnly?20:9,top=[],base=[];
 for(let j=0;j<nr;j++){let a=j*TAU/nr,x=Math.cos(a),z=Math.sin(a),r=discOnly?1:.83;top.push(at(o,x*r,.5,z*r));base.push(at(o,x,-.5,z))}
 let fs=[];for(let j=0;j<nr;j++){let k=(j+1)%nr,f=[top[j],top[k],base[k],base[j]];fs.push({f,d:(top[j][2]+base[k][2])*.5,m:.82+.17*Math.cos(j*TAU/nr+.7)})}
 fs.push({f:top,d:at(o,0,.5,0)[2],m:1.07},{f:base,d:at(o,0,-.5,0)[2],m:.78});fs.sort((a,b)=>b.d-a.d);queue.push({z:d,draw:()=>{for(let f of fs)poly(f.f,shade(color,d,f.m*mult))}})
 }
 if(cam.position.x>12||cam.position.z>16.2||cam.position.z< -12&&cam.position.x< -8.45)return;for(let dancer of dancers)if(dancer.root.visible)for(let o of dancer.pieces)surface(o,false);
 for(let o of boothDiscs)surface(o,true)
}
// Guests on the riser, audience right is positive x.
let kevPlaying=false,soundTest=false,boxGuests=false,dressing=false,malOn=false,malFigure=null,afterPA=false,crewCount=0,host=-1,prior=-1,change=1,waiting=0,prep=false;
const add=(x,z,role,opts)=>people.push(makePerson(x,z,role,opts));
for(let [i,x] of [-4.25,-2.64,-1.04,1.03,2.48,4.21,-3.3,-1.82,.35,1.83,3.59].entries()){
 // Mal, who filmed the tapes: dancing at either side of the stage for most of the night (which
 // side at which time is not recorded, so the figure changes sides every few minutes), grey shirt over a
 // white T-shirt, baggy denim jeans, blue skate shoes and a silver chain.
 let mal=i===5;
 add(mal?5.5:x,i<6?-10.63:-11.96,'guestStage',{shirt:[0x221833,0xf5efe2,0x4b576c,0x17182a,0x303644,0xa9abae,0xd5d2c9,0xfcbe3f,0xeeeeef,0x583438,0x292433][i],pants:mal?0x42689f:pick(trousers),skin:mal?0xe7ba97:pick(skins),ang:Math.PI+range(-.48,.48),style:mal?1:i%5,scale:mal?1:.89+rand()*.15,hair:mal?0x56382a:pick(hairColors),number:i,mal})
}
// Skin tones: DJ Kev, Mr.T, Paul Holden, Greg Packer, MC Preecha and the Ultra-Sonic keyboard player are white (Mal). Kev and Daz Willott at 05:49, DJ Hutcho at 06:01 and Rob Fender at 27:22 are light skinned on tape.
// 0 MC Preecha: red shirt, jeans. 1 DJ Kev: white shirt, black jeans. 4 Rob Fender: look unknown.
for(let [k,[x,z]] of danceBoxes.entries())for(let j=0;j<2;j++)add(x+(j?.3:-.3),z+(j?.18:-.18),'podium',{y:1.23,shirt:[0xf3f1ea,0xd85a9a,0x39a7e0,0x15161b,0xe9c02a,0x8fd32a][k*2+j],pants:pick(trousers),ang:range(-.7,.7),style:j,scale:.93+j*.06,number:k*2+j});
for(let [number,shirt] of [0xf12c26,0xf6f3e8,0x1c2133,0xa6a6b3,0x3b3f4c].entries())add(0,-10.45,'host',{number,shirt,...(number===0||number===1||number===4?{skin:0xe7ba97}:{}),pants:[0x91b7db,0x141418][number]??0x344052,hair:0x211d1e,scale:.995+number*.016});
// Tape 1 22:28 to 23:02 (Mal): a long line waits out the front, two bouncers at its head by the double doors. It
// runs out from the doors and back along the frontage past the white lattice of the chillout area. Its exact
// length and path are estimates.
for(let j=0;j<70;j++){const k=j-12;j<12?add(-19.9-j*.55,1.23+(j%2)*.84+Math.sin(j*4)*.09,'line',{number:j,y:0,scale:range(.88,1.02),ang:(j%2?.47:-.38)-Math.PI/2}):add(-26.25-(k%2)*.62+Math.sin(k*3)*.08,2.7+Math.floor(k/2)*.6,'line',{number:j,y:0,scale:range(.88,1.02),ang:(k%2?.4:-.35)})}
// Bar service all night: each bartender serves the customer opposite on a nine second loop.
// By position they hand over bottled water, pour and serve a beer, or hand over a bottled drink.
for(let [n,x] of [-1.3,.6,2.5,4.4,6.3].entries()){
 add(x,14.26,'staff',{ang:0,shirt:0xf8ebdf,y:0,scale:.97,bar:true,number:n});
 add(x+.02,12.74,'patron',{ang:Math.PI,y:0,bar:true,number:n,scale:.92+.03*(n%4),style:4});
 if(n%3===1){box(brass,x+.2,1.37,13.72,.05,.36,.05);box(brass,x+.2,1.54,13.68,.05,.04,.15);box(black,x+.2,1.62,13.63,.035,.13,.035)}
}
add(-1.55,22.2,'staff',{ang:Math.PI/2,shirt:0xe8e2d4,pants:0x2a2a30,hair:0x1c1614,fem:true,y:0,scale:.95});
for(const [n,z] of [15.6,17.5,19.4,20.9].entries()){add(-2.75,z,'staff',{ang:Math.PI/2,shirt:0xf8ebdf,y:0,scale:.97,bar:n<3,number:n+6});if(n<3)add(-4.3,z,'patron',{ang:-Math.PI/2,y:0,bar:true,number:n+6,scale:.94,style:4})}
for(let [n,x] of [-.4,1.6,3.6,5.6].entries())add(x,12.55+.1*(n%2),'patron',{ang:Math.PI+(n%2?.5:-.4),y:0,number:n,scale:.9+.03*n,style:4});
add(-16.9,-3.05,'staff',{shirt:0xf4f2ee,hair:0xd9c07a,fem:true,scale:.92,y:0,ang:-Math.PI});add(-16.6,1.9,'staff',{shirt:0x17120f,pants:0x1c1c22,top:'long',scale:1.05,y:0,ang:Math.PI/2});// Security at the doors in a leather jacket (Mal, tape 1 02:35).
add(-19.3,2.75,'staff',{shirt:0x17120f,pants:0x1c1c22,top:'long',scale:1.04,y:0,ang:Math.PI/2+.3});add(-19.3,.55,'staff',{shirt:0x1b1b20,pants:0x1c1c22,scale:1.03,y:0,ang:Math.PI/2-.3});// A second bouncer in a leather jacket outside the entrance (Mal, tape 1 02:57).
add(14.68+RM[0],10.066+RM[1],'therapist',{ang:Math.PI,skin:0xe7ba96,scale:.976,shirt:0x7f8468,hair:0xc9a970,pants:0x37373b,y:0});
add(15.9+RM[0],10.74+RM[1],'client',{ang:0,scale:.93,shirt:0xc4cbdc,pants:0x23232b,skin:0xe2b190,hair:0x2a1f1c,y:.961,fem:true,long:true});
add(-18.04,14.36,'seated',{ang:Math.PI/4,shirt:0xe9ac86,pants:0x506890,y:0,sit:1,scale:1,skin:0xe9ac86,style:4});
add(-18.9,13.5,'seated',{ang:-3*Math.PI/4,shirt:0x141419,pants:0x292733,y:0,sit:1,artist:true,skin:0xe2ac87,hair:0xe2ac87,scale:1,style:4});
for(const [k,x] of [-11.9,-11.0,-10.1].entries())add(x,17.1+.2*(k%2),'patron',{ang:-Math.PI/2+(k-1)*.3,y:0,number:k+7,scale:.93+.03*k,style:4});
// Tape 1 02:11: Daz Willott, the promoter, at the end of the dance floor by the bar with a drink, in a dark
// football shirt with a pale chest band (Mal).
add(-3.2,11.7,'patron',{ang:.25,y:0,number:3,scale:1,style:4,drink:true,shirt:0x1b2140,pants:0x23252e,top:'long',print:'band',printColor:0xf1eee6,hair:0x2a211c});
add(10.58,-7.9,'staff',{ang:Math.PI/2,shirt:0x1f6f6a,pants:0x242430,y:0,scale:1,engineer:true,sit:1});
// Tape 1 05:41 to 05:51 (Mal: DJ Kev and Daz Willott in the DJ box). Kev in a white T-shirt, Daz in the navy
// football shirt, both with lanyards; they stand behind the decks for those seconds only.
// Dressing room, 23:24 to 23:38 (Mal): Ultra-Sonic, the dancers, Hutcho and others. Looks are read from the tape.
add(-10.6,-15.42,'seated',{dress:true,ang:Math.PI,sit:1,y:0,shirt:0x1f4a34,pants:0x23252e,hair:0x3a2a20,top:'long',scale:1,style:4});
add(-9.8,-15.42,'seated',{dress:true,ang:Math.PI-.3,sit:1,y:0,shirt:0x17171c,pants:0x17171c,hair:0x2a1f1c,fem:true,long:true,scale:.94,style:4});
add(-8.9,-15.42,'seated',{dress:true,ang:Math.PI+.3,sit:1,y:0,shirt:0x17171c,pants:0x23252e,hair:0x2a1f1c,fem:true,long:true,scale:.94,style:4});
add(-7.36,-14.3,'seated',{dress:true,ang:Math.PI/2,sit:1,y:0,shirt:0x1b2140,pants:0x23252e,cap:true,top:'long',scale:1,style:4});
add(-9.9,-14.2,'staff',{dress:true,ang:.4,y:0,shirt:0x15151a,pants:0x23252e,cap:true,top:'long',print:'band',printColor:0xcfcfd6,scale:1.02,style:4,drink:true});
add(-9.1,-14.0,'staff',{dress:true,ang:-.5,y:0,shirt:0x15151a,pants:0x23252e,hair:0xe2ac87,scale:1,style:4});
add(-8.3,-14.4,'staff',{dress:true,ang:.9,y:0,shirt:0xf1eee6,pants:0x2a3550,cap:true,scale:.98,style:4});
add(-10.8,-14.3,'staff',{dress:true,skin:0xe7ba97,ang:-.9,y:0,shirt:0x15151a,pants:0x1c1c22,cap:true,beard:true,glasses:true,top:'long',print:'band',printColor:0xf1eee6,scale:1,style:4});
add(boothX+1.05,boxZ-1.0,'staff',{boxGuest:true,skin:0xe7ba97,ang:Math.PI-.3,shirt:0xf2efe8,pants:0x141418,hair:0x2a211c,scale:1.02,style:4});
add(boothX+.25,boxZ-1.25,'staff',{boxGuest:true,skin:0xe4b38f,ang:Math.PI+.2,shirt:0x1b2140,pants:0x23252e,top:'long',print:'band',printColor:0xf1eee6,hair:0x2a211c,scale:1,style:4,drink:true});
// The outdoor chillout area (tape 1 05:33): a few people sitting out.
for(const [k,[x,z,a]] of [[-22.8,16.05,1.2],[-23.9,17.05,2.6],[-23.1,20.65,-1.4],[-24.2,19.85,3.3]].entries())add(x,z,k%2?'patron':'seated',k%2?{ang:a,y:0,number:k+11,scale:.95,style:4,drink:true}:{ang:a,y:0,sit:1,scale:1,style:4});
add(9.82,-13.37,'staff',{ang:Math.PI,shirt:0x16171d,pants:0x242430,y:0,scale:1,engineer:true});
function cast(tape,sec,t){
 afterPA=!closing&&(vimeo?t>=packerIn:tape===2&&sec>=sets[9].sec||tape>2);
 crewCount=afterPA?clamp(5+Math.floor((vimeo?t-packerIn:tape===2?sec-sets[9].sec:600)/32),5,tape>=5?7:11):0;
 prep=!livePA&&!closing&&(tape<2||tape===2&&sec<780);
 // Mal: tape 1 01:00 to 01:20 is UltraSonic's sound test before doors, Mallorca Lee testing the microphone.
 soundTest=!vimeo&&tape===0&&sec>=60&&sec<80;boxGuests=!vimeo&&tape===0&&sec>=338&&sec<353;dressing=!vimeo&&tape===0&&sec>=1398&&sec<1420;
 malOn=!closing&&!livePA&&tape>=1;malFigure??=people.find(p=>p.mal);if(malFigure)malFigure.x=Math.floor(t/300)%2?-5.5:5.5;
 waiting=tape===0?Math.round(sec<150?17:sec<1400?17+53*clamp((sec-150)/300,0,1):70*clamp(1-(sec-1400)/300,0,1)):0;
 // Clothing and positions follow the tape cuts. The intervening changes are estimated.
 let slots=[[[690,2],[1020,1],[1450,0],[1642,4]],[[0,2],[380,1],[706,0]],[[356,0],[696,3],[812,2],[931,0],[1221,1],[1530,2]],[[0,2],[169,3],[355,1],[596,2],[943,1],[1370,2]],[[0,2],[169,3],[237,1],[330,2],[477,1]],[[0,1],[132,2],[505,0],[889,2],[1122,3],[1465,0]],[[0,2]]][tape]||[];
 let k=slots.findLastIndex(a=>sec>=a[0]);host=closing||livePA||k<0||vimeo&&t>=paOut&&t<packerIn?-1:slots[k][1];
 prior=host<0||k<=0?-1:slots[k-1][1];change=prior<0?1:clamp((sec-slots[k][0])/4,0,1);
 if(livePA&&!closing&&paT<paIntroEnd+4){host=paT<paIntroEnd?1:-1;prior=paT<paIntroEnd?-1:1;change=paT<paIntroEnd?1:(paT-paIntroEnd)/4}
 // DJ Kev also MCed, but he cannot be on stage while he is playing: during his own set he is in
 // the DJ box, with the mic there, and the stage has no MC until someone else takes it (Mal).
 kevPlaying=currentSet(tape,sec,vimeo?t:null).name==='DJ Kev';
 if(kevPlaying){if(host===1){host=-1;prior=-1;change=1}else if(prior===1){prior=-1;change=1}}
}
// UltraSonic's entrance: nobody from the group is on stage for the first ten seconds, then Mallorca Lee, the other
// member and the two dancers file on from the rear of the stage beside the banner and walk to their places.
// The side they enter from is read from the footage (banner on the camera's left) and is an estimate.
const paEnter=9.5,paIntroEnd=27.5,paDoor=[7.7,-14.3];
function paWalk(delay){const w=clamp((paT-paEnter-delay)/6.5,0,1);return w*w*(3-2*w)}
function onStage(p){
 switch(p.role){
 case 'line':return p.number<waiting;
 case 'crew':return prep;
 case 'staff':if(p.boxGuest)return boxGuests;if(p.dress)return dressing;
 case 'client':case 'seated':case 'therapist':return p.dress?dressing:!closing;
 case 'patron':return !closing&&(p.bar||p.drink||attendance>200);
 case 'podium':return !closing&&attendance>120;
 case 'guestStage':return p.mal?malOn:p.number<crewCount;
 case 'host':return p.number===host||change<1&&p.number===prior;
 case 'dj':return !closing;
 case 'mc':case 'keys':return livePA&&paT>=paEnter||soundTest;
 default:return true;
 }
}

const n=people.length;
const partMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.83,metalness:0});
const parts={};function part(name,geo,qty=1,m=partMaterial){let ob=new THREE.InstancedMesh(geo,m,n*qty);ob.instanceMatrix.setUsage(THREE.DynamicDrawUsage);ob.frustumCulled=false;scene.add(ob);parts[name]={ob,qty};return ob}
part('santa',new THREE.ConeGeometry(1,1,10));part('trim',cylGeo);part('pom',sphereGeo);part('mask',sphereGeo);part('print',boxGeo,2);part('band',cylGeo);part('mouth',sphereGeo);part('brow',sphereGeo,2);part('pony',sphereGeo);part('cord',cylGeo,2);part('whistle',cylGeo);part('cup',cylGeo);part('brush',cylGeo);part('ink',cylGeo,3);part('torso',new THREE.CylinderGeometry(.29,.225,.64,12,2));part('pelvis',sphereGeo);part('head',sphereGeo);part('hair',sphereGeo);part('neck',cylGeo);part('shoulder',sphereGeo,2);part('upperArm',cylGeo,2);part('forearm',cylGeo,2);part('hand',sphereGeo,2);part('thigh',cylGeo,2);part('calf',cylGeo,2);part('shoe',sphereGeo,2);part('nose',sphereGeo);part('eyes',sphereGeo,2);part('glowstick',cylGeo,1,new THREE.MeshBasicMaterial({color:0xffffff}));part('mic',cylGeo,1);part('grille',sphereGeo);part('cap',sphereGeo);part('beard',sphereGeo);part('glasses',sphereGeo,2);part('peak',sphereGeo);
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),V=new THREE.Vector3(),S=new THREE.Vector3(),D=new THREE.Vector3(),col=new THREE.Color();
function place(name,i,x,y,z,sx,sy,sz,rot,color,sub=0){let {ob,qty}=parts[name];let idx=i*qty+sub;V.set(x,y,z);S.set(sx,sy,sz);M.compose(V,rot,S);ob.setMatrixAt(idx,M);if(color!==undefined){col.set(color);if(lumNow!==1&&!bright.has(name))col.multiplyScalar(lumNow);ob.setColorAt(idx,col)}}
const bright=new Set(['glowstick','whistle','mic','grille']);
const hiddenQ=new THREE.Quaternion();function hide(name,i,sub=0){place(name,i,0,-100,0,0,0,0,hiddenQ,undefined,sub)}
const labels=performerLabels($('venue'),cam);
$('labelToggle').onclick=()=>{
 const on=labels.toggle();
 $('labelToggle').setAttribute('aria-pressed',String(on));
 $('labelToggle').textContent=on?'Name labels on':'Name labels off';
};
function animatePeople(t,energy){
 labels.begin();
 const act=entered?currentSet(tapeNow,localSec,vimeo?t:null):null;
 for(let i=0;i<n;i++){if(i>=nearN&&i<nearLimit){for(let [key,part] of Object.entries(parts))for(let j=0;j<part.qty;j++)hide(key,i,j);continue}let p=people[i];lumNow=p.role==='crowd'?p.lum??1:p.role==='podium'?lumAt(p,.3):1;if(p.role==='dj'){djBase??={cap:p.cap,shirt:p.shirt,pants:p.pants,top:p.top,beard:false,glasses:false};Object.assign(p,djBase,act&&!(act.name==='DJ Kev'&&host===1)?djLooks[act.name]:null)}let st=p.role!=='crowd',dance=p.role==='guestStage'||p.role==='podium',talk=p.role==='host',quiet=p.z>9||['staff','crew','line'].includes(p.role),mic=p.role==='mc'||talk&&p.number===(change<.5?prior:host),dj=p.role==='dj'||p.role==='keys';
 if(!onStage(p)){for(let [key,part] of Object.entries(parts))for(let j=0;j<part.qty;j++)hide(key,i,j);continue}
 let ph=beatTime*Math.PI*(dj?.5:1)+p.phase,beat=Math.sin(ph),sway=Math.sin(ph*.5),bounce=Math.abs(beat)*(.05+.035*energy)*p.amp,scale=p.scale;
 if(quiet){ph=t*1.13+p.phase;beat=Math.sin(ph);bounce=.008*beat;sway=beat*.46}
 if(dance)bounce*=1.34;
 let px=p.x+(dance?sway*.175:st&&!dj&&!quiet?Math.sin(t*.68+p.phase)*.42:Math.sin(ph*.35)*.075),pz=p.z+(dance?.095*beat:st&&!dj&&!quiet?Math.sin(t*.36+p.phase)*.10:Math.cos(ph*.39)*.05);
 if(talk){const incoming=p.number===host;px=change<1?(incoming?1:-1)*(.37+4.1*Math.pow(incoming?Math.max(0,1-2*change):Math.max(0,2*change-1),2)):Math.sin(t*.49)*.32;pz=-10.41}
 let a=p.ang+(talk&&change<1?(p.number===host?-1:1)*1.24:Math.sin(ph*.23)*(dj?.075:quiet?.125:dance?.42:.25+.07*energy)),co=Math.cos(a),si=Math.sin(a),rootY=p.y, bob=bounce-(dj?.015:0);let bodyQ=new THREE.Quaternion().setFromAxisAngle(Y,a);
 let tooClose=(!free&&Math.hypot(px-cam.position.x,pz-cam.position.z)<.78);
 let prone=p.role==='client',press=p.role==='therapist',knead=.5+.5*Math.sin(t*3.32);
 const dip=p.artist?.5+.5*Math.cos(2.8*(t-316.75)):0;
 if(p.sit||p.engineer){px=p.x;pz=p.z;co=Math.cos(p.ang);si=Math.sin(p.ang);bodyQ.setFromAxisAngle(Y,p.ang);sway*=.23;bob*=.15}
 if((p.role==='mc'||p.role==='keys')&&paT<paEnter+10){const w=paWalk(p.role==='mc'?0:p.x>0?1.1:2.2);px=paDoor[0]+(px-paDoor[0])*w;pz=paDoor[1]+(pz-paDoor[1])*w;if(w<1)bob+=.03*Math.sin(t*9)}
 if(p.role==='mc'&&tapeNow===1){const c=usCue(usMC,localSec);if(c){const e=c[2]*c[2]*(3-2*c[2]),L=(k)=>c[0][k]+(c[1][k]-c[0][k])*e,moving=Math.hypot(c[1][1]-c[0][1],c[1][2]-c[0][2])>.5;px=L(1);pz=L(2);a=moving?Math.atan2(-(c[1][1]-c[0][1]),-(c[1][2]-c[0][2])):L(3);co=Math.cos(a);si=Math.sin(a);bodyQ.setFromAxisAngle(Y,a);bob-=.2*L(4);if(moving)bob+=.03*Math.sin(t*9)}}
 if(press){px=14.68+RM[0]+.07*Math.sin(t*1.65);pz=10.075+RM[1];bob=-.088-.051*knead;co=-1;si=0}
 if(prone){bob=.005*Math.sin(t*2);sway=0;bodyQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0)))}
 const pt=(x,y,z)=>prone?new THREE.Vector3(p.x-y*scale,p.y+z*scale,p.z+x*scale):new THREE.Vector3(px+(x*co+z*si)*scale,rootY+y*scale,pz+(-x*si+z*co)*scale+(press?.31*clamp((y-.76)/.75,0,1):0));
 function object(name,x,y,z,sx,sy,sz,c,sub=0){let o=pt(x,y,z);if(tooClose)hide(name,i,sub);else place(name,i,o.x,o.y,o.z,sx*scale,sy*scale,sz*scale,bodyQ,c,sub)}
 function segment(name,a,b,r,c,j=0,zfac=1){if(tooClose){hide(name,i,j);return}let u=pt(...a),v=pt(...b);D.subVectors(v,u);let l=D.length();Q.setFromUnitVectors(Y,D.normalize());place(name,i,(u.x+v.x)/2,(u.y+v.y)/2,(u.z+v.z)/2,r*scale,l,r*scale*zfac,Q,c,j)}
 if(p.sit)bob-=.37;let hip=.79+bob*.58,tor=1.14+bob,sh=1.39+bob,hd=1.64+bob;
 if(!tooClose&&act&&!act.break&&(dj||mic)){
  const head=pt(sway*.035,hd+(p.cap?.24:.21),-.012);
  if(p.role==='dj'&&!livePA)labels.add('dj',kevPlaying?'DJ BOX · MIC':'DJ BOX',act.name,head,0);
  if(p.role==='mc')labels.add('pa',soundTest?'SOUND TEST':'LIVE PA','UltraSonic · Mallorca Lee',head,0);
  if(p.role==='keys'){
   const keys=p.x<0;
   if(!soundTest)labels.add(keys?'keyboard':'console',keys?'KEYS':'DESK','UltraSonic',head,keys?1:2);
  }
 }
 if(p.beard)object('beard',sway*.035,hd-.088,-.07,.112,.075,.095,p.hair);else hide('beard',i);
 if(p.glasses)for(let j=0;j<2;j++)object('glasses',sway*.035+(j?1:-1)*.05,hd+.02,-.128,.04,.03,.012,0x0b0b0e,j);else{hide('glasses',i,0);hide('glasses',i,1)}
 if(p.whistle){
  let u=p.lift,tip=[.035*sway,1.166+bob+.404*u,-.227-.021*u];
  segment('whistle',[tip[0],tip[1]-.092+.092*u,tip[2]+.024+.085*u],tip,.036,p.whistleColor??0xffd02a);
  for(let j=0;j<2;j++)segment('cord',[(j?1:-1)*.119,sh+.068,-.086],tip,.009,0xd96621,j)
 }else if(!p.mal){hide('whistle',i);hide('cord',i,0);hide('cord',i,1)}else hide('whistle',i);
 if(!p.artist){hide('brush',i);hide('cup',i)}
 for(let v=0;v<3;v++){
  if(p.sit&&!p.artist){
   // The design goes on the inner forearm, held out face up.
   let z=-.4-v*.035;
   segment('ink',[.168+v*.006,.992,z],[.182-v*.004,.994,z-.03],.012,0x23223c,v)
  }else hide('ink',i,v)
 }
 if(p.mal){
  object('trim',0,1.425+bob,-.03,.1,.03,.1,0xf6f5f0);object('pom',0,1.36+bob,-.165,.022,.022,.012,0xd9dde4);
  for(let j=0;j<2;j++)segment('cord',[(j?1:-1)*.085,1.44+bob,-.04],[0,1.365+bob,-.162],.007,0xcfd4dc,j);
 }
 if(p.santa&&!p.mal){
  // The tip flops to one side and the pom-pom lags the bounce.
  let lag=Math.sin(ph*1.02-.9)*.035,hx=sway*.035;
  object('trim',hx,hd+.085,-.012,.14,.05,.143,0xf4f1ea);
  segment('santa',[hx,hd+.1,-.012],[hx+.1+lag,hd+.33,.02],.128,0xc4161c);
  object('pom',hx+.16+lag*1.6,hd+.3-Math.abs(lag)*.8,.035,.045,.045,.045,0xfaf8f2);
 }else if(!p.mal){hide('santa',i);hide('trim',i);hide('pom',i)}else hide('santa',i);
 if(p.mask)object('mask',sway*.035,hd-.045,-.1,.078,.062,.06,0xf1f0ea);else hide('mask',i);
 if(p.cap){
 object('cap',sway*.035,hd+.108,-.014,.149,.105,.15,p.capColor??0x161824);
 object('peak',sway*.035,hd+.077,p.capBack?.15:-.17,.138,.018,.117,p.capColor??0x25283b);
 }else if(p.beanie){object('cap',sway*.035,hd+.095,-.005,.142,.125,.146,p.beanie);hide('peak',i)}
 else{hide('cap',i);hide('peak',i)}
 const bw=p.bw??1,bd=p.bd??1,bareArms=['singlet','crop','bra','bare'].includes(p.top),torsoSkin=p.top==='bare'||p.top==='bra'||p.top==='crop',fz=-(.19*bd+.006);
 // Face: mouth and brows on everyone close enough to read them.
 object('mouth',sway*.035,hd-.078,-.116,.034,.009,.014,p.lip??0x6e3a33);
 for(let j=0;j<2;j++)object('brow',sway*.035+(j?1:-1)*.049,hd+.046,-.117,.027,.007,.012,p.hairStyle==='shaved'?0x3a2a22:p.hair,j);
 if(p.goatee)object('beard',sway*.035,hd-.115,-.085,.06,.05,.055,p.hair);
 if(p.shades)for(let j=0;j<2;j++)object('glasses',sway*.035+(j?1:-1)*.05,hd+.02,-.128,.044,.03,.012,0x0b0b0e,j);
 if(p.hairStyle==='pony')object('pony',sway*.035,hd-.03,.17,.05,.13,.055,p.hair);else hide('pony',i);
 // Shirt designs and cut tops.
 if(torsoSkin&&p.top!=='bare')object('band',sway*.028,tor+(p.top==='bra'?.17:.12),0,.292*bw,p.top==='bra'?.2:.34,.2*bd,p.shirt);
 else if(p.print==='band'||p.print==='split')object('band',sway*.028,tor+(p.print==='split'?.16:.1),0,.288*bw,p.print==='split'?.3:.075,.197*bd,p.printColor);
 else hide('band',i);
 if(p.print==='logo'){object('print',.07*bw,tor+.15,fz,.085,.06,.012,p.printColor,0);hide('print',i,1)}
 else if(p.print==='number'){object('print',0,tor+.07,fz-.004,.13,.17,.012,p.printColor,0);object('print',0,tor+.08,-fz+.004,.16,.2,.012,p.printColor,1)}
 else if(p.print==='back'){object('print',0,tor+.11,fz,.2,.1,.012,p.printColor,0);object('print',0,tor+.09,-fz+.004,.22,.2,.012,p.printColor,1)}
 else{hide('print',i,0);hide('print',i,1)}
 object('pelvis',0,hip,0,p.fem?.235:.225*(.9+.1*bw),.19,.15*bd,p.pants);object('torso',sway*.028,tor,0,bw,1,.65*bd,torsoSkin?p.skin:p.shirt);object('neck',0,1.45+bob,0,.082,.14,.08,p.skin);object('head',sway*.035,hd,-.012,.125,.166,.128,p.skin);if(p.hairStyle&&!p.cap&&!p.beanie){const h=p.hairStyle,hx=sway*.035;
  if(h==='shaved')object('hair',hx,hd+.045,.012,.127,.118,.128,0x4a3830);
  else if(h==='crop')object('hair',hx,hd+.072,.02,.13,.105,.128,p.hair);
  else if(h==='short'||h==='pony')object('hair',hx,hd+.066,.024,.134,.125,.134,p.hair);
  else if(h==='spiky')object('hair',hx,hd+.1,.012,.122,.15,.124,p.hair);
  else if(h==='bob')object('hair',hx,hd+.01,.04,.143,.18,.138,p.hair);
  else object('hair',hx,hd-.063,.091,.134,.263,.126,p.hair)}
 else object('hair',sway*.035,hd+(p.long?-.063:.075),p.long?.091:.023,.13,p.long?.263:p.cap||p.beanie?.072:p.style===3?.15:.11,p.style===3?.135:.126,p.hair);object('nose',sway*.035,hd-.015,-.135,.036,.045,.041,p.skin);for(let j=0;j<2;j++)object('eyes',sway*.035+(j?1:-1)*.049,hd+.019,-.12,.018,.012,.012,0x342324,j);
 for(let j=0;j<2;j++){let side=j?1:-1;let k=[side*(.12+.07*(.5+.5*Math.sin(ph*.5+j*Math.PI))),.42+Math.max(0,Math.sin(ph+j*Math.PI))*.045,Math.sin(ph*.55+j*Math.PI)*.065];let ankle=[side*(.15+.055*Math.sin(ph*.52+j)),.09,Math.sin(ph*.55+j*Math.PI)*.15];if(prone){k=[side*.13,.44,0];ankle=[side*.14,.085,0]} if(p.sit){k=[side*.16,.53,-.42];ankle=[side*.16,.09,-.48]}
 if(dance){let step=Math.max(0,Math.sin(ph*.5+j*Math.PI));ankle[0]+=step*side*.11;ankle[1]+=.135*step;ankle[2]-=.13*step;k[1]+=.12*step;k[2]-=.25*step}
 segment('thigh',[side*.12,hip,0],k,p.mal||p.baggy?.132:p.fem?.1:.112,p.pants,j,.95);segment('calf',k,ankle,p.shorts?.07:p.mal||p.baggy?.12:.09,p.shorts?p.skin:p.pants,j);object('shoe',ankle[0],ankle[1]-.024,ankle[2]-.041,.104,.071,.17,p.mal?0x2b5fc4:p.shoe??(p.style===1?0xbfc1c6:0x22222b),j);let shoulder=[side*.246*bw,sh,0],elbow,hand;
 if(p.whistle&&j){
  let u=p.lift;elbow=[.304,sh-.24+.094*u,-.16-.092*u];hand=[.284-.216*u,1.012+bob+.539*u,-.242]
 }
 else if(p.artist){
  if(!j){
   let touch=1-dip;
   elbow=[-.27,sh-.16,-.34];hand=[-.17+.244*dip,1.075-.063*dip,-.68+.3*dip];
   segment('brush',hand,[-.155+.235*dip,1.008-.126*dip+.008*Math.sin(t*9)*touch,-.76+.378*dip],.012,0xfff2ce)
  }else{
   elbow=[.265,sh-.204,-.177];hand=[.16,.899,-.393];
   segment('cup',[.079,.83,-.39],[.079,.967,-.39],.071,0x38b076)
  }
 }
 else if(p.bar){
  const u=((t+p.number*2.3)/9)%1,kind=p.number%3,col=[0xa9c8e6,0xd9a441,0x2f7d46][kind],len=[.2,.13,.19][kind],rad=[.034,.042,.03][kind];
  const hold=h=>segment('cup',[h[0],h[1]-.03,h[2]-.05],[h[0],h[1]-.03+(kind===1&&u<.4&&p.role==='staff'?len*(.25+.75*u/.4):len),h[2]-.05],rad,col);
  if(p.role==='staff'){
   if(j===1){
    if(u<.2){let a=u/.2;if(kind===1){elbow=[.3,sh-.2,-.25];hand=[.2,1.33,-.5]}else{elbow=[.31,sh-.3,-.04];hand=[.26,.82+.1*Math.sin(a*Math.PI),-.1]}}
    else if(u<.4){let a=(u-.2)/.2;if(kind===1){elbow=[.3,sh-.2,-.25];hand=[.2,1.33,-.5]}else{elbow=[.3,sh-.26,-.18];hand=[.26-.2*a,.82+.48*a,-.1-.5*a]}}
    else if(u<.7){let a=Math.min(1,(u-.4)/.12);elbow=[.27,sh-.2,-.3-.1*a];hand=[.05,1.3,-.6-.2*a]}
    else{let a=Math.min(1,(u-.7)/.1);elbow=[.29,sh-.26,-.2];hand=[.2,1.23,-.8+.42*a]}
    if(kind===1?u<.7:u>.1&&u<.7)hold(hand)
   }else if(kind===1&&u<.4){elbow=[-.24,sh-.12,-.28];hand=[.17,1.6,-.6+.05*Math.sin(u*40)]}
   else{elbow=[-.29,sh-.27,-.2];hand=[-.22,1.23,-.42]}
  }else if(j===1){
   if(u>.5&&u<.7){let a=Math.min(1,(u-.5)/.1);elbow=[.27,sh-.22,-.2-.1*a];hand=[.2-.17*a,1.23+.07*a,-.42-.26*a]}
   else if(u>=.7||u<.4){let v=(u>=.7?u-.7:u+.3)/.7,sip=Math.max(0,Math.sin(v*Math.PI*3-.6))**3;elbow=[.3,sh-.3+.1*sip,-.18];hand=[.2-.13*sip,1.22+.3*sip,-.42+.2*sip];hold(hand)}
   else{elbow=[.29,sh-.28,-.12];hand=[.25,1.23,-.42]}
  }else{elbow=[-.29,sh-.28,-.12];hand=[-.25,1.23,-.42]}
 }
 else if(p.drink){if(j===1){const sip=Math.max(0,Math.sin(t*.55+1))**8;elbow=[.3,sh-.3+.1*sip,-.18];hand=[.2-.13*sip,1.22+.3*sip,-.42+.2*sip];segment('cup',[hand[0],hand[1]-.03,hand[2]-.05],[hand[0],hand[1]+.1,hand[2]-.05],.04,0xd9a441)}else{elbow=[-.29,sh-.28,-.12];hand=[-.25,1.23,-.42]}}
 else if(p.sit&&p.x-RT[0]>15&&p.z<15&&j===1){elbow=[.21,.93,-.28];hand=[.16,.965,-.6]}
 else if(p.sit){elbow=[side*.29,.794,-.055];hand=[side*.177,.637,-.315]}
 else if(p.engineer){elbow=[side*.29,1.14,-.24];hand=[side*.252+.038*Math.sin(t*1.35+j),1.085+.049*beat,-.568]}
 else if(press){elbow=[side*.225,1.23-.05*knead,-.31];hand=[side*.098+.059*Math.sin(t*1.65+j),1.135-.035*knead,-.526+.048*side]}
 else if(prone){elbow=[side*.30,1.061,-.065];hand=[side*.31,.743,-.096]}
 else if(p.artist&&j===1){elbow=[.27,sh-.13,-.28];hand=[.15,sh+.15+.045*beat,-.56]}
 else if(quiet){elbow=[side*.29,sh-.28,-.064];hand=[side*(.22+.069*beat),sh-(p.sit?.36:.34+.16*beat),-.36]}
 else if(dj&&p.x===-3.65){elbow=[side*.32,sh-.24,-.10];hand=[side*.25+.12*Math.sin(t*3+j),.963+.034*Math.abs(Math.sin(ph*2+j)),-.363]}
 else if(dj){elbow=[side*.31,sh-.27,-.19];hand=[side*.28+Math.sin(ph*.8+j)*.13,sh-.255+Math.abs(beat)*.045,-.51+Math.sin(ph*.43+j)*.06]}else if(mic&&j===1){elbow=[.31,sh-.21,-.13];hand=talk&&Math.abs(change-.5)<.091?[.065,sh-.09,-.37]:[.1,hd-.147,-.262]}else if(dance){
 let up=.5+.5*Math.sin(ph*.5+j*1.7),reach=(p.style===1&&j===1||p.style===0||p.style===2&&j===0)?.76:.29;
 elbow=[side*(.34+.12*up),sh-.28+up*reach*.6,-.14+.07*beat];
 hand=[side*(.35+.20*Math.sin(ph*.48+j)),sh-.23+up*reach,-.28+.13*Math.sin(ph+j)]
 }else if(!closing&&(mic||(!st&&p.glow&&j===1)||p.style===0||(p.style===1&&j===1))){let up=.50+.50*Math.sin(ph*.5+j*1.7),raise=(dance||mic)? .24+up*.53:up*.62;elbow=[side*(.34+.13*up),sh-.23+raise,-.10+Math.cos(ph)*.11];hand=[side*(.47+.14*Math.sin(ph*.55)),sh-.12+raise+.24,-.13+Math.sin(ph+j)*.15]}else{elbow=[side*(.32+.065*Math.sin(ph+j)),sh-.24,-.01+Math.cos(ph+j)*.13];hand=[side*(.31+.14*Math.cos(ph*.7+j)),sh-.43+.14*Math.sin(ph+j),-.25+Math.sin(ph*.61+j)*.16]}
 const sleeveCol=bareArms?p.skin:p.shirt;object('shoulder',...shoulder,bareArms?.09:.105,bareArms?.1:.116,.095,sleeveCol,j);let sleeve=[shoulder[0]+(elbow[0]-shoulder[0])*.44,shoulder[1]+(elbow[1]-shoulder[1])*.44,shoulder[2]+(elbow[2]-shoulder[2])*.44];segment('upperArm',shoulder,sleeve,.083,sleeveCol,j);segment('forearm',sleeve,elbow,.068,p.skin,j); // elbow to hand via extended tapered skin segment in place of sleeve cuff
 // Forearm length has a bent elbow: use the existing segment from elbow to wrist, upper arm sleeve covers shoulder.
 segment('forearm',elbow,hand,p.top==='long'?.062:.055,p.top==='long'?p.shirt:p.skin,j);
 // Lengthen upper arm to elbow; darker sleeve gives believable separate silhouette.
 segment('upperArm',shoulder,elbow,bareArms?.066:.074,sleeveCol,j);
 object('hand',...hand,.06,.073,.053,p.gloves?0xf3f2ee:p.skin,j);
 if(j===1){if(p.glow&&!st&&!closing){let tilt=.72*Math.sin(ph*.59),tip=[hand[0]+.31*Math.sin(tilt),hand[1]+.31*Math.cos(tilt),hand[2]-.06];segment('glowstick',hand,tip,.016,p.glowColor)}else hide('glowstick',i);if(mic){let tip=[hand[0]-.073,hand[1]+.105,hand[2]+.078];segment('mic',[hand[0]+.047,hand[1]-.079,hand[2]-.055],tip,.026,0x17151b);object('grille',...tip,.048,.049,.049,0x565862)}else {hide('mic',i);hide('grille',i)}}
 }
 }
 for(let p of Object.values(parts)){p.ob.instanceMatrix.needsUpdate=true;if(p.ob.instanceColor)p.ob.instanceColor.needsUpdate=true}
}
// Tape playback and audio-reactive performance.
const video=$('recording');let clips=[],current=0,mode='full',pendingSeek=null,entered=false,paused=true,muted=false,ac=null,analyser=null,mediaSource=null,recordDestination=null,gain=null,bins=null,energy=.45,low=.2,phase=0,lastPulse=0;
const toast=(s)=>{$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('show'),2800)};
function audioSetup(){if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return;}try{ac=new (window.AudioContext||window.webkitAudioContext)();mediaSource=ac.createMediaElementSource(video);gain=ac.createGain();gain.gain.value=muted?0:Number($('vol').value);analyser=ac.createAnalyser();analyser.fftSize=512;analyser.smoothingTimeConstant=.7;bins=new Uint8Array(analyser.frequencyBinCount);mediaSource.connect(analyser);analyser.connect(gain);gain.connect(ac.destination);recordDestination=ac.createMediaStreamDestination();gain.connect(recordDestination);ac.resume().catch(()=>{});}catch(e){console.warn('Audio analysis unavailable',e)}}
function format(t){if(!Number.isFinite(t))return '0:00';let s=Math.floor(t),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(h?2:1,'0')+':'+String(s%60).padStart(2,'0')}
const monitor=cameraMonitor(video,format);
function tapeLabel(c){let tape=c.file.match(/_(\d)\.avi/)[1];return 'Original footage'}
function selectClip(i,play=entered&&!video.paused,seek=null){if(!clips.length)return;if(vimeo)exitDirect();let length=mode==='full'?7:clips.length;current=(i+length)%length;let c=clips[current],full=mode==='full'&&c.fullPath;pendingSeek=seek;sourceSec=(seek??0)+(full?0:c.offset);video.src=full?c.fullPath:c.path;if(full)video.removeAttribute('poster');else video.poster=c.poster;video.classList.toggle('audioOnly',!!full);video.load();$('clipCount').textContent=full?'NIGHT':String(current+1).padStart(2,'0')+' / '+String(clips.length).padStart(2,'0');$('scrub').value=0;$('currentTime').textContent='0:00';$('duration').textContent=full?format(c.fullDuration):format(c.duration);if(play){audioSetup();video.play().catch(()=>toast('Press play to start.'))}}
function toggleMode(){if(!clips.length)return;if(extended){let at=vimeo?directScene(vTime):starts[current]+video.currentTime;jumpTime(at,true);return}if(vimeo){exitDirect();selectClip(current,true,video.currentTime);return}let c=clips[current];if(!c.fullPath){toast('Full audio is not yet available.');return}let pt=video.currentTime,play=!video.paused;mode=mode==='full'?'excerpt':'full';let excerpt=mode==='excerpt'?clips.findIndex(r=>r.file===c.file&&pt>=r.offset&&pt<r.offset+r.duration):-1;
 selectClip(mode==='full'?(c.tape??(current===7?1:current)):excerpt>=0?excerpt:current,play,mode==='full'?c.offset+pt:excerpt>=0?pt-clips[excerpt].offset:0);toast(mode==='full'?'Playing the original footage':'Showing the original video excerpt')}

fetch('archive/clips.json').then(r=>r.json()).then(c=>{clips=c;setTimeline();if(entered)jumpTime(0,true);else selectClip(0,false)}).catch(e=>toast('The recordings are unavailable.'));
function viewHint(){toast(matchMedia('(pointer:coarse)').matches?'Tap the scene to change view':'Click the scene to change view')}
function begin(){entered=true;$('intro').hidden=true;audioSetup();chooseView('fly');roamAt=performance.now();if(clips.length){jumpTime(0,true);viewHint()}else toast('Loading the original recordings…')}
function togglePlay(){if(vimeo){vSend(vRun?'pause':'play');return}if(nightOver){if(extended)jumpExtended(0);else jumpTime(0);return}if(!entered){begin();return}audioSetup();if(video.paused){video.play().catch(()=>toast('Press play to start.'))}else video.pause()}
$('playBtn').onclick=togglePlay;$('prevBtn').onclick=()=>extended?skipExtended(-1):vimeo?vSend('setCurrentTime',Math.max(0,vTime-60)):selectClip(current-1,true);$('nextBtn').onclick=()=>extended?skipExtended(1):vimeo?vSend('setCurrentTime',Math.min(vDuration,vTime+60)):selectClip(current+1,true);
video.addEventListener('play',()=>{entered=true;paused=false;$('intro').hidden=true;$('playBtn').textContent='Ⅱ';$('playStatus').textContent='Playing original footage';audioSetup()});
video.addEventListener('pause',()=>{if(vimeo)return;paused=true;$('playBtn').textContent='▶';$('playStatus').textContent=nightOver?'End of the night':'Paused'});
video.addEventListener('ended',()=>{if(vimeo)return;if(extended&&current===0){jumpExtended(starts[1]);return}if(mode==='full'&&current===6){nightOver=true;paused=true;$('playStatus').textContent='End of the night';return}selectClip(current+1,true)});
video.addEventListener('loadedmetadata',()=>{if(pendingSeek!==null){video.currentTime=clamp(pendingSeek,0,Math.max(0,video.duration-.2));pendingSeek=null}positionClock()});
video.addEventListener('timeupdate',positionClock);
const nightEnd=155.9;
video.addEventListener('timeupdate',()=>{if(vimeo||mode!=='full'||current!==6||nightOver||video.currentTime<nightEnd)return;nightOver=true;track('video_complete');video.pause();video.currentTime=nightEnd-.05});
let seeking=false,resumeSeek=false;
$('scrub').onpointerdown=()=>{seeking=true;resumeSeek=!video.paused};
for(const [id,step] of [['back30',-30],['fwd30',30]])$(id).onclick=()=>{const e=$('scrub');e.value=clamp(+e.value+step,0,+e.max);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
$('scrub').oninput=()=>{seeking=true;$('currentTime').textContent=format(+$('scrub').value)};
$('scrub').onchange=()=>{let at=Number($('scrub').value);seeking=false;if(extended)jumpExtended(at,resumeSeek||vRun||!video.paused);else if(vimeo)vSend('setCurrentTime',at);else if(mode==='full'){if(at>=starts[current]&&at<starts[current]+clips[current].fullDuration){nightOver=false;video.currentTime=at-starts[current]}else jumpTime(at,resumeSeek||!video.paused)}else video.currentTime=at;resumeSeek=false};
window.addEventListener('pointerup',()=>seeking=false);
$('vol').oninput=()=>{if(vimeo)vSend('setVolume',muted?0:Number($('vol').value));if(gain)gain.gain.value=muted?0:Number($('vol').value);else video.volume=muted?0:Number($('vol').value)};
$('soundBtn').onclick=()=>{muted=!muted;if(vimeo)vSend('setVolume',muted?0:Number($('vol').value));if(gain)gain.gain.value=muted?0:Number($('vol').value);else video.muted=muted;const b=$('soundBtn');b.title=muted?'Turn sound back on':'Mute sound';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(muted));toast(muted?'Sound muted':'Sound restored')};
$('archiveBtn').onclick=()=>{$('archivePanel').hidden=!$('archivePanel').hidden;};$('closeArchive').onclick=()=>{$('archivePanel').hidden=true};
;
;
$('fullBtn').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>toast('Fullscreen unavailable in this browser'))};
document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{track('view_change',{view_name:btn.textContent,method:'button'});setRoam(false);if(['tattoo','massage','tech'].includes(btn.dataset.view)){
 const k=btn.dataset.view;previewMoment(k,0,({tattoo:313,massage:311,tech:64})[k]);return
}if(btn.dataset.view==='room'&&!prep){previewMoment('room',0,1404);return}if(btn.dataset.view==='after'&&!afterPA){previewMoment('after',3,400);return}setView(btn.dataset.view);$('zone').textContent=btn.textContent.toUpperCase();if(btn.dataset.view==='wall'&&entered&&!livePA&&clips.length&&!vimeo&&!extended)jumpTime(starts[1]+430);if(!entered){entered=true;$('intro').hidden=true;audioSetup();if(['street','tickets','bar','massage','rail','audience','wall','synth','duo','rig'].includes(btn.dataset.view))jumpTime(({street:0,tickets:145,bar:490,massage:311,rail:399,audience:starts[1]+1530,wall:starts[1]+430,synth:starts[1]+1280,duo:starts[1]+1296,rig:starts[3]+1194})[btn.dataset.view]);else if(!vimeo)video.play().catch(()=>{})}});
let keys=new Set();window.addEventListener('keydown',e=>{if(['INPUT','VIDEO','BUTTON'].includes(document.activeElement.tagName)&&e.code==='Space')return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){if(document.activeElement.tagName==='INPUT')return;e.preventDefault();if(e.code==='Space'&&!e.repeat){togglePlay();return}if(e.code!=='Space'&&entered)setRoam(false);keys.add(e.code)}if(e.code==='Escape')$('archivePanel').hidden=true});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
let drag=false,lastX=0,lastY=0;const can=renderer.domElement;
const touches=new Map();let pinch=0;
const spread=()=>{const [a,b]=[...touches.values()];return Math.hypot(a.x-b.x,a.y-b.y)||1};
can.addEventListener('pointerdown',e=>{touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2)pinch=spread()});
can.addEventListener('pointermove',e=>{if(!touches.has(e.pointerId))return;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){const d=spread();setZoom(zoom*d/pinch);pinch=d}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])can.addEventListener(type,e=>{touches.delete(e.pointerId);lastX=e.clientX;lastY=e.clientY});
can.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*(e.deltaMode?.05:.0015)))},{passive:false});
window.addEventListener('keydown',e=>{if(document.activeElement.tagName==='INPUT'||e.ctrlKey||e.metaKey)return;if(e.code==='Equal'||e.code==='NumpadAdd')setZoom(zoom*1.25);else if(e.code==='Minus'||e.code==='NumpadSubtract')setZoom(zoom/1.25);else if(e.code==='Digit0')setZoom(1)});
can.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;lastY=e.clientY;can.setPointerCapture(e.pointerId);if(!entered){entered=true;$('intro').hidden=true;audioSetup();if(!vimeo)video.play().catch(()=>{})}});can.addEventListener('pointermove',e=>{if(!drag)return;if(touches.size>1)return;if(entered&&Math.abs(e.clientX-lastX)+Math.abs(e.clientY-lastY)>2)setRoam(false);yaw-=(e.clientX-lastX)*.0045/zoom;pitch-= (e.clientY-lastY)*.0045/zoom;pitch=clamp(pitch,-1.25,1.25);lastX=e.clientX;lastY=e.clientY});can.addEventListener('pointerup',()=>drag=false);can.addEventListener('pointercancel',()=>drag=false);
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);setRoam(false);if(!entered){entered=true;$('intro').hidden=true;audioSetup();if(!vimeo)video.play().catch(()=>{})}});b.addEventListener('pointerup',()=>keys.delete(b.dataset.key));b.addEventListener('pointercancel',()=>keys.delete(b.dataset.key))}
function walkable(x,z){
 if(x>11.35)return false;
 if(Math.abs(z-9.26)<.39&&Math.abs(x)<9.33&&!free)return false;
 if(!free&&danceBoxes.some(([bx,bz])=>Math.abs(x-bx)<.85&&Math.abs(z-bz)<.85))return false;
 // The room at the rear left, with the massage table and the tattooist's corner kept clear.
 if(x< -20.1&&z>14.5&&z<22)return x> -20.9?Math.abs(z-18.25)<.75:x> -25.3;
 if(x< -7.3&&z>11.4){const a=x-RM[0],b=z-RM[1];if(z>=22.7)return false;return x> -20.1&&x+z> -6.5&&!(x> -12.3&&x< -9.2&&z>13.7&&z<16.4)&&!(a>13.55&&a<16.45&&b>9.64&&b<11.53)&&!(Math.hypot(x+18.4,z-14)<1.45)&&!(a>16.12&&a<17.4&&b<10.28&&b>8.2)}
 // Entry: lobby, angled passage and forecourt, in the coordinates they were built in before the quarter turn.
 if(x< -11.6){const ox=z-11.2,oz=4-x;
  if(oz>=22.57)return oz<31.54&&ox> -15&&ox< -.6;
  if(oz>21.53)return ox> -10.51&&ox< -8.37;
  if(oz>19.75)return ox> -13.3&&ox< -8.75&&!(ox< -12.2&&(oz>20.6||oz<20.25));
  const sh=19.75-oz;return ox> -10.85+sh&&ox< -8.75+sh}
 // Behind the bar line: the recess by the angled end of the bar, and the passage to the toilets.
 if(z>12.76){if(x>10.35)return x<11.6&&z<16.95;return x> -7.3&&z<22.8&&x<Math.max(-3.9,-1.9-(z-12.76))}
 if(!free&&Math.abs(x+8.88)<.3&&z> -7.7&&z<7.4)return false;
 if(!free&&x>7.3&&z>9.0&&z<12.4)return false;
 if(!free&&x>8.5&&x<10.5&&z< -14.8)return false;
 if(!free&&z< -8.98&&x< -6.9)return x> -8.0&&z> -13.1||z< -12.4&&z> -13.1&&x> -11.6||z<= -13.1&&z> -15.0&&x> -11.6&&x< -7.6&&(z< -13.6||x< -10.95);
 return x> -11.37&&x<11.37&&z>(free?-15.16:-9.36)
}
function move(dx,dz){
 let c=cam.position;
 if(activeView==='wall'){
 if(Math.abs(dz)<=Math.abs(dx)){c.x=clamp(c.x+dx,-8.69,8.69);return}
 c.z=dz>0?9.83:8.69;c.y=1.79;activeView='floor'
 }
 if(walkable(c.x+dx,c.z))c.x+=dx;
 if(walkable(c.x,c.z+dz))c.z+=dz;
 let zone=c.x< -12.1&&c.z>11?'TATTOOS AND MASSAGE':c.x< -18.3?'ENTRANCE':c.x< -15.6?'TICKET BOX':c.x< -12?'ENTRANCE PASSAGE':c.z>11?'REAR BAR':free?'FREE CAMERA':'DANCEFLOOR';
 $('zone').textContent=zone
}

const chapters=[
 [0,0,'Pre-event · venue setup','street'],[0,64,'Stage equipment','tech'],[0,145,'Ticket office','tickets'],[0,237,'Rear bar','bar'],[0,311,'Massage table','massage'],[0,313,'Temporary tattoos','tattoo'],[0,324,'Behind the bar','bar'],[0,370,'Early dancefloor','floor'],[0,880,'Floor fills'],[1,0,'Main room','floor'],[1,435,'Projection & scans'],[1,1030,'Live PA · estimated start'],[1,1296,'UltraSonic · dancers'],[1,1420,'From the brick wall','wall'],[1,1530,'From the stage','audience'],[1,1655,'Green wash'],[2,25,'Live PA · crowd'],[2,356,'Greg Packer · estimated','after'],[2,488,'MC Preecha','after'],[2,1640,'Daz Willott · estimated','after'],[3,0,'Late night','floor'],[3,400,'On stage · grey shirt','after'],[3,1194,'Scanner fans','rig'],[4,130,'Greg Packer · old school','after'],[5,0,'Final sets'],[6,0,'Last tracks']
];
let cues=[],total=0,starts=[],manualHouse=false,autoHouse=false,nightOver=false,selectedChapter=-1,sourceSec=0;
let extended=false,vSeek=null,autoDirect=false,autoPlayV=false;
// Approximate cues from the artist images and flyer in the direct recording.

let vSample=0;
function directScene(t){
 const liveStart=starts[1]+1030,liveEnd=starts[2]+425;
 if(t<paIn)return starts[1]+1030*t/paIn;
 if(t<paOut)return liveStart+(liveEnd-liveStart)*(t-paIn)/(paOut-paIn);
 return liveEnd+(starts[3]-liveEnd-.1)*clamp((t-paOut)/(vDuration-paOut),0,1)
}
let vimeo=false,vReady=false,vTime=0,vDuration=10898,vRun=false,vRef=null,vOffset=0;
const sourceLabel=['Doors open','Main room','Live PA & later sets','Late night','Stage side','Final sets','Closing'];
function endExtended(){extended=false}
function skipExtended(dir){
 let at=vimeo?starts[1]+vTime:extendedPosition(),marks=[0,starts[1],starts[1]+paIn,starts[1]+packerIn,...starts.slice(3).map(x=>starts[1]+vDuration+x-starts[3])];
 let next=dir>0?marks.find(v=>v>at+.6):marks.findLast(v=>v<at-2);jumpExtended(next??0)
}
// Where a camera tape moment sits on the scrub bar: night time in full mode, or the
// extended replay's clock, where tapes two and three are replaced by the direct recording.
// In the extended replay this holds while the direct recording plays too, so the track
// bars and comment dots for the camera parts stay put instead of vanishing.
function tapeOnAxis(k,sec){
 if(!clips.length)return null;
 if(extended)return k===0?sec:k>=3?starts[1]+vDuration+starts[k]-starts[3]+sec:null;
 if(vimeo)return null;
 return mode==='full'?starts[k]+sec:null;
}
function longDuration(){return starts[1]+vDuration+total-starts[3]}
function extendedPosition(){return current===0?video.currentTime:starts[1]+vDuration+starts[current]-starts[3]+video.currentTime}
function jumpExtended(at,play=true){jumpTime(at,play)}
function jumpTime(at,play=true){
 endExtended();
 if(!clips.length)return;
 if(vimeo)exitDirect();
 let i=starts.findLastIndex(v=>v<=at);if(i<0)i=0;
 mode='full';nightOver=false;selectClip(i,play,clamp(at-starts[i],0,clips[i].fullDuration-.05))
}
function positionClock(){
 if(!clips.length)return;
 const i=(clips[current]?.tape??(current===7?1:current)),offset=mode==='full'?0:clips[current].offset;
 sourceSec=(pendingSeek??video.currentTime)+offset;
 let at=starts[i]+sourceSec;
 if(!seeking){let t=extended?(vimeo?starts[1]+vTime:extendedPosition()):vimeo?vTime:mode==='full'?at:video.currentTime,d=extended?longDuration():vimeo?vDuration:mode==='full'?total:clips[current].duration;
 $('scrub').max=d;$('scrub').value=t;$('currentTime').textContent=format(t);$('duration').textContent=format(d)}
 let ch=chapters.findLastIndex(([k,sec])=>at>=starts[k]+sec-.01);ch=Math.max(0,ch);
 if(vimeo)ch=-1;if(ch!==selectedChapter){selectedChapter=ch;document.querySelectorAll('#chapters button').forEach((b,k)=>b.classList.toggle('active',k===ch))}
 if(extended){
 $('clipCount').textContent='EXTENDED';$('reconstructionNote').textContent=vimeo?'Estimated sets':'Extended replay · approximate joins';
 }
 updateLineup(i,sourceSec,ch);
 commentsTick(i,sourceSec,{axis:tapeOnAxis,axisKey:(extended?'x':vimeo?'v':mode)+Math.round(extended?longDuration():total),axisMax:extended?longDuration():total,live:entered&&!vimeo,starts,total});
}
let lastAct=null,lastClock='',lastSetContext='';
const setButtons=[];
const trackButtons=[];let lastTrack,lastId;
function updateTrack(i,sec){
 const track=entered&&!vimeo&&mode==='full'?currentTrack(i,sec):null,id=entered&&!vimeo?playlistAt(i,sec):null;
 if(track===lastTrack&&id===lastId)return;
 lastTrack=track;lastId=id;
 for(const {button,track:t} of trackButtons){
  if(t===track)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
 }
 $('trackNow').hidden=!track;
 if(track){const set=currentSet(i,sec),style=set.break?'':set.detail.replace(/^Likely /,'');$('trackNow').textContent='♪ Track '+track.number+' · '+trackName(track)+(track.artist||track.title?'':style?' · '+style.toLowerCase():' · est. start')}
 if(id?.known){$('trackNow').hidden=false;$('trackNow').textContent='♪ '+id.title}
}
if(innerHeight<840||innerWidth<=800)$('viewsBox').open=false;
function buildLineup(){
 for(const act of sets){
  const button=document.createElement('button'),when=document.createElement('time'),name=document.createElement('strong'),detail=document.createElement('small');
  name.textContent=act.name;detail.textContent=act.detail;
  button.append(when,name,detail);
  button.onclick=()=>{
   track('set_select',{set_name:act.name});
   const long=false,at=cueTime(act,starts,long,vDuration);
   $('archivePanel').hidden=true;entered=true;$('intro').hidden=true;
   if(long)jumpExtended(at);else jumpTime(at);
   if(act===sets[8])chooseView('duo');else if(['tech','tattoo','room','street','tickets','massage','after'].includes(activeView))chooseView('floor');
  };
  $('setList').append(button);setButtons.push({button,when,act});
  const mini=document.createElement('button'),miniWhen=document.createElement('time'),miniName=document.createElement('strong');
  miniName.textContent=act.name;mini.title=act.detail;mini.append(miniWhen,miniName);mini.onclick=button.onclick;
  $('lineupMini').append(mini);setButtons.push({button:mini,when:miniWhen,act});
 }
}
$('setInfo').onclick=()=>{
 $('archivePanel').hidden=false;
 $('archivePanel').scrollTop=$('runningOrder').offsetTop-12;
};
function updateLineup(i,sec,ch){
 const long=false,clock='Set times';
 const clockKey=clock+' '+vDuration;
 if(lastClock!==clockKey){
  lastClock=clockKey;$('setClock').textContent=clock;
  for(const {act,when} of setButtons)when.textContent=format(Math.ceil(cueTime(act,starts,long,vDuration)));
 }
 const act=entered?currentSet(i,sec,vimeo?vTime:null):null;
 updateTrack(i,sec);
 const context=vimeo?'Direct recording':mode==='full'?chapters[ch]?.[2]:clips[current].title;
 if(lastAct===act&&lastSetContext===context)return;
 lastAct=act;lastSetContext=context;
 for(const {act:item,button} of setButtons){
  if(item===act)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
 }
 $('setInfo').classList.toggle('onAir',!!act);
 $('playingLabel').textContent=!act?'ORIGINAL RECORDING':act.intro?(act.sec<126?'BEFORE THE EVENT':'DOORS OPEN'):act.break?'SET UPDATE':'NOW PLAYING · EST.';
 const name=act?.name;
 $('trackTitle').textContent=!act?clips[current].title:act===sets[8]?'UltraSonic · Live PA':act===sets[11]?'Greg Packer · Old school':act===sets[12]?'Mr.T · Closing mix':name;
 const detail=act?.detail;
 $('trackRef').textContent=!act?tapeLabel(clips[current])+' excerpt':act.break?detail:act===sets[12]?'Brian Gee unconfirmed':(act===sets[8]?'Main stage · ':'DJ box · ')+context;
 $('setInfo').title=($('trackRef').textContent||'')+' — Open lineup';
}
function updateStory(t){
 let i=(clips[current]?.tape??(current===7?1:current)),sec=entered?sourceSec:1301;
 if(!entered)i=1;
 if(vimeo){
 const mapped=directScene(t);
 i=mapped<starts[2]?1:2;sec=mapped-starts[i];
 }
 livePA=vimeo?t>=paIn&&t<paOut:(i===1&&sec>=sets[8].sec)||(i===2&&sec<sets[9].sec);
 // Seconds since UltraSonic's part began. Kev introduces them from the stage mic, and the group walks on ten seconds in (Mal; tape 2 04:41).
 paT=vimeo?t-paIn:i===1?sec-sets[8].sec:99;
 if(entered&&clips.length){
  // Use the same tape and seconds as the scene, including the estimated Vimeo mapping.
  const rate=vimeo?Math.round(clamp((directScene(t+.1)-directScene(t))*10,.25,2)*1000)/1000:video.playbackRate;
  const moving=vimeo?vRun&&performance.now()-vSample<600:!video.paused&&!video.seeking&&video.readyState>=3;
  // The direct recording includes a changeover with no matching tape segment.
  const hasCoverage=!vimeo||t<paOut||t>=packerIn;
  monitor.update(i,sec,clips[i],!vimeo&&mode==='excerpt',vimeo,moving,rate,hasCoverage,starts[i]+sec);
 }
 closing=i===6&&sec>=157;cast(i,sec,t);tapeNow=i;localSec=sec;
 let crowd=i===0?(sec<150?6:6+1494*clamp((sec-150)/1090,0,1)):i<3?1500:i===3?1410:i===4?1220:i===5?1190-425*sec/1688:Math.max(6,750-290*clamp(sec/145,0,1)-250*clamp((sec-145)/27,0,1)-205*clamp((sec-172)/265,0,1));
 attendance=clamp(Math.round(crowd),0,1500);
 if(closing!==autoHouse){autoHouse=closing;manualHouse=false}
 house=manualHouse?!autoHouse:autoHouse;
 let data=cues[i],k=Math.floor(sec/10),frac=sec/10-k;
 let b=data?.b;beatTime=!entered?t*2.85:vimeo?t*(livePA?171:165)/60:b&&k+1<b.length?b[k]*(1-frac)+b[k+1]*frac:sec*2.7;
 let rgb=data?.c[Math.floor(sec*2)]||[60,112,240],max=Math.max(...rgb),min=Math.min(...rgb);
 let baseHue=max-min<42?[65,103,255]:rgb.map(c=>Math.min(255,Math.round(36+218*(c-min)/(max-min))));
 if(safe)baseHue=[89,119,240];
 showColor=(baseHue[0]<<16)+(baseHue[1]<<8)+baseHue[2];
 if(!entered)showColor=0x396aff;
 if(closing)beatTime=sec*.16;
 for(let dancer of dancers)dancer.update(beatTime,sec);

}
function setTimeline(){
 // The night ends when the music stops on tape 7; the silent lights-on footage after that is left out (Mal).
 clips[6].fullDuration=Math.min(clips[6].fullDuration,nightEnd);
 starts=[];total=0;for(let c of clips.slice(0,7)){starts.push(total);total+=c.fullDuration}
 buildLineup();
 initComments({jump:(k,sec)=>{entered=true;$('intro').hidden=true;$('archivePanel').hidden=true;const ext=extended&&tapeOnAxis(k,sec);if(ext!==false&&ext!==null)jumpExtended(ext);else{if(extended)toast('Switched to the main footage to play this moment. Its timeline runs '+format(total)+'.');jumpTime(starts[k]+sec)}},pause:()=>{if(!vimeo&&!video.paused)video.pause()},toast});
 for(let [i,t,label,view] of chapters){
 let btn=document.createElement('button');btn.textContent=label;let sm=document.createElement('span');sm.textContent=format(starts[i]+t);btn.prepend(sm);btn.onclick=()=>{jumpTime(starts[i]+t);$('archivePanel').hidden=true;if(view)chooseView(view);else if(label.includes('dancers'))chooseView('duo')};$('chapters').append(btn)}
}
// Roaming camera: on by default, it moves to the next viewpoint inside the ballroom every
// 25 seconds until the visitor picks a view, looks around or walks.
const roamViews=['fly','floor','front','audience','booth','high','back','rig'];
let roam=true,roamAt=performance.now(),roamIndex=0;
function setRoam(on,quiet){if(roam===on)return;roam=on;roamAt=performance.now();const b=$('roamBtn');b.setAttribute('aria-pressed',String(on));b.textContent='Roam camera · '+(on?'on':'off');if(!on&&!quiet)toast('Roaming camera off · select Roam camera to resume')}
$('roamBtn').onclick=()=>setRoam(!roam,true);
setInterval(()=>{if(!roam||!entered||document.hidden||!$('archivePanel').hidden||performance.now()-roamAt<25000)return;roamAt=performance.now();roamIndex=(roamViews.indexOf(activeView)+1||roamIndex+1)%roamViews.length;chooseView(livePA&&roamViews[roamIndex]==='front'?'duo':roamViews[roamIndex])},500);
// The Ultra-Sonic orbit never circles an empty stage: outside their set it hands over to the front row view.
setInterval(()=>{if(entered&&activeView==='duo'&&!livePA)chooseView('front')},1000);
setInterval(()=>{const b=document.querySelector('[data-view="eye"]');if(b)b.hidden=!eyeOn()},500);
const viewNames={massage:'Massage table',tattoo:'Temporary tattoos',tech:'Stage equipment',rail:'Bar railing',room:'Dressing room',after:'After the PA',rig:'Scanners',synth:'Keyboard',duo:'Dancers',bar:'Rear bar',tickets:'Ticket office'};
function chooseView(k){roamAt=performance.now();setView(k);$('zone').textContent=(document.querySelector('[data-view="'+k+'"]')?.textContent??viewNames[k]??k).toUpperCase()}
// Stepping through the views by hand (Mal): a tap or a left click on the scene, or N on a keyboard, goes to the
// next view; P goes back. Taking over like this turns the roam camera off, as the view buttons do.
function stepView(d){
 if(!entered)return;const i=roamViews.indexOf(activeView),n=roamViews.length;roamIndex=((i<0?roamIndex:i)+d+n)%n;
 setRoam(false,true);chooseView(roamViews[roamIndex]);track('view_change',{view_name:document.querySelector('[data-view="'+activeView+'"]')?.textContent??viewNames[activeView]??activeView,method:'step'});toast($('zone').textContent+' · '+(roamIndex+1)+' of '+n)
}
window.addEventListener('keydown',e=>{
 const el=document.activeElement;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||el&&(['INPUT','TEXTAREA','SELECT'].includes(el.tagName)||el.isContentEditable))return;
 if(e.code==='KeyN')stepView(1);else if(e.code==='KeyP')stepView(-1)
});
// A tap or click is one finger or the left mouse button down and up in the same place, quickly. Drags, pinches, the tap that starts the night and
// a tap that only closes an open sheet or panel do not count.
let tap=null;
window.addEventListener('pointerdown',e=>{
 if(e.target!==can){return}
 if(tap){tap=null;return}
 const open=document.body.dataset.sheet||!$('playlistPanel').hidden||!$('archivePanel').hidden;
 tap=entered&&!open&&!(e.pointerType==='mouse'&&e.button!==0)?{id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()}:null
},true);
can.addEventListener('pointerup',e=>{
 const a=tap;tap=null;if(!a||a.id!==e.pointerId||performance.now()-a.t>400||Math.hypot(e.clientX-a.x,e.clientY-a.y)>10)return;
 stepView(1)
});
can.addEventListener('pointercancel',()=>tap=null);
// The opening screen's UltraSonic button starts at the beginning of their part, 32:30 (Mal).
function jumpDuo(){if(!clips.length)return;track('set_select',{set_name:sets[8].name});chooseView('floor');jumpTime(starts[sets[8].tape]+sets[8].sec);$('archivePanel').hidden=true}
function previewMoment(key,i,t){
 if(!clips.length)return;entered=true;$('intro').hidden=true;$('archivePanel').hidden=true;chooseView(key);jumpTime(starts[i]+t)
}
$('ultraBtn').onclick=jumpDuo;

if(safe){$('strobeBtn').disabled=true;$('strobeBtn').title='Off because this device asks for reduced motion'}
if(strobeOn){$('strobeBtn').classList.add('active');$('strobeBtn').setAttribute('aria-pressed','true');$('strobeBtn').textContent='⚡ Strobe effect · on'}
$('strobeBtn').onclick=()=>{strobeOn=!strobeOn;$('strobeBtn').classList.toggle('active',strobeOn);$('strobeBtn').setAttribute('aria-pressed',String(strobeOn));$('strobeBtn').textContent='⚡ Strobe effect · '+(strobeOn?'on':'off');if(strobeOn)toast('Strobe effect on · flashing lights')};
// One timeline (Mal, 2026-12-22): the start button plays the seven camera tapes, 2:33:57.
$('extendedBtn').onclick=()=>{chooseView('fly');jumpTime(0);viewHint()};
// Camera tapes only (Mal, 2026-12-22): the Vimeo direct recording and the extended
// replay were removed, so `vimeo` and `extended` stay false and their branches are idle.
function vSend(){}
function exitDirect(){}

fetch('archive/cues.json').then(r=>r.json()).then(d=>cues=d).catch(()=>{});
const hazeCol=new THREE.Color();const clock=new THREE.Clock();let time=0,lastMap=0,lastProjection=-1,animT=0;const down=new THREE.Vector3(0,-1,0),target=new THREE.Vector3();function animate(){
 requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.05);time+=dt;
 if(!entered)animT+=dt;else if(vimeo)animT=vTime+(vRun?clamp((performance.now()-vSample)/1000,0,.36):0);else if(clips.length)animT=video.currentTime+(mode==='full'?0:clips[current].offset);
 if(!entered){cam.position.y=2.4;pitch=.01}else if(!free&&cam.position.y===2.4)cam.position.y=1.89;
 if(!vimeo&&clips.length&&pendingSeek===null)sourceSec=video.currentTime+(mode==='full'?0:clips[current].offset);
 updateStory(animT);
 if(analyser&&bins&&!paused){analyser.getByteFrequencyData(bins);let sum=0;for(let j=1;j<28;j++)sum+=bins[j];energy=THREE.MathUtils.lerp(energy,sum/(27*255),.18);low=THREE.MathUtils.lerp(low,(bins[1]+bins[2]+bins[3])/765,.23)}else {energy=THREE.MathUtils.lerp(energy,paused&&entered?.08:.53,.06);low=THREE.MathUtils.lerp(low,.4,.06);}
 let dx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),dz=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 if(dx||dz){if(activeView==='fly'){setView('high');cam.position.set(...flyPoint(0).toSpliced(1,0,3.75))}if(['duo','after','rig'].includes(activeView)){activeView='floor';cam.position.y=1.9}if(!entered){entered=true;$('intro').hidden=true;audioSetup();if(!vimeo)video.play().catch(()=>{})}let len=Math.hypot(dx,dz),speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?5.2:2.45)*dt;move((Math.cos(yaw)*dx-Math.sin(yaw)*dz)/len*speed,(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/len*speed);}
 if(free){cam.position.y=clamp(cam.position.y+((keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0))*dt*1.75,1.1,4.8)}
 if(activeView==='fly')flyStep(dt);else{flySet=null;flyRoll*=.8}
 camDrift(dt,!!(dx||dz));
 cam.rotation.set(pitch,yaw,flyRoll,'YXZ');
 const t=animT, slow=safe?.15:5.4, pulse=safe?.25:Math.max(.13,low,.45*Math.pow(Math.abs(Math.cos(beatTime*Math.PI)),6));scene.fog.color.set(house?0x9c675d:0x181325);scene.fog.density=house?.017:.054;scene.background.set(house?0x4f3736:0x17101f);
 stageHaze(t,pulse);
 if(!house&&!closing&&entered){hazeLift+=((safe?.14:.06+.2*stageGlow+.1*pulse+.25*flash)-hazeLift)*.2;hazeCol.set(showColor);scene.fog.color.lerp(hazeCol,hazeLift);scene.background.lerp(hazeCol,hazeLift*.8)}
 ambient.intensity=house?2.1:.56+energy*.44;fill.intensity=house?2.1:.7+energy*.55;fill.color.set(house?0xffceb0:0x8b75cb);stageFill.intensity=house?2.4:1.35+energy*.8;stageFill.color.set(house?0xffdfc3:0xef89c7);stageBack.intensity=house?1:1.45;
 for(const p of warmLights){p.intensity=house?30:8}
 for(let st of spots){let i=st.i;target.set(Math.sin(t*.36*slow+i*.91)*8.8, .3+Math.sin(t*.18*slow+i*1.4)*1.1,6+Math.cos(t*.24*slow+i)*6);target.sub(st.origin).normalize();st.group.quaternion.setFromUnitVectors(down,target);
 let colors=[0x477aff,0x9666ff,0x8cffe5,0x36ff91,0xffdc98,0xd153ff,0x91bcff,0xe5dfed];let colorIndex=Math.floor(t/(safe?18:12)+i*.9)%colors.length;let co=colors[colorIndex];st.lens.material.color.set(co);st.cone.material.color.set(co);st.tight.material.color.set(co);st.glowSprite.material.color.set(co);let strength=house?0:safe?.065:.07+pulse*.075;st.cone.material.opacity=strength;st.tight.material.opacity=strength*.56;st.glowSprite.material.opacity=house?.07:.32+pulse*.7;let L=17+Math.sin(t*.17*slow+i)*5;st.cone.scale.set(1.29,L,1.29);st.tight.scale.set(.285,L,.285);}
 for(let k=0;k<movingLights.length;k++){let ss=spots[k*4],l=movingLights[k];l.color.copy(ss.lens.material.color);l.target.position.copy(ss.origin).addScaledVector(down.clone().applyQuaternion(ss.group.quaternion),16);l.intensity=house?0:19+pulse*22;}
 projectionMat.color.set(house?0x8b8a9c:0xe2c8ff);downMat.color.set(house?0xfff1d8:0x2c2a30);for(const o of houseOnly)o.visible=house;if(Math.floor(t*12)!==lastProjection){project(safe?t*.15:t);lastProjection=Math.floor(t*12)}uvMat.color.set(house?0x68528b:0x7c39ff);
 rig(t,pulse);fillFloor(t);animatePeople(t,energy);dustPts.rotation.y=Math.sin(t*.03)*.02;dustPts.visible=!house;
 if(time-lastMap>.055){positionClock();lastMap=time}renderer.render(scene,cam);labels.draw();
}
window.addEventListener('resize',()=>{renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()});
// Test hook for automated playtests.
window.raveDebug={get scene(){return scene},view:k=>chooseView(k),eye:t=>{eyeAt=t;chooseView('eye')},get clock(){return [tapeNow,localSec,boxGuests,people.filter(p=>p.boxGuest).map(p=>[p.x,p.y,p.z,onStage(p)])]},walkable,get pose(){return [cam.position.x,cam.position.y,cam.position.z,yaw,cam.fov,flyPat].map(v=>+v.toFixed(2))},cam(x,y,z,a=0,b=0,f=72){setRoam(false,true);setView('high');mvKey='high';mvOn=false;free=true;cam.position.set(x,y,z);yaw=a;pitch=b;mvSet=[a,b];cam.fov=f;cam.updateProjectionMatrix()},get zoom(){return zoom},get fov(){return cam.fov},get time(){return animT},get people(){return people.length},set whistleHold(v){whistleHold=!!v},get whistlers(){return allGuests.filter(p=>p.whistle&&p.lift>0).map(p=>[p.x,p.z,p.lift])},fps:()=>new Promise(r=>{let n=0,t0=performance.now();(function f(){n++;performance.now()-t0<3000?requestAnimationFrame(f):r(n/3)})()})};
animate();
// Canvas software 3D view: perspective-project the same world coordinates, useful in
// browser/VM environments without hardware acceleration. No pre-rendered viewpoints.
function drawSoftware(g,w,h){
 const CY=Math.cos(yaw),SY=Math.sin(yaw),CP=Math.cos(pitch),SP=Math.sin(pitch),F=h/(2*Math.tan(THREE.MathUtils.degToRad(cam.fov)/2)),near=.085,cx=w/2,cy=h/2;
 const view=(x,y,z)=>{let dx=x-cam.position.x,dy=y-cam.position.y,dz=z-cam.position.z,xx=CY*dx-SY*dz,zz=SY*dx+CY*dz;return [xx,CP*dy+SP*zz,SP*dy-CP*zz]};
 const project=p=>[cx+p[0]*F/p[2],cy-p[1]*F/p[2],p[2]];
 function clipped(points){let out=[];for(let j=0;j<points.length;j++){let a=points[j],b=points[(j+1)%points.length],aIn=a[2]>=near,bIn=b[2]>=near;if(aIn)out.push(a);if(aIn!==bIn){let t=(near-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near])}}return out.map(project)}
 function poly(ps,color,stroke=null){let p=clipped(ps);if(p.length<3)return;g.beginPath();g.moveTo(p[0][0],p[0][1]);for(let k=1;k<p.length;k++)g.lineTo(p[k][0],p[k][1]);g.closePath();g.fillStyle=color;g.fill();if(stroke){g.strokeStyle=stroke;g.stroke()}}
 function face(coords,color,stroke=null){poly(coords.map(p=>view(...p)),color,stroke)}
 function shade(hex,z=0,m=1){let r=(hex>>>16)&255,gg=(hex>>>8)&255,b=hex&255;let light=house||cam.position.x>11.95||cam.position.z>16||cam.position.z< -12&&cam.position.x< -8.4?1.07:((.64+.1*energy)*strobeDim+flash*.3);let haze=house?Math.min(.27,z*.009):Math.min(.58,z*.021);let tint=house?[124,77,65]:[(showColor>>16)*.32,((showColor>>8)&255)*.32,(showColor&255)*.43];let v=[r,gg,b].map((k,i)=>Math.round(Math.min(255,k*light*m*(1-haze)+tint[i]*haze)));return 'rgb('+v.join(',')+')'}
 const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,house?'#62494c':'#1b1726');bg.addColorStop(.54,house?'#79504b':'#251c39');bg.addColorStop(1,house?'#8c5b40':'#2d1b27');g.fillStyle=bg;g.fillRect(0,0,w,h);
 // Room shell - line pattern and timber parquet, perspective clipped against spectator plane.
 face([[-12,0,-16],[12,0,-16],[12,0,16],[-12,0,16]],shade(0x8d5e39,8,.9));
 face([[-12,5.4,-16],[12,5.4,-16],[12,5.4,16],[-12,5.4,16]],shade(0x3c3542,9));

 face([[-12,0,-16],[12,0,-16],[12,5.4,-16],[-12,5.4,-16]],shade(0x302635,16));
 for(let o of meshes){if(!o.userData.ground)continue;let {x,z}=o.position,u=o.scale.x/2,v=o.scale.z/2;face([[x-u,0,z-v],[x+u,0,z-v],[x+u,0,z+v],[x-u,0,z+v]],o.position.x>12?'#4b3541':shade(o.material.color.getHex(),3,1.23))}
 const fr=rng(16);
 for(let x=-9;x<9;x+=1.15)for(let z=-16;z<16;z+=1.15){let hex=pickFloor(fr),d=view(x,0,z)[2];if(d<-.9)continue;face([[x,.005,z],[x+1.13,.005,z],[x+1.13,.005,z+1.13],[x,.005,z+1.13]],shade(hex,Math.max(0,d),.92),'#2a172438');for(let k=1;k<3;k++){let xx=x+k*.38,zz=z+k*.38;let line=(Math.round((x+9)/1.15)+Math.round((z+16)/1.15))%2?[[x,.007,zz],[x+1.13,.007,zz]]:[[xx,.007,z],[xx,.007,z+1.13]];const a=view(...line[0]),b=view(...line[1]);if(a[2]>.1&&b[2]>.1){let p=project(a),q=project(b);g.strokeStyle='#2115224c';g.lineWidth=.45;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke()}}}
 function pickFloor(r){return [0xaa784c,0x99613c,0xad774a,0x80512f,0x986c45][Math.floor(r()*5)]}
 face([[-12,.03,9.2],[12,.03,9.2],[12,.03,16],[-12,.03,16]],shade(0x52323d,3));
 for(let x=-12;x<12;x+=.12)face([[x,.031,9.2],[x+.028,.031,9.2],[x+.028,.031,16],[x,.031,16]],'#baa0a00d');
 for(let z=-14;z<=14;z+=7)face([[-12,5.11,z-.34],[12,5.11,z-.34],[12,5.11,z+.34],[-12,5.11,z+.34]],shade(0x2b2432,8));
 // Stage and furnishings, painter-sorted from actual 3D objects.
 scene.updateMatrixWorld(true);
 const queue=[],matvec=new THREE.Vector3();
 const corners=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]],faces=[[0,1,2,3],[4,5,6,7],[0,4,7,3],[1,5,6,2],[3,2,6,7],[0,1,5,4]],faceShade=[.65,1,.76,.86,1.16,.58];
 function cuboid(obj){let m=obj.matrixWorld,pp=corners.map(c=>{matvec.set(...c).applyMatrix4(m);return view(matvec.x,matvec.y,matvec.z)}),z=pp.reduce((s,p)=>s+p[2],0)/8;let c=obj.material===grilleMat?0x2c2e39:obj.material.color?.getHex()??0x999999;let order=faces.map((f,i)=>({f,i,z:f.reduce((sum,j)=>sum+pp[j][2],0)/4})).sort((a,b)=>b.z-a.z);for(let a of order)if(obj.material!==brick||a.i>=4||a.i===2&&obj.position.x<-7.5||a.i===3&&obj.position.x>7.5)queue.push({z:a.z,draw:()=>poly(a.f.map(j=>pp[j]),obj.material.isMeshBasicMaterial?'#'+c.toString(16).padStart(6,'0'):shade(c,Math.max(z,0),faceShade[a.i]),'rgba(5,4,8,.09)')})}
 const staticObjects=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.visible&&o.material&&!o.material.transparent&&o!==screen&&o.geometry===boxGeo&&!o.userData.ground&&(o.userData.structure||o.position.y<4.95&&o.scale.x<20&&o.scale.z<20&&o.scale.y<5))staticObjects.push(o)});
 for(let o of staticObjects){let p=o.position;
 if(cam.position.x>12&&p.x<4||cam.position.x>12.12&&p.x<11.3&&p.z<8||cam.position.z>16.2&&p.z< -4||cam.position.z< -12&&cam.position.x< -8.45&&(p.z> -6||p.x> -7))continue;
 if(view(p.x,p.y,p.z)[2]+(o.scale.x+o.scale.z+o.scale.y)*.53<.07)continue;
 cuboid(o)}
 for(let pipe of tubes){
 let {x,y,z,h:len,r,horiz}=pipe,half=len/2,n=horiz?18:1;
 for(let k=0;k<n;k++){
 let a=view(x-(horiz?half-k*len/n:0),y-(horiz?0:half),z),b=view(x-(horiz?half-(k+1)*len/n:0),y+(horiz?0:half),z);
 if(a[2]<near||b[2]<near)continue;let A=project(a),B=project(b),d=(a[2]+b[2])*.5;
 queue.push({z:d,draw:()=>{g.lineCap='round';g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.lineWidth=Math.max(1,F*r*2/d);g.strokeStyle='#66616a';g.stroke();g.lineWidth*=.43;g.strokeStyle='#c7c8ce';g.stroke()}})
 }}
 for(let sign of signage){
 let {x,y,z,w:sw,h:sh,flip,panel}=sign;
 if((cam.position.z<z)!==flip)continue;let d=flip?-sw/2:sw/2;
 if(panel===brickCanvas){
 for(let k=0;k<24;k++){
  let x1=x-d+2*d*k/24,x2=x1+2*d/24;
  let p=view(x1,y+sh/2,z),q=view(x2,y+sh/2,z),r=view(x1,y-sh/2,z);
  if(Math.min(p[2],q[2],r[2])<.12)continue;
  let a=project(p),b=project(q),c=project(r);
  queue.push({z:Math.min(p[2],q[2])-.08,draw:()=>{g.save();g.transform((b[0]-a[0])*1.023,(b[1]-a[1])*1.023,c[0]-a[0],c[1]-a[1],a[0],a[1]);g.drawImage(panel,k*panel.width/24,0,panel.width/24,panel.height,0,0,1,1);g.restore()}})
 }
 continue
 }
 let corners=[view(x-d,y+sh/2,z),view(x+d,y+sh/2,z),view(x-d,y-sh/2,z)];
 if(corners.some(p=>p[2]<.14))continue;let [a,b,c]=corners.map(project);
 queue.push({z:(a[2]+b[2])*.5-.14,draw:()=>{g.save();g.transform((b[0]-a[0])/panel.width,(b[1]-a[1])/panel.width,(c[0]-a[0])/panel.height,(c[1]-a[1])/panel.height,a[0],a[1]);g.drawImage(panel,0,0);g.restore()}})
 }

 if(!closing&&cam.position.x<12&&cam.position.z<16&&!(cam.position.x< -8.45&&cam.position.z< -12)){let sp=[[-5.95,1.3,-15.54],[5.95,1.3,-15.54],[5.95,4.95,-13.85],[-5.95,4.95,-13.85]].map(v=>view(...v));queue.push({z:sp.reduce((s,p)=>s+p[2],0)/4,draw:()=>{let arr=clipped(sp);if(arr.length<3)return;g.save();g.beginPath();arr.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.clip();let xs=arr.map(p=>p[0]),ys=arr.map(p=>p[1]);let x=Math.min(...xs),y=Math.min(...ys),ww=Math.max(...xs)-x,hh=Math.max(...ys)-y;g.globalAlpha=.93;g.drawImage(backdrop,x,y,ww,hh);g.restore()}})}
 const im=new THREE.Matrix4(),color=new THREE.Color();
 // Project the animated human mesh segments, preserving individual pose and relative depth.
 for(const [name,part] of Object.entries(parts)){let ob=part.ob;for(let i=0;i<ob.count;i++){ob.getMatrixAt(i,im);let el=im.elements,x=el[12],y=el[13],z=el[14];if(y<-2||cam.position.x>12&&x<8||cam.position.z>16.2&&z<12||cam.position.z< -12&&cam.position.x< -8.45&&(z> -12||x> -8.4))continue;let p=view(x,y,z);if(p[2]<.13)continue;let q=project(p);if(q[0]<-300||q[0]>w+300||q[1]<-400||q[1]>h+400)continue;ob.getColorAt(i,color);let hex=color.getHex(),sX=Math.hypot(el[0],el[1],el[2]),sY=Math.hypot(el[4],el[5],el[6]),sZ=Math.hypot(el[8],el[9],el[10]),dep=p[2],scale=F/dep;
 if(['upperArm','forearm','thigh','calf','neck','cord','whistle','brush','cup','ink','glowstick','mic'].includes(name)){let a=view(x-el[4]/2,y-el[5]/2,z-el[6]/2),b=view(x+el[4]/2,y+el[5]/2,z+el[6]/2);if(a[2]<near||b[2]<near)continue;let aa=project(a),bb=project(b),width=Math.max(.7,sX*scale*2);queue.push({z:dep,draw:()=>{g.lineCap='round';g.lineWidth=width;g.strokeStyle=name==='glowstick'?'#'+hex.toString(16).padStart(6,'0'):shade(hex,dep,1.02);g.beginPath();g.moveTo(aa[0],aa[1]);g.lineTo(bb[0],bb[1]);g.stroke();if(name==='glowstick'){g.lineWidth=width*3;g.globalAlpha=.17;g.stroke();g.globalAlpha=1}}})}
 else if(name==='torso'&&people[i].role==='client'){
 let a=project(view(x-.28,y,z)),b=project(view(x+.28,y,z));queue.push({z:dep,draw:()=>{g.lineWidth=.29*scale;g.lineCap='round';g.strokeStyle=shade(hex,dep,1);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}})
 }
 else if(name==='torso'){let radius=.26*sX*scale,hh=.32*sY*scale;queue.push({z:dep,draw:()=>{let gradient=g.createLinearGradient(q[0]-radius,q[1],q[0]+radius,q[1]);gradient.addColorStop(0,shade(hex,dep,.67));gradient.addColorStop(.38,shade(hex,dep,1.16));gradient.addColorStop(1,shade(hex,dep,.8));g.fillStyle=gradient;g.beginPath();g.moveTo(q[0]-radius*.66,q[1]-hh);g.quadraticCurveTo(q[0],q[1]-hh*1.12,q[0]+radius*.72,q[1]-hh);g.lineTo(q[0]+radius*.96,q[1]-hh*.53);g.lineTo(q[0]+radius*.74,q[1]+hh);g.lineTo(q[0]-radius*.74,q[1]+hh);g.lineTo(q[0]-radius*.96,q[1]-hh*.53);g.closePath();g.fill()}})}
 else {let rx=Math.max(.5,Math.max(sX,sZ*.75)*scale),ry=Math.max(.5,sY*scale);queue.push({z:dep,draw:()=>{let sh=shade(hex,dep,name==='hair'?.88:1.03);g.fillStyle=sh;if(name==='head'&&rx>9){let gr=g.createRadialGradient(q[0]-rx*.3,q[1]-ry*.22,1,q[0],q[1],rx*1.3);gr.addColorStop(0,shade(hex,dep,1.22));gr.addColorStop(1,shade(hex,dep,.67));g.fillStyle=gr}g.beginPath();g.ellipse(q[0],q[1],rx,ry,0,0,TAU);g.fill()}})}
 }}
 floorCanvas(queue,view,project,g,F,shade,w,h);stageCanvas(queue,view,project,g,F,shade,poly);queue.sort((a,b)=>b.z-a.z);for(const o of queue)o.draw();
 // Stage spotlight shafts and atmospheric bloom projected through the same camera.
 function spotGlow(P,hex,rad,amount){if(P[2]<.2)return;let p=project(P),r=clamp(rad*F/P[2],4,500),str='#'+hex.toString(16).padStart(6,'0');let gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],r);gr.addColorStop(0,str+'ff');gr.addColorStop(.18,str+'99');gr.addColorStop(1,str+'00');g.globalAlpha=amount;g.fillStyle=gr;g.fillRect(p[0]-r,p[1]-r,r*2,r*2);g.globalAlpha=1;}
 if(cam.position.x>11.9||cam.position.z>9.6&&Math.cos(yaw)<-.25||cam.position.z>15.82||cam.position.x< -11.7||cam.position.z< -12&&cam.position.x< -8.45)return;
 g.globalCompositeOperation='screen';for(const p of warmLights)spotGlow(view(p.position.x,p.position.y+.25,p.position.z),0xff9964,1.4,house?.75:.36);
 if(!house){ for(let a of rays){if(!a.on)continue;
 let A=view(a.origin.x,a.origin.y,a.origin.z),B=view(a.tip.x,a.tip.y,a.tip.z);if(A[2]<.14&&B[2]<.14)continue;
 if(A[2]<.14){let u=(.14-A[2])/(B[2]-A[2]);A=A.map((v,i)=>v+(B[i]-v)*u)}
 if(B[2]<.15){let k=(A[2]-.15)/(A[2]-B[2]);B=A.map((v,i)=>v+(B[i]-v)*k)}
 let u=project(A),v=project(B),dx=v[0]-u[0],dy=v[1]-u[1],len=Math.hypot(dx,dy)||1,r=Math.min(180,a.width*F/B[2]),xx=r*dy/len,yy=-r*dx/len;
 let hex=a.shaft.material.color.getHex(),css='#'+hex.toString(16).padStart(6,'0');
 let gr=g.createLinearGradient(u[0],u[1],v[0],v[1]);gr.addColorStop(0,css+(safe?'40':'b2'));gr.addColorStop(.48,css+(safe?'18':'4a'));gr.addColorStop(1,css+'05');
 g.fillStyle=gr;g.beginPath();g.moveTo(u[0],u[1]);g.lineTo(v[0]+xx,v[1]+yy);g.lineTo(v[0]-xx,v[1]-yy);g.closePath();g.fill();
 g.strokeStyle=css+(safe?'0c':'29');g.lineWidth=1.85;g.beginPath();g.moveTo(u[0],u[1]);g.lineTo(v[0],v[1]);g.stroke();
 if(!a.j&&A[2]>.2){spotGlow(A,hex,2.14,safe?.35:.77);spotGlow(A,0xfffaf5,.43,safe?.29:.91)}
 }
 for(let l of rims)spotGlow(view(l.position.x,3.4,-11.7),showColor,5,.26);
 if(flash>.5){for(let f of flashUnits){let p=f.h.position;spotGlow(view(p.x,p.y,p.z),0xffffff,4.1,.98)}}
for(const st of spots){let start=st.origin.clone(),dir=down.clone().applyQuaternion(st.group.quaternion),end=start.clone().addScaledVector(dir,17),a=view(start.x,start.y,start.z),b=view(end.x,end.y,end.z);let hex=st.lens.material.color.getHex();let right=new THREE.Vector3().crossVectors(dir,new THREE.Vector3(0,1,0)).normalize().multiplyScalar(safe?.28:.95),t1=end.clone().add(right),t2=end.clone().sub(right);let col='#'+hex.toString(16).padStart(6,'0');poly([a,view(t1.x,t1.y,t1.z),view(t2.x,t2.y,t2.z)],col+(safe?'08':'12'));if(a[2]>.2)spotGlow(a,hex,1.05,safe?.37:.7);if(a[2]>.15&&b[2]>.15){let u=project(a),v=project(b);let grad=g.createLinearGradient(u[0],u[1],v[0],v[1]);grad.addColorStop(0,col+'b9');grad.addColorStop(1,col+'00');g.strokeStyle=grad;g.lineWidth=safe?.9:1.4;g.beginPath();g.moveTo(u[0],u[1]);g.lineTo(v[0],v[1]);g.stroke()}}
 if(!safe)for(const laser of lasers){if(!laser.l.visible)continue;
  let css='#'+laser.l.material.color.getHexString();
  for(let j=0;j<12;j++){let k=j*6,p=laser.positions,a=view(p[k],p[k+1],p[k+2]),b=view(p[k+3],p[k+4],p[k+5]);
   if(a[2]<near&&b[2]<near)continue;
   if(a[2]<near||b[2]<near){let q=(near-a[2])/(b[2]-a[2]),c=a.map((v,i)=>v+(b[i]-v)*q);if(a[2]<near)a=c;else b=c}
   let A=project(a),B=project(b);g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.strokeStyle=css+'19';g.lineWidth=4;g.stroke();g.strokeStyle=css+'79';g.lineWidth=1;g.stroke()
  }
 }}
 g.globalCompositeOperation='source-over';
}
