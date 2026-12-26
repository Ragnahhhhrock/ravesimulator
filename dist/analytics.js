// Google Analytics for this site's own property. The Measurement ID comes from the Worker
// (GA_MEASUREMENT_ID, set at deploy), so previews and local copies are never tracked.
// Visitor names and comment text are never sent: they are free text and can be personal.
import {track} from './track.js';
import {position} from './zoom.js';
const $=id=>document.getElementById(id);
let id='',queue=[];
// send_to keeps these events out of the main 30 Products 30 Days property.
const send=e=>window.gtag('event',e.name,{...e.params,send_to:id});
addEventListener('ravesim:track',e=>{if(id)send(e.detail);else queue?.push(e.detail)});

// Tape changes and jumps restart the player, so play and pause only count when the state
// lasts: a pause is sent once the tape has stayed paused for a moment.
const video=$('recording');
const at=()=>({position_seconds:Math.round(position())||0});
let playing=false,pausing=0;
addEventListener('ravesim:track',e=>{if(e.detail.name==='video_complete')playing=false});
video.addEventListener('play',()=>clearTimeout(pausing));
video.addEventListener('playing',()=>{if(!playing){playing=true;track('video_play',at())}});
video.addEventListener('pause',()=>{
 const where=at();clearTimeout(pausing);
 pausing=setTimeout(()=>{if(playing&&video.paused){playing=false;track('video_pause',where)}},600);
});

// Clicks that need nothing from the rest of the site. Buttons have already changed state here.
const toggles={roamBtn:'roam_camera',strobeBtn:'strobe',soundBtn:'mute'};
const panels={playlistBtn:['playlist','playlistPanel'],archiveBtn:['archive','archivePanel']};
addEventListener('click',e=>{
 const el=e.target.closest?.('a,button');if(!el)return;
 if(el.matches('a.yt'))track('youtube_click',{link_type:el.classList.contains('search')?'search':'video',...(el.dataset.track&&{track_name:el.dataset.track})});
 else if(el.matches('a.water-tip'))track('water_click');
 else if(toggles[el.id])track('setting_change',{setting:toggles[el.id],state:el.getAttribute('aria-pressed')==='true'?'on':'off'});
 else if(panels[el.id]&&!$(panels[el.id][1]).hidden)track('panel_open',{panel:panels[el.id][0]});
});

try{
 if(document.body.classList.contains('shotView'))throw 0; // the lens inside the camera map is not a visit
 const r=await fetch('/api/analytics');
 const found=r.ok?(await r.json()).id:'';
 if(/^G-[A-Z0-9]+$/.test(found||'')){
  // Cloudflare's tag gateway may already have added gtag for the main 30 Products 30 Days property.
  window.dataLayer=window.dataLayer||[];
  window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
  window.gtag('js',new Date());
  window.gtag('config',found);
  id=found;queue.forEach(send);
  const s=document.createElement('script');
  s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;
  document.head.append(s);
 }
}catch{}
queue=null;
