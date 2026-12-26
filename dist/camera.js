// Audio and the reconstructed scene own the clock. These silent players follow it.
// Segments start on two-minute boundaries with a new keyframe every two seconds.
import {drawGlow,footageMain,setWatching} from './screens.js';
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
     lastFrame=-1, started=false, large=false, blocked=false;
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
  blocked=false;
  if(active.dataset.file!==url)load(active,url);
 }
 function update(i,sec,clip,fromExcerpt,estimated,running,rate,hasCoverage=true,at=sec){
  if(!started){started=true;layout()}
  if(!open)return;
  const stamp=hasCoverage&&clip?.file&&Number.isFinite(sec)&&sec>=0?format(at):''; // the time on the whole night's timeline, the same as the player shows
  if(badge.textContent!==stamp)badge.textContent=stamp;
  if(!stamp||
     (!fromExcerpt&&(!Number.isFinite(clip.pictureDuration)||sec>=clip.pictureDuration))){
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
  const part=Math.floor(sec/seconds), target=sec-part*seconds;
  const url=src(i,part);
  select(url);
  if(blocked||active.error){blocked=true;unavailable(true);return}
  if(active.readyState<1){waiting(url,'Loading footage…',true);return}
  if(target>=active.duration){active.pause();unavailable();return}
  if(active.playbackRate!==rate)active.playbackRate=rate;
  if(!running&&!active.paused)active.pause();
  // A large seek is allowed to supersede an outstanding seek on the same part.
  const drift=Math.abs(active.currentTime-target);
  if(drift>(running?.17:.045)&&(!active.seeking||drift>.65)){
   active.currentTime=Math.max(0,Math.min(target,active.duration-.01));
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
