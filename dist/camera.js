// Audio and the reconstructed scene own the clock. These silent players follow it.
// Segments start on two-minute boundaries with a new keyframe every two seconds.
export function cameraMonitor(recording, format) {
 const el=id=>document.getElementById(id);
 const panel=el('monitor'), viewport=el('cameraPicture'), badge=el('camPosition'),
       note=el('cameraNotice'), approx=el('cameraApprox'), hide=el('cameraHide'),
       show=el('cameraShow'), zoom=el('cameraZoom'), excerpt=el('excerptMirror');
 const ctx=excerpt.getContext('2d',{alpha:false});
 const players=[el('handheldA'),el('handheldB')];
 const seconds=120;
 let active=players[0], open=!matchMedia('(prefers-reduced-motion: reduce)').matches,
     lastFrame=-1, started=false, large=false, blocked=false;
 for(const p of players){
  p.muted=true;
  p.addEventListener('error',()=>{if(p===active)blocked=true});
 }
 const pause=()=>{for(const p of players)if(!p.paused)p.pause()};
 function layout(){
  panel.hidden=!started||!open;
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
 viewport.onclick=()=>{if(blocked){blocked=false;active.load()}else resize()};
 function notice(text=''){
  if(note.textContent!==text)note.textContent=text;
  note.hidden=!text;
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
 function update(i,sec,clip,fromExcerpt,estimated,running,rate){
  if(!started){started=true;layout()}
  if(!open)return;
  const label=clip.file.startsWith('disc2')?'D2':'D1';
  const stamp=label+' · T'+clip.file.match(/_(\d)\.avi/)[1]+'   '+format(sec);
  if(badge.textContent!==stamp)badge.textContent=stamp;
  approx.hidden=!estimated;
  excerpt.hidden=!fromExcerpt;
  if(fromExcerpt){
   // Copy the actual archive frame, including when paused or stepping the scrubber.
   pause();active.hidden=true;blocked=false;
   if(recording.error){notice('Footage unavailable');return}
   if(recording.readyState<2||!recording.videoWidth||recording.seeking){notice('Finding frame…');lastFrame=-1;return}
   if(recording.currentTime!==lastFrame){
    ctx.drawImage(recording,0,0,excerpt.width,excerpt.height);
    lastFrame=recording.currentTime
   }
   notice();return
  }
  lastFrame=-1;
  if(sec>=clip.pictureDuration){
   pause();active.hidden=true;notice('End of camera footage');return
  }
  const part=Math.floor(sec/seconds), target=sec-part*seconds;
  select(src(i,part));
  if(blocked||active.error){blocked=true;notice('Tap to retry footage');return}
  if(active.readyState<1){notice('Loading tape…');return}
  if(active.playbackRate!==rate)active.playbackRate=rate;
  if(!running&&!active.paused)active.pause();
  // A large seek is allowed to supersede an outstanding seek on the same part.
  const drift=Math.abs(active.currentTime-target);
  if(drift>(running?.17:.045)&&(!active.seeking||drift>.65)){
   active.currentTime=Math.max(0,Math.min(target,active.duration-.01));
  }
  if(active.seeking||active.readyState<2){
   if(drift>.4||active.hidden)notice('Finding frame…');
   return
  }
  active.hidden=false;notice();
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
