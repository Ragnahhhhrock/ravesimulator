// Audio and the reconstructed scene own the clock. These silent players follow it.
// Segments start on two-minute boundaries with a new keyframe every two seconds.
import {drawGlow,footageMain,setWatching,sideBySide} from './screens.js';

// The footage keeps the seconds that the camera path and the captured moves were matched to, and the sound keeps the seconds of
// every saved track time. The two drift apart by up to 3.5 s, because the old copies they came from lost step with each other.
// For each tape: [second of the sound, how far behind it the matching footage is]. Measured against the DVDs, see
// docs/sound-sync.md; made by `python3 tools/media/build.py --lag`.
const LAG=[
 [[0,0.25],[43,0.25],[53,0.33],[153,0.44],[313,0.45],[403,0.57],[683,0.57],[723,0.72],[753,0.72],[813,0.88],[923,0.88],[943,0.96],[983,0.96],[1013,1.04],[1113,1.05],[1183,1.16],[1213,1.32],[1243,1.4],[1453,1.44],[1473,1.52],[1503,1.56],[1573,1.56],[1678,1.64]],
 [[0,0.14],[143,0.14],[163,0.21],[273,0.21],[333,0.34],[373,0.33],[413,0.45],[453,0.45],[473,0.5],[593,1.01],[773,1.01],[803,1.14],[873,1.25],[933,1.34],[1013,1.34],[1153,1.57],[1323,1.57],[1393,1.69],[1453,1.69],[1503,1.95],[1623,2.79],[1682.5,2.79]],
 [[0,0.2],[33,0.34],[573,0.34],[623,0.54],[673,0.58],[1233,0.59],[1243,0.68],[1283,0.84],[1363,1.56],[1373,1.56],[1513,2.48],[1533,2.68],[1613,2.95],[1623,2.95],[1713,3.49],[1744,3.49]],
 [[0,0.19],[53,0.19],[103,0.41],[133,0.41],[173,0.65],[193,0.71],[364,0.72],[364.5,0.68],[373.5,0.68],[393,0.54],[473,0.25],[572.5,0.25],[583,0.17],[662.5,0.17],[673,0.15],[683,0.17],[692.5,0.15],[702.5,0.05],[732.5,0.05],[752.5,-0.09],[763,-0.12],[932.5,-0.1],[972.5,-0.25],[993,-0.23],[1012.5,-0.17],[1033,-0.17],[1092,-0.33],[1112,-0.53],[1162,-0.53],[1212,-0.78],[1331.5,-0.95],[1381,-1.14],[1411.5,-1.08],[1431.5,-1.12],[1541.5,-1.09],[1581,-1.34],[1601,-1.34],[1631,-1.5],[1671,-1.58],[1720.5,-1.86],[1732.5,-1.86]],
 [[0,0.13],[42.5,-0.01],[73,-0.05],[163,0.04],[212.5,0.05],[232.5,-0.12],[252.5,-0.12],[262.5,-0.24],[272.5,-0.27],[322,-0.37],[352.5,-0.31],[362,-0.38],[392,-0.47],[402,-0.57],[501.5,-0.93],[521.5,-1.15],[560,-1.16]],
 [[0,0.25],[173,0.25],[223,0.32],[343,0.34],[373,0.42],[1123,0.46],[1143,0.57],[1443,0.57],[1503,0.65],[1563,0.65],[1583,0.74],[1688.5,0.77]],
 [[0,0.17],[93,0.2],[153,0.34],[283,0.34],[323,0.47],[443,0.47],[473,0.54],[485,0.54]]
];
// The moment of the footage that belongs to this moment of the sound.
export const pictureAt=(i,sec)=>{
 const l=LAG[i];if(!l)return Math.max(0,sec);
 let k=1;while(k<l.length-1&&sec>l[k][0])k++;
 const [a,x]=l[k-1],[b,y]=l[k],u=Math.max(0,Math.min(1,(sec-a)/(b-a)));
 return Math.max(0,sec-x-(y-x)*u);
};
// Whether the sound is really moving on. Its readyState can't tell: WebKit leaves it at 2 after a jump, though the sound plays.
let heard=-1,heardWhen=0;
export function sounding(media){
 const now=performance.now();
 if(media.currentTime!==heard){heard=media.currentTime;heardWhen=now}
 return !media.paused&&!media.seeking&&(media.readyState>=3||media.readyState===2&&now-heardWhen<300);
}
// The picture is brought back in step by playing it slightly faster or slower. Jumping costs time itself, so in a browser that is
// slow to jump, correcting every small gap with a jump leaves the picture late for good. JUMP is the gap where that is worth it.
const JUMP=.8,SETTLE=1500;
export function cameraMonitor(recording, format) {
 const el=id=>document.getElementById(id);
 const panel=el('monitor'), viewport=el('cameraPicture'), badge=el('camPosition'),
       note=el('cameraNotice'), approx=el('cameraApprox'), hide=el('cameraHide'),
       show=el('cameraShow'), zoom=el('cameraZoom'), excerpt=el('excerptMirror');
 const ctx=excerpt.getContext('2d',{alpha:false});
 const players=[el('handheldA'),el('handheldB')];
 const seconds=120, missing='No footage available for this section.';
 let waitingSince=null, waitingFor='', retry=false;
 let active=players[0], open=!matchMedia('(prefers-reduced-motion: reduce)').matches,
     lastFrame=-1, started=false, large=false, blocked=false,
     jumped=0, landing=false, lead=.15, steered=0, wasAt=0, wasWhen=0;
 for(const p of players){
  p.muted=true;
  p.addEventListener('error',()=>{if(p===active)blocked=true});
 }
 const pause=()=>{for(const p of players)if(!p.paused)p.pause()};
 function layout(){
  panel.hidden=!started||!open;
  setWatching(!panel.hidden);
  show.hidden=!started||open;
  panel.classList.toggle('large',large);
  zoom.setAttribute('aria-pressed',String(large));
  zoom.title=large?'Small screen':'Enlarge footage';
  zoom.setAttribute('aria-label',zoom.title);
  if(!open)pause();
 }
 function setOpen(state){open=state;large=false;layout()}
 hide.onclick=()=>setOpen(false);
 show.onclick=()=>setOpen(true);
 function resize(){large=!large;layout()}
 zoom.onclick=resize;
 viewport.onclick=()=>{
  // As the main screen, or beside the recreation, the picture works like any video: a tap plays or pauses it, or closes an open sheet.
  if(!retry&&(footageMain()||sideBySide())){if(document.body.dataset.sheet)el('sheetClose').click();else el('playBtn').click();return}
  if(!retry){resize();return}
  blocked=false;waitingSince=null;active.load();notice('Loading footage…');
 };
 function notice(text='',canRetry=false){
  if(retry!==canRetry){
   retry=canRetry;
   viewport.setAttribute('aria-label',retry?'Retry footage':'Toggle footage size');
  }
  if(note.textContent!==text)note.textContent=text;
  note.hidden=!text;
 }
 function unavailable(canRetry=false){
  approx.hidden=true;
  notice(canRetry?missing+' Tap to retry.':missing,canRetry);
 }
 // A slow seek can recover without interrupting the audio or requiring a click.
 function waiting(key,message,canRetry=false){
  if(waitingSince===null||waitingFor!==key){
   waitingSince=performance.now();waitingFor=key;
  }
  if(performance.now()-waitingSince>=5000)unavailable(canRetry);
  else notice(message);
 }
 function ready(){
  waitingSince=null;notice();
 }
 function src(i,part){return 'camera/t'+(i+1)+'-'+String(part).padStart(2,'0')+'.mp4'}
 function load(p,url){
  p.pause();p.dataset.file=url;p.src=url;p.load();
 }
 function select(url){
  if(active.dataset.file===url)return;
  active.pause();active.hidden=true;
  active=players.find(p=>p!==active);
  blocked=false;landing=false;jumped=steered=0;
  if(active.dataset.file!==url)load(active,url);
 }
 function update(i,sec,clip,fromExcerpt,estimated,running,rate,hasCoverage=true,at=sec,delay=0){
  if(!started){started=true;layout()}
  if(!open)return;
  const stamp=hasCoverage&&clip?.file&&Number.isFinite(sec)&&sec>=0?format(at):''; // the time on the whole night's timeline, the same as the player shows
  if(badge.textContent!==stamp)badge.textContent=stamp;
  if(!stamp||(!fromExcerpt&&!Number.isFinite(clip.pictureDuration))){
   pause();active.hidden=true;excerpt.hidden=true;lastFrame=-1;waitingSince=null;
   unavailable();return
  }
  approx.hidden=!estimated;
  excerpt.hidden=!fromExcerpt;
  if(fromExcerpt){
   // Copy the actual archive frame, including when paused or stepping the scrubber.
   pause();active.hidden=true;blocked=false;
   if(recording.error||recording.ended||recording.currentTime>=recording.duration){
    lastFrame=-1;unavailable();return
   }
   if(recording.readyState<2||recording.seeking){
    waiting(recording.currentSrc||recording.src,'Finding frame…');lastFrame=-1;return
   }
   if(!recording.videoWidth||!recording.videoHeight){lastFrame=-1;unavailable();return}
   if(recording.currentTime!==lastFrame){
    ctx.drawImage(recording,0,0,excerpt.width,excerpt.height);
    lastFrame=recording.currentTime
   }
   drawGlow(excerpt);
   ready();return
  }
  lastFrame=-1;
  // The last frame stays up where the sound outlasts the picture. `delay` is how long the sound takes to reach the speakers.
  const shown=Math.min(pictureAt(i,Math.max(0,sec-delay)),clip.pictureDuration-.05);
  const part=Math.floor(shown/seconds), target=shown-part*seconds;
  const url=src(i,part);
  select(url);
  if(blocked||active.error){blocked=true;unavailable(true);return}
  if(active.readyState<1){waiting(url,'Loading footage…',true);return}
  if(target>=active.duration){active.pause();unavailable();return}
  if(!running&&!active.paused)active.pause();
  const now=performance.now(),gap=active.currentTime-target,drift=Math.abs(gap),settled=!active.seeking&&active.readyState>=2;
  // The viewer moved the timeline, so go there at once.
  if(Math.abs(shown-wasAt-(now-wasWhen)/1000*(running?rate:0))>1)jumped=0;
  wasAt=shown;wasWhen=now;
  if(landing&&settled){landing=false;lead=Math.min(3,(lead+(now-jumped)/1000)/2);jumped=now}
  // A far jump may replace one still under way. Otherwise a jump gets time to land and settle before the next.
  if(running?drift>JUMP&&(settled?now-jumped>SETTLE||!jumped:drift>lead+3):drift>.045&&(settled||drift>.65)){
   active.currentTime=Math.max(0,Math.min(target+(running?lead*rate:0),active.duration-.01));
   jumped=now;landing=running;
  }
  if(now-steered>200||!running){
   const steer=running&&drift>.035&&drift<=JUMP?Math.max(-.5,Math.min(.5,-gap*1.2)):0,speed=Math.round(rate*(1+steer)*50)/50;
   if(active.playbackRate!==speed)active.playbackRate=speed;
   steered=now;
  }
  if(active.seeking||active.readyState<2){
   if(!active.hidden&&drift<.4&&waitingSince===null)waitingSince=performance.now();
   if(!active.hidden&&drift<.4&&performance.now()-waitingSince<250)return;
   waiting(url,'Finding frame…',true);return
  }
  if(!active.videoWidth||!active.videoHeight){unavailable(true);return}
  active.hidden=false;ready();drawGlow(active);
  if(running&&active.paused&&!active.ended){
   const p=active;
   p.play().catch(e=>{if(p===active&&e.name!=='AbortError')blocked=true});
  }
  if(running&&target>seconds-7&&clip.pictureDuration>(part+1)*seconds){
   const spare=players.find(p=>p!==active),next=src(i,part+1);
   if(spare.dataset.file!==next)load(spare,next)
  }
 }
 return {update,setOpen};
}
