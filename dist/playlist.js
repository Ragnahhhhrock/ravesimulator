// The tracklist, the bars on the timeline and the Now playing box. All of it comes from DJ Rousa's fixed list in
// tracklist.js and nothing else: a track shows from its start up to its end, and between tracks nothing shows.
// Every time here is a position on the whole night's timeline.
import {tracks,credit} from './tracklist.js';
import {sets} from './lineup.js';
import {track} from './track.js';
const $=id=>document.getElementById(id);
export const format=t=>{const s=Math.max(0,Math.floor(t+.051)),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(h?2:1,'0')+':'+String(s%60).padStart(2,'0')};
const list=tracks.map((t,k)=>({...t,number:k+1,title:t.name??'ID needed',set:sets[t.set]}));
let starts=[],total=0,now=0,live=false,dragged=null,shown,opts={};

// The track playing at this moment, or null. The .02 is for a jump to a start, which the player may land a hair before.
export const trackAt=t=>list.findLast(e=>t>=e.from-.02&&t<e.to-.02)??null;

function youtube(e){
 if(!e.name||/\?$/.test(e.name))return null;
 const a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';a.className='yt'+(e.video?'':' search');
 a.href=e.video?'https://www.youtube.com/watch?v='+e.video+(e.videoAt?'&t='+e.videoAt+'s':''):'https://www.youtube.com/results?search_query='+encodeURIComponent(e.name);
 a.textContent=e.video?'YouTube ↗':'Search YouTube ↗';a.title=e.video?'Play this track on YouTube':'Search YouTube for this track';
 if(e.video)a.dataset.track=e.name;
 return a;
}
const span=e=>(e.aboutFrom?'~':'')+format(e.from)+' – '+(e.aboutTo?'~':'')+format(e.to);
const length=e=>Math.floor((e.to-e.from)/60)+':'+String((e.to-e.from)%60).padStart(2,'0');

function go(t){const k=Math.max(0,starts.findLastIndex(s=>s<=t));opts.jump?.(k,t-starts[k])}
const setStart=s=>starts[s.tape]+s.sec;

// The previous and next buttons, for tracks and for DJ sets. Like a music player, previous goes back to the start of the
// current one first, and to the one before when pressed within RESTART seconds.
const RESTART=3;
function skip(items,at,step,kind,report){
 if(!starts.length)return;
 const e=step>0?items.find(e=>at(e)>now+.5&&at(e)<total):items.findLast(e=>at(e)<now-RESTART);
 if(e){report(e,step>0?'next':'previous');go(at(e)+.05)}
 else if(step>0)opts.toast?.('This is the last '+kind+' of the night');
 else go(0);
}
const skipTrack=step=>skip(list,e=>e.from,step,'track',(e,method)=>track('track_select',{set_name:e.set.name,identified:e.name?'yes':'no',method}));
const djSets=sets.filter(s=>!s.intro);
const skipSet=step=>skip(djSets,setStart,step,'set',(s,method)=>track('set_select',{set_name:s.name,method}));

const closeOnPhone=()=>{if(innerWidth<=800)$('closePlaylist').click()};
function drawList(){
 $('playlist').replaceChildren(...sets.map((set,k)=>{
  const items=list.filter(e=>e.set===set),next=sets[k+1],named=items.filter(e=>e.name).length;
  const group=document.createElement('details'),head=document.createElement('summary'),when=document.createElement('time'),name=document.createElement('strong'),info=document.createElement('small'),jump=document.createElement('button');
  group.className='set-group';group.open=named>0;set.group=group;
  when.textContent=format(setStart(set))+(next?' – '+format(setStart(next)):'');
  name.textContent=set.name;info.textContent=set.detail+(set.intro?'':' · '+items.length+' track'+(items.length===1?'':'s')+(named===items.length?'':', '+named+' named'));
  jump.type='button';jump.className='set-jump';jump.textContent=set.intro?'▶ Play':'▶ Play set';jump.title=set.intro?'Jump to '+set.name:'Jump to the start of '+set.name+'’s set';
  jump.onclick=ev=>{ev.preventDefault();ev.stopPropagation();track('set_select',{set_name:set.name});go(setStart(set)+.05);closeOnPhone()};
  head.append(when,name,jump,info);group.append(head);
  for(const e of items){
   const row=document.createElement('div'),b=document.createElement('button'),num=document.createElement('b'),t=document.createElement('time'),title=document.createElement('strong');
   row.className='playlist-row'+(e.name?'':' unknown');b.type='button';b.className='playlist-item';
   num.textContent=String(e.number).padStart(2,'0');t.textContent=span(e)+' · '+length(e);title.textContent=e.title;
   b.append(num,t,title);b.onclick=()=>{track('track_select',{set_name:set.name,identified:e.name?'yes':'no'});go(e.from+.05);closeOnPhone()};
   e.button=b;row.append(b);
   const link=youtube(e);if(link){const links=document.createElement('span');links.className='row-links';links.append(link);row.append(links)}
   group.append(row);
  }
  return group;
 }));
}
// The timeline split into tracks, like chapters on a YouTube concert video.
function drawBars(){
 const bar=$('trackSegments');bar.hidden=!total;if(!total)return;
 bar.replaceChildren(...list.map((e,k)=>{
  const seg=document.createElement('span');seg.className='track-seg lane'+k%2+(e.name?'':' unknown');
  seg.style.left=100*e.from/total+'%';seg.style.width=100*(e.to-e.from)/total+'%';
  return e.seg=seg;
 }));
}
// While the playhead is being dragged, the box shows the track under it rather than the one still heard.
export function scrubbing(at){dragged=at;show()}
function show(){
 const e=live?trackAt(dragged??now):null;
 if(e===shown)return;
 shown=e;
 for(const x of list){x.button?.toggleAttribute('aria-current',x===e);x.seg?.classList.toggle('current',x===e)}
 const box=$('nowTrack');box.hidden=!e;if(!e)return;
 box.classList.toggle('unknown',!e.name);$('nowTrackTitle').textContent=e.title;
 $('nowTrackBy').replaceChildren('Tracklist by '+credit,...[youtube(e)].filter(Boolean).flatMap(x=>[' · ',x]));
 if(e.set.group&&!e.set.group.open)e.set.group.open=true;
 e.button?.scrollIntoView({block:'nearest'});
}
export function initPlaylist(options){
 opts=options;
 $('playlistBtn').onclick=()=>{const p=$('playlistPanel');p.hidden=!p.hidden;$('playlistBtn').setAttribute('aria-pressed',String(!p.hidden))};
 $('closePlaylist').onclick=()=>{$('playlistPanel').hidden=true;$('playlistBtn').setAttribute('aria-pressed','false')};
 $('prevBtn').onclick=()=>skipTrack(-1);$('nextBtn').onclick=()=>skipTrack(1);
 $('prevSetBtn').onclick=()=>skipSet(-1);$('nextSetBtn').onclick=()=>skipSet(1);
 const wrap=$('scrub').parentElement,tip=$('segmentTip');
 wrap.addEventListener('pointermove',ev=>{
  const r=$('trackSegments').getBoundingClientRect(),w=wrap.getBoundingClientRect(),t=(ev.clientX-r.left)/r.width*total,slack=4/r.width*total;
  // Allows a few pixels either side, for short tracks.
  const e=total?trackAt(t)??list.find(e=>t>e.from-slack&&t<e.to+slack):null;
  tip.hidden=!e;if(!e)return;
  tip.textContent=e.title+' · '+span(e)+' ('+length(e)+')';tip.style.left=Math.min(Math.max(ev.clientX-w.left,90),w.width-90)+'px';
 });
 wrap.addEventListener('pointerleave',()=>{tip.hidden=true});
}
// Called with the playback clock.
export function playlistTick(t,timeline){
 if(timeline.starts!==starts){({starts,total}=timeline);drawList();drawBars();shown=undefined}
 now=t;live=timeline.live;show();
}
