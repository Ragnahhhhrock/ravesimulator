// Timestamped comments, like the ones on a SoundCloud or Mixcloud track, so listeners
// can name tracks at the moment they hear them. Each comment is pinned to a tape and
// a second into that tape, the same clock that dist/tracklist.js uses.
// Comments are shared through /api/comments (media.mjs, stored in D1). Where that is
// unavailable, such as a local server or the preview, they are kept on this device.
import {tracks,trackName} from './tracklist.js';
const API='/api/comments',LOCAL='ravesim-comments',NAME='ravesim-comment-name';
let comments=[],shared=true,starts=[],total=0,nightAxis=false,tape=0,sec=0,lastShown=null,opts={};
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
// The playlist: every timestamped comment is treated as a track ID, joined by the
// tracks already named in tracklist.js. A track stays "now playing" until the next
// ID starts, for at most TRACK_MAX seconds, on the same tape.
const TRACK_MAX=420,FEED_SECONDS=10;
let list=[],lastNow;
function buildPlaylist(){
 const named=tracks.flatMap((tape,k)=>tape.filter(t=>(t.artist||t.title)&&!/ID needed/i.test(t.title||'')).map(t=>({tape:k,sec:t.sec,title:trackName(t),by:'tracklist'})));
 const ids=comments.filter(isId).map(c=>({tape:c.tape,sec:c.sec,title:c.body,by:c.name,discogs:c.discogs}));
 list=[...ids,...named].sort((a,b)=>a.tape-b.tape||a.sec-b.sec);
}
export function playlistAt(t,s){
 let now=null;
 for(const e of list){if(e.tape===t&&e.sec<=s+1)now=e;else if(e.tape>t||(e.tape===t&&e.sec>s+1))break}
 return now&&s-now.sec<TRACK_MAX?now:null;
}
function renderPlaylist(){
 const box=$('playlist');if(!box)return;
 $('playlistEmpty').hidden=!!list.length;
 box.replaceChildren(...list.map((e,k)=>{
  const row=document.createElement('div');row.className='playlist-row';
  const b=document.createElement('button');b.type='button';b.className='playlist-item';
  const n=document.createElement('b'),when=document.createElement('time'),title=document.createElement('strong'),by=document.createElement('small');
  n.textContent=String(k+1).padStart(2,'0');when.textContent=starts.length?format(starts[e.tape]+e.sec):where(e);
  title.textContent=e.title;by.textContent='Tape '+(e.tape+1)+' '+format(e.sec)+' · ID by '+e.by;
  b.append(n,when,title,by);b.onclick=()=>{opts.jump?.(e.tape,e.sec);if(innerWidth<=800)$('closePlaylist').click()};e.button=b;
  row.append(b);const a=discogsAnchor(e);if(a)row.append(a);return row;
 }));
 lastNow=undefined;
}
function render(){
 buildPlaylist();renderPlaylist();
 const list=$('commentList'),marks=$('commentMarks');if(!list||!marks)return;
 list.replaceChildren(...sorted().map(c=>line(c)));
 $('commentTotal').textContent=comments.length?String(comments.length):'';
 $('commentEmpty').hidden=!!comments.length;
 $('commentNote').textContent=shared?'Comments are public. Anyone visiting the site can read them.':'Shared comments are unavailable here, so comments are saved on this device only.';
 marks.replaceChildren();
 if(nightAxis&&total)for(const c of comments){
  const m=document.createElement('button');m.type='button';m.className='comment-mark';
  m.style.left=(100*(starts[c.tape]+c.sec)/total)+'%';
  m.title=format(starts[c.tape]+c.sec)+' · '+c.name+': '+c.body;m.setAttribute('aria-label','Comment at '+m.title);
  m.onclick=()=>opts.jump?.(c.tape,c.sec);marks.append(m);
 }
 marks.hidden=!nightAxis;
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
  try{await post(body,name,at);localStorage.setItem(NAME,name);$('commentText').value='';$('commentText').blur();release();opts.toast?.('Comment added at '+where(at))}
  catch(err){$('commentError').textContent=err.message}
  btn.disabled=false;
 };
 $('commentForm').addEventListener('keydown',e=>{if(e.key==='Escape'){$('commentText').value='';$('commentText').blur();release()}e.stopPropagation()});
 load();
}

// Called with the playback clock. Shows the newest comment from the last few seconds of
// the tape, the way comments pop up above a SoundCloud waveform.
export function commentsTick(t,s,timeline){
 const axis=timeline.nightAxis&&!!timeline.total;
 if(axis!==nightAxis||timeline.total!==total||timeline.starts!==starts){nightAxis=axis;total=timeline.total;starts=timeline.starts;render()}
 tape=t;sec=s;
 if(!held)stamp();
 const playing=timeline.live?playlistAt(t,s):null;
 if(playing!==lastNow){
  lastNow=playing;
  for(const e of list)e.button?.toggleAttribute('aria-current',e===playing);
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
