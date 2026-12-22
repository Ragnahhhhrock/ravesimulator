// Timestamped comments, like the ones on a SoundCloud or Mixcloud track, so listeners
// can name tracks at the moment they hear them. Each comment is pinned to a tape and
// a second into that tape, the same clock that dist/tracklist.js uses.
// Comments are shared through /api/comments (media.mjs, stored in D1). Where that is
// unavailable, such as a local server or the preview, they are kept on this device.
import {tracks,trackName} from './tracklist.js';
import {sets} from './lineup.js';
const API='/api/comments',LOCAL='ravesim-comments',NAME='ravesim-comment-name';
let comments=[],shared=true,starts=[],total=0,axis=()=>null,axisMax=0,axisKey='',tape=0,sec=0,lastShown=null,opts={};
const $=id=>document.getElementById(id);
const format=t=>{let s=Math.max(0,Math.floor(t)),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(h?2:1,'0')+':'+String(s%60).padStart(2,'0')};
const where=c=>'Tape '+(c.tape+1)+' '+format(c.sec);

function local(){try{return JSON.parse(localStorage.getItem(LOCAL)||'[]')}catch{return []}}
async function load(){
 try{
  const r=await fetch(API,{headers:{accept:'application/json'}});
  if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))throw 0;
  comments=(await r.json()).comments;shared=true;
 }catch{comments=local().map(c=>({...c,mine:true}));shared=false}
 render();
}
async function post(body,name,at){
 const c={tape:at.tape,sec:Math.round(at.sec*10)/10,name,body,is_id:$('commentIsId').checked?1:0};
 if(shared){
  const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...c,isId:!!c.is_id,website:$('commentSite').value})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'The comment could not be posted. Try again.');
  comments.push(data.comment);
 }else{
  const saved={...c,id:'l'+Date.now(),created_at:new Date().toISOString()};
  localStorage.setItem(LOCAL,JSON.stringify([...local(),saved]));comments.push({...saved,mine:true});
 }
 render();
}

// Discogs: a release found for the ID, stored with the comment, or else a Discogs
// search for the comment text with notes like "(original video)" or a year removed.
const isId=c=>c.is_id!==0&&c.is_id!==false;
export function discogsLink(e){
 if(e.discogs&&/^https:\/\/(www\.)?discogs\.com\//.test(e.discogs))return {href:e.discogs,label:'Discogs ↗',exact:true};
 const q=String(e.title??e.body??'').replace(/\([^)]*\)|\[[^\]]*\]/g,' ').replace(/\b(19|20)\d\d\b/g,' ').replace(/[–—-]+/g,' ').replace(/\s+/g,' ').trim();
 return q?{href:'https://www.discogs.com/search/?type=all&q='+encodeURIComponent(q),label:'Search Discogs ↗',exact:false}:null;
}
function discogsAnchor(e){
 const d=discogsLink(e);if(!d)return null;
 const a=document.createElement('a');a.href=d.href;a.target='_blank';a.rel='noopener noreferrer';a.className='discogs'+(d.exact?'':' search');a.textContent=d.label;
 a.title=d.exact?'Open this release on Discogs':'Search Discogs for this track';return a;
}
function sorted(){return [...comments].sort((a,b)=>a.tape-b.tape||a.sec-b.sec)}
function line(c,withWhen=true){
 const b=document.createElement('button');b.type='button';b.className='comment-item';
 const when=document.createElement('time'),who=document.createElement('strong'),text=document.createElement('span');
 when.textContent=withWhen?(starts.length?format(starts[c.tape]+c.sec):'')+' · '+where(c):where(c);
 who.textContent=c.name;text.textContent=c.body;
 b.append(when,who,text);b.onclick=()=>opts.jump?.(c.tape,c.sec);
 return b;
}
// The playlist: comments ticked as track IDs, joined by the tracks already named in
// tracklist.js. Comments mark only where a track starts, so each track is given a span
// like a YouTube chapter: it runs until the next ID, or until the next estimated track
// change in tracklist.js (at least a minute in), the next DJ's set or the end of the tape. Ends that are
// not set by a following ID are marked as estimates.
const FEED_SECONDS=10;
let list=[],lastNow;
const tapeLength=k=>starts.length?(k<starts.length-1?starts[k+1]:total)-starts[k]:Infinity;
function buildPlaylist(){
 const named=tracks.flatMap((tape,k)=>tape.filter(t=>(t.artist||t.title)&&!/ID needed/i.test(t.title||'')).map(t=>({tape:k,sec:t.sec,title:trackName(t),by:'tracklist'})));
 const ids=comments.filter(isId).map(c=>({tape:c.tape,sec:c.sec,title:c.body,by:c.name,discogs:c.discogs}));
 // A track someone has named in a comment replaces the same title from tracklist.js.
 const norm=x=>String(x).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const said=ids.map(e=>norm(e.title)).join('|');
 list=[...ids,...named.filter(e=>!tracks[e.tape].some(t=>t.sec===e.sec&&t.title&&said.includes(norm(t.title))))].sort((a,b)=>a.tape-b.tape||a.sec-b.sec);
 list.forEach((e,k)=>{
  const next=list[k+1]?.tape===e.tape?list[k+1].sec:Infinity;
  const change=tracks[e.tape]?.find(t=>t.sec>=e.sec+60)?.sec??Infinity;
  e.set=setOf(e.tape,e.sec);
  const after=sets[sets.indexOf(e.set)+1],setEnd=after?.tape===e.tape?after.sec:Infinity;
  e.end=Math.min(next,change,setEnd,tapeLength(e.tape));e.estimated=e.end!==next;
 });
}
function setOf(t,s){return sets.findLast(x=>t>x.tape||(t===x.tape&&s>=x.sec))??sets[0]}
export function playlistAt(t,s){
 return list.find(e=>e.tape===t&&s>=e.sec-1&&s<e.end)??null;
}
const span=e=>{const a=starts.length?starts[e.tape]:0;return format(a+e.sec)+' – '+(e.estimated?'~':'')+(Number.isFinite(e.end)?format(a+e.end):'')};
// Tracks grouped under each DJ's set, as collapsible lists. The set heading jumps to
// the set; each track jumps to its start.
function renderPlaylist(){
 const box=$('playlist');if(!box)return;
 $('playlistEmpty').hidden=!!list.length;
 let n=0;
 box.replaceChildren(...sets.map((set,k)=>{
  const items=list.filter(e=>e.set===set),next=sets[k+1];
  const group=document.createElement('details');group.className='set-group';group.open=items.length>0;set.group=group;
  const head=document.createElement('summary'),when=document.createElement('time'),name=document.createElement('strong'),info=document.createElement('small'),go=document.createElement('button');
  when.textContent=starts.length?format(starts[set.tape]+set.sec)+(next?' – '+format(starts[next.tape]+next.sec):''):'';
  name.textContent=set.name;info.textContent=set.intro?set.detail:set.detail+' · '+(items.length?items.length+' track'+(items.length>1?'s':'')+' named':'no tracks named yet');
  go.type='button';go.className='set-jump';go.textContent=set.intro?'▶ Play':'▶ Play set';go.title=set.intro?'Jump to the intro':'Jump to the start of '+set.name+'’s set';
  go.onclick=ev=>{ev.preventDefault();ev.stopPropagation();opts.jump?.(set.tape,set.sec);if(innerWidth<=800)$('closePlaylist').click()};
  head.append(when,name,go,info);group.append(head);
  for(const e of items){
   const row=document.createElement('div');row.className='playlist-row';
   const b=document.createElement('button');b.type='button';b.className='playlist-item';
   const num=document.createElement('b'),t=document.createElement('time'),title=document.createElement('strong'),by=document.createElement('small');
   num.textContent=String(++n).padStart(2,'0');t.textContent=span(e);
   t.title=e.estimated?'The end of this track is an estimate':'Ends where the next track was named';
   title.textContent=e.title;by.textContent='Tape '+(e.tape+1)+' '+format(e.sec)+' · ID by '+e.by;
   b.append(num,t,title,by);b.onclick=()=>{opts.jump?.(e.tape,e.sec);if(innerWidth<=800)$('closePlaylist').click()};e.button=b;
   row.append(b);const a=discogsAnchor(e);if(a)row.append(a);group.append(row);
  }
  return group;
 }));
 lastNow=undefined;
}
// The timeline split into tracks, like chapters on a YouTube concert video. Named
// tracks are bright; stretches with no ID are left dim.
function renderSegments(){
 const bar=$('trackSegments');if(!bar)return;
 bar.replaceChildren();bar.hidden=!axisMax;if(!axisMax)return;
 for(const e of list){
  const a=axis(e.tape,e.sec),b=axis(e.tape,Number.isFinite(e.end)?e.end:e.sec+60);
  if(a===null||b===null)continue;
  const seg=document.createElement('span');seg.className='track-seg';
  seg.style.left=(100*a/axisMax)+'%';seg.style.width=Math.max(.15,100*(b-a)/axisMax)+'%';
  e.seg=seg;bar.append(seg);
 }
}
// The track under the pointer, allowing a few pixels either side for short tracks.
function segmentAt(x,slack){
 let best=null,gap=Infinity;
 for(const e of list){
  const a=axis(e.tape,e.sec),b=axis(e.tape,Number.isFinite(e.end)?e.end:e.sec+60);if(a===null||b===null)continue;
  const d=x<a?a-x:x>b?x-b:0;if(d<gap){gap=d;best=e}
 }
 return gap<=slack?best:null;
}
function render(){
 buildPlaylist();renderPlaylist();renderSegments();
 const list=$('commentList'),marks=$('commentMarks');if(!list||!marks)return;
 list.replaceChildren(...sorted().map(c=>line(c)));
 $('commentTotal').textContent=comments.length?String(comments.length):'';
 $('commentEmpty').hidden=!!comments.length;
 $('commentNote').textContent=shared?'Comments are public. Anyone visiting the site can read them.':'Shared comments are unavailable here, so comments are saved on this device only.';
 marks.replaceChildren();
 if(axisMax)for(const c of comments){
  const at=axis(c.tape,c.sec);if(at===null)continue;
  const m=document.createElement('button');m.type='button';m.className='comment-mark';
  m.style.left=(100*at/axisMax)+'%';
  m.title=format(starts[c.tape]+c.sec)+' · '+c.name+': '+c.body;m.setAttribute('aria-label','Comment at '+m.title);
  m.onclick=()=>opts.jump?.(c.tape,c.sec);marks.append(m);
 }
 marks.hidden=!axisMax;
}

// The comment bar sits under the timeline and always shows the current moment. Once
// someone starts typing, the moment is held so the comment lands where they heard it.
let held=null;
function stamp(){const at=held||{tape,sec};$('commentAt').textContent=starts.length?format(starts[at.tape]+at.sec):where(at)}
function hold(){if(!held)held={tape,sec};stamp()}
function release(){held=null;stamp()}

export function initComments(options){
 opts=options;
 $('playlistBtn').onclick=()=>{const p=$('playlistPanel');p.hidden=!p.hidden;$('playlistBtn').setAttribute('aria-pressed',String(!p.hidden))};
 $('closePlaylist').onclick=()=>{$('playlistPanel').hidden=true;$('playlistBtn').setAttribute('aria-pressed','false')};
 const wrap=$('scrub').parentElement,tip=$('segmentTip');
 wrap.addEventListener('pointermove',ev=>{
  if(!axisMax){tip.hidden=true;return}
  const r=$('trackSegments').getBoundingClientRect(),w=$('scrub').getBoundingClientRect();
  const e=segmentAt((ev.clientX-r.left)/r.width*axisMax,4/r.width*axisMax);
  tip.hidden=!e;if(!e)return;
  tip.textContent=e.title+' · '+span(e);tip.style.left=Math.min(Math.max(ev.clientX-w.left,90),w.width-90)+'px';
 });
 wrap.addEventListener('pointerleave',()=>{tip.hidden=true});
 $('commentName').value=localStorage.getItem(NAME)||'';
 $('commentIsId').checked=localStorage.getItem(NAME+'-id')!=='0';
 $('commentIsId').onchange=()=>localStorage.setItem(NAME+'-id',$('commentIsId').checked?'1':'0');
 $('commentText').addEventListener('focus',hold);
 $('commentText').addEventListener('input',hold);
 $('commentText').addEventListener('blur',()=>{if(!$('commentText').value.trim())release()});
 $('commentForm').onsubmit=async e=>{
  e.preventDefault();
  const name=$('commentName').value.trim(),body=$('commentText').value.trim(),btn=$('commentSend');
  if(!body){$('commentError').textContent='Write a comment first.';$('commentText').focus();return}
  if(!name){$('commentError').textContent='Add your name so others know who named it.';$('commentName').focus();return}
  const at=held||{tape,sec};btn.disabled=true;$('commentError').textContent='';
  try{await post(body,name,at);localStorage.setItem(NAME,name);$('commentText').value='';$('commentText').blur();release();$('commentForm').dispatchEvent(new Event('posted'));opts.toast?.('Comment added at '+where(at))}
  catch(err){$('commentError').textContent=err.message}
  btn.disabled=false;
 };
 $('commentForm').addEventListener('keydown',e=>{if(e.key==='Escape'){$('commentText').value='';$('commentText').blur();release()}e.stopPropagation()});
 load();
}

// Called with the playback clock. Shows the newest comment from the last few seconds of
// the tape, the way comments pop up above a SoundCloud waveform.
export function commentsTick(t,s,timeline){
 if(timeline.axisKey!==axisKey||timeline.starts!==starts){
  axisKey=timeline.axisKey;starts=timeline.starts;total=timeline.total;axis=timeline.axis;
  axisMax=axis(0,0)===null?0:timeline.axisMax;render();
 }
 tape=t;sec=s;
 if(!held)stamp();
 const playing=timeline.live?playlistAt(t,s):null;
 if(playing!==lastNow){
  lastNow=playing;
  for(const e of list){e.button?.toggleAttribute('aria-current',e===playing);e.seg?.classList.toggle('current',e===playing)}
  if(playing?.set.group&&!playing.set.group.open)playing.set.group.open=true;
  $('nowTrack').hidden=!playing;
  if(playing){$('nowTrackTitle').textContent=playing.title;const a=discogsAnchor(playing);$('nowTrackBy').replaceChildren('ID by '+playing.by,...(a?[' · ',a]:[]));playing.button?.scrollIntoView({block:'nearest'})}
 }
 // Comments float up on screen as the tape reaches them and stay for FEED_SECONDS.
 const due=timeline.live?comments.filter(c=>c.tape===t&&s>=c.sec-.5&&s-c.sec<FEED_SECONDS).sort((a,b)=>a.sec-b.sec).slice(-3):[];
 const key=due.map(c=>c.id).join();
 if(key===lastShown)return;lastShown=key;
 const feed=$('commentFeed');feed.hidden=!due.length;
 feed.replaceChildren(...due.map(c=>{
  const d=document.createElement('div'),who=document.createElement('strong'),text=document.createElement('span'),when=document.createElement('time');
  d.className='feed-item';who.textContent=c.name;text.textContent=c.body;when.textContent=format(starts.length?starts[c.tape]+c.sec:c.sec);
  d.append(when,who,text);d.classList.toggle('chat',!isId(c));if(isId(c)){const a=discogsAnchor({...c,title:c.body});if(a)d.append(a)}return d;
 }));
}
