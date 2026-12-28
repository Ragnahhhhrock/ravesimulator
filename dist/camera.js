// Audio and the reconstructed scene own the clock. These silent players follow it.
// Segments start on two-minute boundaries with a new keyframe every two seconds.
import {drawGlow,footageMain,setWatching} from './screens.js';

// On the original recordings the sound runs behind the picture. Where the camera stopped and started, picture and sound
// must change together, so those joins show by how much: seconds at the start of each tape and at 1700 s. The first three are
// measured (docs/sound-sync.md); the rest had too few clear joins and take the usual amount.
const LAG=[[.35,1.1],[.7,1.8],[.3,.4],[.35,.35],[.35,.35],[.35,.35],[.35,.35]];
// The moment of the footage that belongs to this moment of the sound.
export const pictureAt=(i,sec)=>{const [a,b]=LAG[i]??[0,0];return Math.max(0,sec-a-(b-a)*sec/1700)};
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
  // As the main screen the picture works like any video: a tap plays or pauses it, or closes an open sheet.
  if(!retry&&footageMain()){if(document.body.dataset.sheet)el('sheetClose').click();else el('playBtn').click();return}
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
