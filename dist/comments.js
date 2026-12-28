// Timestamped comments, like the ones on a SoundCloud or Mixcloud track, so listeners
// can name tracks at the moment they hear them. Each comment is pinned to a tape and
// a second into that tape, the same clock that dist/tracklist.js uses.
// Comments are shared through /api/comments (media.mjs, stored in D1). Where that is
// unavailable, such as a local server or the preview, they are kept on this device.
import {tracks} from './tracklist.js';
import {sets} from './lineup.js';
import {track} from './track.js';
import {timeText,pinching,timeAt,nudge} from './zoom.js';
import {onePerMoment} from './overlap.js';
import {initMarks,applyTracks,startMark,stopMark,isMarked,moveDot,moved as done,adminKey,editTrack,clock,read} from './marks.js';
const API='/api/comments',LINKS='/api/links',LOCAL='ravesim-comments',NAME='ravesim-comment-name';
let comments=[],shared=true,starts=[],total=0,axis=()=>null,axisMax=0,axisKey='',tape=0,sec=0,lastShown=null,opts={};
const $=id=>document.getElementById(id);
const format=t=>{let s=Math.max(0,Math.floor(t+.051)),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(h?2:1,'0')+':'+String(s%60).padStart(2,'0')};
// Every time shown is the position on the whole night's timeline, never a tape and its own clock.
const where=c=>format((starts.length?starts[c.tape]:0)+c.sec);

function local(){try{return JSON.parse(localStorage.getItem(LOCAL)||'[]')}catch{return []}}
async function load(){
 try{
  const r=await fetch(API,{headers:{accept:'application/json'}});
  if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))throw 0;
  comments=(await r.json()).comments;shared=true;
 }catch{comments=local().map(c=>({...c,mine:true}));shared=false}
 render();
}
// extra holds what a track ID can be posted with: timed (at is a start time that was typed in), stop and url.
async function post(body,name,at,extra){
 const c={tape:at.tape,sec:Math.round(at.sec*10)/10,name,body,is_id:$('commentIsId').checked?1:0};
 if(shared){
  const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...c,...extra,isId:!!c.is_id,website:$('commentSite').value})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'The comment could not be posted. Try again.');
  comments.push(data.comment);render();return data.comment;
 }else{
  const {url,...times}=extra,saved={...c,...times,video:/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/.exec(url)?.[1],id:'l'+Date.now(),created_at:new Date().toISOString()};
  localStorage.setItem(LOCAL,JSON.stringify([...local(),saved]));comments.push({...saved,mine:true});
 }
 render();
}

const isId=c=>c.is_id!==0&&c.is_id!==false;
// Each identified track links to the video someone added for it, or else to a YouTube search for its name.
// A link is kept with the track ID comment that names the track (links-api.mjs).
const videoOf=e=>comments.find(c=>c.id===(e.comment??e.id))?.video;
function youtubeLink(e){
 const id=videoOf(e);
 if(id)return {href:'https://www.youtube.com/watch?v='+id,label:'YouTube ↗',exact:true};
 const q=String(e.title??e.body??'').replace(/\s+/g,' ').trim();
 return q?{href:'https://www.youtube.com/results?search_query='+encodeURIComponent(q),label:'Search YouTube ↗',exact:false}:null;
}
function youtubeAnchor(e){
 const d=youtubeLink(e);if(!d)return null;
 const a=document.createElement('a');a.href=d.href;a.target='_blank';a.rel='noopener noreferrer';a.className='yt'+(d.exact?'':' search');a.textContent=d.label;
 if(d.exact)a.dataset.track=String(e.title??e.body);
 a.title=d.exact?'Play this track on YouTube':'Search YouTube for this track';return a;
}
// The field for adding a track's video. There is one form, which moves to the row it is opened on. Anyone can add a
// link where there is none, and change or remove one with Edit.
let linking=null;
const canLink=e=>shared&&Number.isInteger(e.comment)&&!videoOf(e);
function linkButton(e){
 if(!canLink(e))return null;
 const b=document.createElement('button');b.type='button';b.className='name-it add-link';b.textContent='Add link';
 b.title='Add the YouTube link for this track';
 b.setAttribute('aria-label',b.textContent+': '+e.title);b.onclick=()=>openLink(e);return b;
}
function openLink(e){
 const same=linking===e.comment&&!$('playlistPanel').hidden;closeLink();if(same)return;
 if($('playlistPanel').hidden)$('playlistBtn').click();
 linking=e.comment;$('linkUrl').value='';
 $('linkUrl').setAttribute('aria-label','YouTube link for '+e.title);
 e.set.group.open=true;e.row.append($('linkForm'));$('linkForm').hidden=false;
 $('linkUrl').focus({preventScroll:true});e.row.scrollIntoView({block:'nearest'});
}
function closeLink(){linking=null;$('linkForm').hidden=true;$('linkError').textContent=''}
async function sendLink(body){
 const id=linking;
 $('linkSave').disabled=true;$('linkError').textContent='';
 try{
  const r=await fetch(LINKS,{method:'POST',headers:{accept:'application/json','content-type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);
  const data=await r?.json().catch(()=>null),c=comments.find(c=>c.id===id);
  // Someone else got there first: show their link.
  if(r?.status===409&&c&&data?.video){c.video=data.video;closeLink();render();opts.toast?.(data.error);return}
  if(!r?.ok||!data)throw new Error(data?.error||'That did not go through. Check your connection and try again.');
  if(c)c.video=data.video??null;
  if(linking===id)closeLink();
  render();
  track('youtube_link_add');
  opts.toast?.(data.title?'Link added: '+data.title:'Link added');
 }catch(err){$('linkError').textContent=err.message;$('linkForm').scrollIntoView({block:'nearest'})}
 finally{$('linkSave').disabled=false}
}
// Anyone can delete a track ID that is wrong or that repeats another, once they have said they are sure. The site only
// hides it, so Undo brings it back whole.
async function changeId(method,query,body){
 const r=await fetch(API+query,{method,headers:{accept:'application/json','x-map-key':adminKey()??'',...(body&&{'content-type':'application/json'})},...(body&&{body:JSON.stringify(body)})}).catch(()=>null);
 const data=await r?.json().catch(()=>null);
 if(!r?.ok||!data)throw new Error(data?.error||'That did not go through. Check your connection and try again.');
}
function deleteButton(c){
 if(!c||!shared||!isId(c)||!Number.isInteger(c.id))return null;
 const b=document.createElement('button');b.type='button';b.className='name-it delete-id';b.textContent='Delete';
 b.title='Delete this track ID';b.setAttribute('aria-label','Delete track ID: '+c.body+', by '+c.name+' at '+where(c));
 b.onclick=()=>{
  const ask=document.createElement('span'),yes=b.cloneNode(true),no=document.createElement('button');
  ask.className='sure';ask.setAttribute('role','group');ask.setAttribute('aria-label','Delete '+c.body+'?');yes.textContent='Yes, delete';
  no.type='button';no.className='name-it';no.textContent='Cancel';
  no.onclick=()=>{ask.replaceWith(b);b.focus()};yes.onclick=()=>remove(yes);
  ask.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();no.onclick()}};
  ask.append('Are you sure? ',yes,no);b.replaceWith(ask);no.focus();
 };
 const remove=async b=>{
  b.disabled=true;
  try{
   await changeId('DELETE','?id='+c.id);
   comments=comments.filter(x=>x.id!==c.id);render();
   done('Deleted: '+c.body,async()=>{
    try{await changeId('POST','',{restore:c.id});if(!comments.some(x=>x.id===c.id))comments.push(c);render();done('Put back.')}catch(err){done(err.message)}
   });
  }catch(err){b.disabled=false;done(err.message)}
 };
 return b;
}
function sorted(){return [...comments].sort((a,b)=>a.tape-b.tape||a.sec-b.sec)}
function line(c,withWhen=true){
 const b=document.createElement('button');b.type='button';b.className='comment-item';
 const when=document.createElement('time'),who=document.createElement('strong'),text=document.createElement('span');
 when.textContent=where(c);
 who.textContent=c.name;text.textContent=c.body;
 b.append(when,who,text);b.onclick=()=>opts.jump?.(c.tape,c.sec);
 return b;
}
// The playlist: every track found in the tape audio (dist/tracklist.js), each with a
// start and an end like a chapter on a YouTube concert video. A track ID comment names
// the track it falls in. Tracks with no ID stay in the list, marked, so anyone can name
// them. Starts and ends found in the audio are estimates and marked with ~.
const FEED_SECONDS=10;
let list=[],lastNow;
const keyOf=c=>Number.isInteger(c.id)?'c'+c.id:undefined;
const sure={mark:'marked by hand',id:'placed by a track ID',idonly:'placed by a track ID, with no change heard in the audio',set:'a set change',tape:'a break in the footage',strong:'estimated, clear change in the audio',weak:'estimated, smaller change in the audio'};
const estimate=k=>k==='strong'||k==='weak'||k==='idonly';
function buildPlaylist(){
 list=tracks.flatMap((tape,k)=>tape.map((t,j)=>{
  const next=tape[j+1];
  return {key:'t'+k+'-'+t.sec,tape:k,sec:t.sec,end:t.end,mix:t.mix||0,number:t.number,start:t.start,stop:next?next.start:'tape',hint:t.hint,title:'Unknown track',known:false,by:''};
 }));
 // A dot dragged to a track's start names that track, whatever the audio says.
 const ids=comments.filter(isId).sort((a,b)=>a.sec-b.sec),placed=new Set();
 for(const c of ids){
  const e=list.find(e=>{const m=startMark(e.key);return !e.known&&m&&m.tape===c.tape&&Math.abs(m.sec-c.sec)<.06});
  if(e){Object.assign(e,{title:c.body,known:true,by:c.name,comment:c.id,idAt:Math.min(c.sec,e.sec)});placed.add(c)}
 }
 const inOrder=()=>list.sort((a,b)=>a.tape-b.tape||a.sec-b.sec);
 for(const c of placed){const e=list.find(e=>e.comment===c.id);e.idStop=idTimes(c).idStop}
 // An ID posted with its start names the unnamed track that starts closest by, or else starts a track of its own there.
 // It leaves alone any track that an older ID names.
 const taken=(e,c)=>ids.some(x=>!x.timed&&!placed.has(x)&&(!c||x.id<c.id)&&x.tape===e.tape&&list.findLast(y=>y.tape===x.tape&&y.sec<=x.sec+3&&x.sec<y.end)===e);
 for(const c of ids){
  if(placed.has(c)||!c.timed||startMark(keyOf(c)))continue;
  const free=e=>!e.known&&!taken(e,c),gap=e=>{
   const p=list[list.indexOf(e)-1],moved=startMark(e.key)?.sec??(p&&p.tape===e.tape?p.idStop??stopMark(p.key)?.sec:undefined)??e.sec;
   return Math.min(Math.abs(e.sec-c.sec),Math.abs(moved-c.sec));
  };
  let e=list.filter(e=>e.tape===c.tape&&free(e)).reduce((a,b)=>a&&gap(a)<=gap(b)?a:b,null);
  const named={title:c.body,known:true,by:c.name,comment:c.id,idAt:c.sec,...idTimes(c)};
  if(e&&gap(e)<=NEAR)Object.assign(e,named);
  else{
   const around=list.findLast(e=>e.tape===c.tape&&e.sec<=c.sec&&c.sec<e.end);
   if(!around||!free(around))continue;
   e={...around,...named,key:keyOf(c),sec:c.sec,mix:0,number:undefined};around.end=c.sec;around.stop='idonly';list.push(e);
  }
  placed.add(c);inOrder();claim(e,x=>!x.known&&!taken(x));
 }
 // Each other ID names the latest track that starts at or before it (a few seconds' leeway,
 // since people name a track just as it comes in). The first ID for a track wins.
 for(const c of ids){
  if(placed.has(c))continue;
  const e=list.findLast(e=>e.tape===c.tape&&e.sec<=c.sec+3&&c.sec<e.end);
  const named={title:c.body,known:true,by:c.name,comment:c.id,idAt:c.sec,...idTimes(c)},own=keyOf(c)&&startMark(keyOf(c));
  if(e&&!own&&!e.known)Object.assign(e,named);
  // A second ID well inside a named track splits it there: the audio missed a change.
  else if(e&&(own||c.sec-e.idAt>=20&&!(c.sec<e.idStop-NEAR))){const n={...e,...named,key:keyOf(c),sec:c.sec,mix:0,start:'idonly',number:undefined};e.end=c.sec;e.stop='idonly';list.push(n)}
  // Any other ID for a named track is a repeat, listed under it so that it can be deleted.
  else if(e)(e.repeats??=[]).push(c);
  else list.push({key:keyOf(c),tape:c.tape,sec:c.sec,end:c.sec+60,mix:0,start:'id',stop:'weak',title:c.body,known:true,by:c.name,comment:c.id,idAt:c.sec,...idTimes(c)});
 }
 inOrder();
 for(const e of [...list])if(e.known&&list.includes(e))claim(e,x=>!x.known);
 applyTracks(list);inOrder();
 for(const e of list)e.set=setOf(e.tape,e.sec+(e.mix||0));
 list=onePerMoment(list);
}
// The times a track ID was posted with, for the track it names. Unnamed tracks heard inside that stretch are part of it.
const NEAR=45;
const idTimes=c=>({idStart:c.timed?c.sec:undefined,idStop:c.stop>c.sec?c.stop:undefined});
function claim(e,isFree){
 const mark=find=>{const m=find(e.key);return m?.tape===e.tape?m.sec:undefined},start=mark(startMark)??e.idStart,stop=mark(stopMark)??e.idStop;
 if(start===undefined&&stop===undefined)return;
 const from=start??e.sec,to=stop??e.end,inside=list.filter(x=>x!==e&&x.tape===e.tape&&x.sec>=from-1&&x.end<=to+15&&isFree(x)&&!isMarked(x.key));
 for(const x of inside){e.end=Math.max(e.end,x.end);if(x.sec<e.sec){e.sec=x.sec;e.mix=x.mix}}
 list=list.filter(x=>!inside.includes(x));
}
function setOf(t,s){return sets.findLast(x=>t>x.tape||(t===x.tape&&s>=x.sec))??sets[0]}
export function playlistAt(t,s){
 // Exactly from the track's start to its end, as drawn on the timeline. Where two overlap, the later one shows.
 // A track whose end was marked by hand keeps its place until then, whatever is estimated to start inside it.
 // The .05 is for a jump to a start, which can land a hair before it.
 const on=list.filter(e=>e.tape===t&&s>=e.sec-.05&&s<e.end-.05),last=on.at(-1);
 return (last&&estimate(last.start)&&on.findLast(e=>e.stop==='mark'))||last||null;
}
// While the playhead is being dragged, the box shows the track under it rather than the one still heard.
let dragged=null;
export function scrubbing(at){dragged=at;if(lastTimeline)showPlaying()}
let lastTimeline=null;
function showPlaying(){
 let t=tape,s=sec;
 if(dragged!==null&&starts.length){t=Math.max(0,starts.findLastIndex(x=>x<=dragged));s=dragged-starts[t]}
 const playing=lastTimeline.live?playlistAt(t,s):null;
 if(playing===lastNow)return;
 lastNow=playing;
 for(const e of list){e.button?.toggleAttribute('aria-current',e===playing);e.seg?.classList.toggle('current',e===playing)}
 if(playing?.set.group&&!playing.set.group.open)playing.set.group.open=true;
 $('nowTrack').hidden=!playing;
 $('nowTrack').classList.toggle('unknown',!!playing&&!playing.known);
 if(playing?.known){$('nowTrackTitle').textContent=playing.title;$('nowTrackBy').replaceChildren('ID by '+playing.by,...[youtubeAnchor(playing),linkButton(playing),editButton(playing)].filter(Boolean).flatMap(x=>[' · ',x]),...[clashLine(playing)].filter(Boolean))}
 else if(playing){
  const ask=document.createElement('button');ask.type='button';ask.className='name-it';ask.textContent='Know it? Name it';ask.onclick=()=>nameTrack(playing);
  $('nowTrackTitle').textContent='Track '+(playing.number??'')+' · ID needed';$('nowTrackBy').replaceChildren(span(playing)+' · ',ask);
 }
 playing?.button?.scrollIntoView({block:'nearest'});
}
// The previous and next buttons, for tracks and for DJ sets. Like a music player, previous
// goes back to the start of the current track or set first, and to the one before when
// pressed within RESTART seconds.
const RESTART=3;
function skip(items,cue,step){
 const at=e=>starts[e.tape]+cue(e),now=starts[tape]+sec;
 return step>0?items.find(e=>at(e)>now+.5&&at(e)<total):items.findLast(e=>at(e)<now-RESTART);
}
function skipTo(e,at,step,kind){
 if(e)opts.jump?.(e.tape,at+.05); // a hair past the start, so it never lands on the last frame before it
 else if(step>0)opts.toast?.('This is the last '+kind+' of the night');
 else opts.jump?.(0,0);
}
function skipTrack(step){
 if(!starts.length)return;
 // A mixed-in track is entered halfway through the mix, where the player starts naming it.
 const cue=e=>e.sec+(e.mix||0)/2,e=skip(list,cue,step);
 if(e)track('track_select',{set_name:e.set.name,identified:e.known?'yes':'no',method:step>0?'next':'previous'});
 skipTo(e,e&&cue(e),step,'track');
}
// Steps between the DJs and UltraSonic, not the moments before the first set.
const djSets=sets.filter(s=>!s.intro);
function skipSet(step){
 if(!starts.length)return;
 const e=skip(djSets,s=>s.sec,step);
 if(e)track('set_select',{set_name:e.name,method:step>0?'next':'previous'});
 skipTo(e,e?.sec,step,'set');
}
const span=e=>{const a=starts.length?starts[e.tape]:0;return (estimate(e.start)?'~':'')+format(a+e.sec)+' – '+(estimate(e.stop)?'~':'')+format(a+e.end)};
// What to say about a named track that runs into another one. It stays up until someone changes either track's times.
const clashText=e=>(e?.clashes??[]).map(c=>'Overlaps '+c.with.title+' from '+format(starts[e.tape]+c.from)+' to '+format(starts[e.tape]+c.to)).join('. ');
const clashLine=e=>{const text=clashText(e);if(!text)return null;const p=document.createElement('span');p.className='clash-note';p.textContent='⚠ '+text;return p};
// After a save: names both tracks, or nothing when there is no clash.
function clashNow(id,key){
 const e=list.find(e=>id!=null&&e.comment===id)??list.find(e=>e.known&&e.key===key),text=starts.length?clashText(e):'';
 return text&&'⚠ '+e.title+' '+text[0].toLowerCase()+text.slice(1)+'. Only one can play at a time, so change the times of one.';
}
const dur=e=>{const s=Math.round(e.end-e.sec);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const how=e=>'Start: '+sure[e.start]+'. End: '+(e.stop==='tape'?'a break in the footage':sure[e.stop])+'.'+(e.mix?' Mixed in over '+Math.round(e.mix)+' s.':'');
// Pins the comment bar to a track with no ID so the next comment names it.
function nameTrack(e){
 closeEdit();
 track('name_track_start',{set_name:e.set.name});
 opts.jump?.(e.tape,e.sec+(e.mix||0)+1);
 held={tape:e.tape,sec:e.sec+(e.mix||0)+1};
 $('commentIsId').checked=true;switchKind();clearTimes();fillTimes(e);firstField().focus();
 if(innerWidth<=800)$('closePlaylist').click();
}
const showTimes=()=>{const on=$('commentIsId').checked;$('idTimes').hidden=!on;$('commentForm').classList.toggle('naming',on)};
// Tracks grouped under each DJ's set, as collapsible lists. The set heading jumps to
// the set; each track jumps to its start.
function renderPlaylist(){
 const box=$('playlist');if(!box)return;
 const typing=document.activeElement===$('linkUrl');let form=null;
 box.after($('linkForm')); // out of the way while the rows are replaced
 $('playlistEmpty').hidden=!!list.length;
 let n=0;
 box.replaceChildren(...sets.map((set,k)=>{
  const items=list.filter(e=>e.set===set),next=sets[k+1];
  const group=document.createElement('details');group.className='set-group';group.open=items.some(e=>e.known);set.group=group;
  const head=document.createElement('summary'),when=document.createElement('time'),name=document.createElement('strong'),info=document.createElement('small'),go=document.createElement('button');
  when.textContent=starts.length?format(starts[set.tape]+set.sec)+(set.end?' – '+format(starts[set.end.tape]+set.end.sec):next?' – '+format(starts[next.tape]+next.sec):''):'';
  const named=items.filter(e=>e.known).length;
  name.textContent=set.name;info.textContent=set.intro?set.detail:set.detail+' · '+items.length+' track'+(items.length===1?'':'s')+', '+(named?named+' named':'none named yet');
  go.type='button';go.className='set-jump';go.textContent=set.intro?'▶ Play':'▶ Play set';go.title=set.intro?'Jump to '+set.name:'Jump to the start of '+set.name+'’s set';
  go.onclick=ev=>{ev.preventDefault();ev.stopPropagation();track('set_select',{set_name:set.name});opts.jump?.(set.tape,set.sec);if(innerWidth<=800)$('closePlaylist').click()};
  head.append(when,name,go,info);group.append(head);
  for(const e of items){
   const row=document.createElement('div');row.className='playlist-row';e.row=row;
   const b=document.createElement('button');b.type='button';b.className='playlist-item';
   const num=document.createElement('b'),t=document.createElement('time'),title=document.createElement('strong'),by=document.createElement('small');
   row.classList.toggle('unknown',!e.known);
   num.textContent=String(++n).padStart(2,'0');t.textContent=span(e)+' · '+dur(e);t.title=how(e);
   title.textContent=e.title;row.classList.toggle('clash',!!e.clashes?.length);
   by.textContent=[e.known?'ID by '+e.by:e.hint,e.mix?'mixed in':''].filter(Boolean).join(' · ');
   b.append(num,t,title,by);b.onclick=()=>{track('track_select',{set_name:e.set.name,identified:e.known?'yes':'no'});opts.jump?.(e.tape,e.sec);if(innerWidth<=800)$('closePlaylist').click()};e.button=b;
   row.append(b);
   const warn=clashLine(e);if(warn){warn.classList.add('row-links');row.append(warn)}
   if(e.known){const links=document.createElement('span');links.className='row-links';links.append(...[youtubeAnchor(e),linkButton(e),editButton(e),deleteButton(comments.find(c=>c.id===e.comment))].filter(Boolean));row.append(links);
   for(const c of e.repeats??[]){
    const also=document.createElement('div'),text=document.createElement('span');also.className='row-links repeat-id';text.textContent='Also named: '+c.body+' · ID by '+c.name+' at '+where(c);
    also.append(...[text,deleteButton(c)].filter(Boolean));row.append(also);
   }
   if(linking!==null&&e.comment===linking)form=row}
   else{const ask=document.createElement('button');ask.type='button';ask.className='name-it';ask.textContent='Name it';ask.title='Know this track? Add its name';ask.onclick=()=>nameTrack(e);row.append(ask)}
   group.append(row);
  }
  return group;
 }));
 // Keep a half-typed link when the list is drawn again.
 if(form){form.append($('linkForm'));form.closest('details').open=true;if(typing)$('linkUrl').focus({preventScroll:true})}
 else closeLink();
 lastNow=undefined;
}
// The timeline split into tracks, like chapters on a YouTube concert video. Each bar runs
// the whole length of a track. Bars alternate between two lanes so a mix, where the next
// track starts before the last one ends, shows as an overlap. Named tracks are bright;
// tracks still waiting for an ID are striped.
function renderSegments(){
 const bar=$('trackSegments');if(!bar)return;
 bar.replaceChildren();bar.hidden=!axisMax;if(!axisMax)return;
 let lane=0,lastTape=-1;
 for(const e of list){
  if(e.tape!==lastTape){lane=0;lastTape=e.tape}
  const a=axis(e.tape,e.sec),b=axis(e.tape,e.end);
  lane^=1;if(a===null||b===null)continue;
  const seg=document.createElement('span');seg.className='track-seg lane'+lane+(e.known?'':' unknown')+(e.clashes?.length?' clash':'');
  seg.style.left=(100*a/axisMax)+'%';seg.style.width=100*(b-a)/axisMax+'%';
  e.seg=seg;bar.append(seg);
 }
}
// The track under the pointer, allowing a few pixels either side for short tracks.
function segmentAt(x,slack){
 let best=null,gap=Infinity;
 for(const e of list){
  const a=axis(e.tape,e.sec),b=axis(e.tape,e.end);if(a===null||b===null)continue;
  // Inside a mix, the track nearer its own middle wins.
  const d=x<a?a-x:x>b?x-b:-Math.min(x-a,b-x);if(d<gap){gap=d;best=e}
 }
 return gap<=slack?best:null;
}
// Which track a dot dropped at this moment starts: its own, or a track with no name yet that starts close by. Failing both,
// the track ID starts a track of its own there, so no other ID loses its track.
function trackFor(c,to){
 const own=list.find(e=>e.comment===c.id),row=list.filter(e=>e.tape===to.tape&&e.key&&e!==own),free=row.filter(e=>!e.known),gap=e=>Math.abs(e.sec-to.sec);
 const near=free.reduce((a,b)=>a&&gap(a)<=gap(b)?a:b,null),before=own&&row.findLast(e=>e.sec<own.sec);
 if(own?.key&&own.tape===to.tape&&to.sec>(before?before.sec:-1)&&to.sec<own.end-1&&!(near&&gap(near)<10&&gap(near)<gap(own)))return own.key;
 return near&&gap(near)<=45?near.key:keyOf(c);
}
// Drag a track ID's dot to where the track starts. Holding it at either end of a zoomed timeline moves the timeline along.
function draggable(m,c){
 let x0=0,x=0,timer=0;
 const tip=$('segmentTip'),night=()=>Math.min(Math.max(timeAt(x),0),axisMax-.1);
 const follow=()=>{
  nudge(x);const t=night(),w=$('scrub').getBoundingClientRect();
  m.style.left=100*t/axisMax+'%';tip.hidden=false;tip.textContent=c.body+' · starts at '+timeText(t);
  tip.style.left=Math.min(Math.max(x-w.left,90),w.width-90)+'px';
 };
 const stop=()=>{clearInterval(timer);timer=0;m.classList.remove('dragging');tip.hidden=true};
 m.classList.add('movable');m.title+=' · drag to where the track starts';
 m.onpointerdown=e=>{if(e.button)return;e.stopPropagation();x0=x=e.clientX;m.dragged=false;m.setPointerCapture(e.pointerId)};
 m.onpointermove=e=>{
  if(!m.hasPointerCapture(e.pointerId))return;
  e.stopPropagation();x=e.clientX;
  if(!m.dragged&&Math.abs(x-x0)<4)return;
  if(!m.dragged){m.dragged=true;m.classList.add('dragging');timer=setInterval(follow,30)}
  follow();
 };
 m.onpointerup=e=>{
  if(!timer)return;
  e.stopPropagation();follow();const t=night();stop();
  const tape=Math.max(0,starts.findLastIndex(s=>s<=t)),to={tape,sec:Math.round((t-starts[tape])*10)/10};
  moveDot(c,trackFor(c,to),to);
 };
 m.onpointercancel=()=>{if(timer){stop();render()}};
}
function render(){
 buildPlaylist();renderPlaylist();renderSegments();
 const list=$('commentList'),marks=$('commentMarks');if(!list||!marks)return;
 list.replaceChildren(...sorted().flatMap(c=>[line(c),deleteButton(c)].filter(Boolean)));
 $('commentTotal').textContent=comments.length?String(comments.length):'';
 $('commentEmpty').hidden=!!comments.length;
 $('commentNote').textContent=shared?'Comments are public. Anyone visiting the site can read them.':'Shared comments are unavailable here, so comments are saved on this device only.';
 marks.replaceChildren();
 if(axisMax)for(const c of comments){
  const at=axis(c.tape,c.sec);if(at===null)continue;
  const m=document.createElement('button');m.type='button';m.className='comment-mark';
  m.style.left=(100*at/axisMax)+'%';
  m.title=format(starts[c.tape]+c.sec)+' · '+c.name+': '+c.body;m.setAttribute('aria-label','Comment at '+m.title);
  m.onclick=()=>{if(!m.dragged)opts.jump?.(c.tape,c.sec)};marks.append(m);
  if(isId(c)&&keyOf(c))draggable(m,c);
 }
 marks.hidden=!axisMax;
}

// The comment bar sits under the timeline and always shows the current moment. Once
// someone starts typing, the moment is held so the comment lands where they heard it.
let held=null;
function stamp(){
 const at=held||{tape,sec},start=$('commentIsId').checked?read($('idStart').value):null;
 $('commentAt').textContent=start!==null&&start<axisMax?clock(start):timeText((starts[at.tape]??0)+at.sec);
}
// The start, end and link fields for a track ID. All three can be left empty; the ID is then pinned where it was typed.
function clearTimes(){for(const id of ['idStart','idEnd','idLink'])$(id).value='';filled=null}
// Naming a track that has no name yet starts from the times it has on the timeline. Left as they are, they are not sent
// as times someone gave, so estimates stay marked as estimates; `at` is then where the ID goes to name that track.
// A start that a neighbour's marked end has moved is sent, because the audio alone would put the ID on the neighbour.
let filled=null;
const asFilled=id=>!!filled&&$(id).value.trim()===filled[id];
function fillTimes(e){
 if(editing||!$('commentIsId').checked||['idStart','idEnd'].some(id=>$(id).value.trim()&&!asFilled(id)))return;
 filled=null;
 if(e&&!e.known&&starts.length){
  const heard=Number(/^t\d-(.+)$/.exec(e.key)?.[1]??e.sec);
  filled={idStart:clock(starts[e.tape]+e.sec),idEnd:clock(starts[e.tape]+e.end),at:{tape:e.tape,sec:e.sec},moved:Math.abs(e.sec-heard)>2};
 }
 for(const id of ['idStart','idEnd'])$(id).value=filled?.[id]??'';
 stamp();
}
const wrong=(id,text)=>{throw Object.assign(new Error(text),{field:$(id)})};
function readField(id){
 const text=$(id).value.trim(),t=text?read(text):null;
 if(text&&(t===null||t>=axisMax+1))wrong(id,'Write the '+(id==='idStart'?'start':'end')+' time like 1:02:03.');
 return t;
}
// Editing a named track uses the same form, filled in with what is there. Only what was changed is saved, and anyone's
// edit shows at once.
let editing=null;
function editButton(e){
 if(!shared||!e.known||!e.key||!Number.isInteger(e.comment))return null;
 const b=document.createElement('button');b.type='button';b.className='name-it';b.textContent='Edit';
 b.title='Change this track’s name, times or link';b.setAttribute('aria-label','Edit '+e.title);b.onclick=()=>openEdit(e);return b;
}
function splitName(text){
 const m=/^(.*?\S)\s+[-–—]\s+(.+)$/.exec(text),rest=m?m[2]:text,mix=/^(.*\S)\s*\(([^()]*)\)$/.exec(rest);
 return [m?m[1]:'',mix?mix[1]:rest,mix?mix[2]:''];
}
function editMode(on){
 $('commentForm').classList.toggle('editing',on);
 $('editLabel').hidden=$('editCancel').hidden=!on;$('commentSend').textContent=on?'Save':'Post';
}
function openEdit(e){
 if(document.body.classList.contains('marking'))$('markClose').click();
 const wasId=editing?editing.wasId:$('commentIsId').checked,video=videoOf(e);
 clearText();$('commentError').textContent='';$('commentIsId').checked=true;switchKind();
 splitName(e.title).forEach((text,k)=>{$(NAMES[k]).value=text});
 $('idStart').value=clock(starts[e.tape]+e.sec);$('idEnd').value=clock(starts[e.tape]+e.end);$('idLink').value=video?'https://youtu.be/'+video:'';
 editing={id:e.comment,key:e.key,tape:e.tape,title:e.title,wasId,was:Object.fromEntries([...NAMES,'idStart','idEnd','idLink'].map(id=>[id,$(id).value]))};
 $('editLabel').textContent='Editing '+e.title;editMode(true);
 if(innerWidth<=800&&!$('playlistPanel').hidden)$('closePlaylist').click();
 $('commentForm').dispatchEvent(new Event('editing'));
 if(innerWidth>800)$('idArtist').focus();
}
function closeEdit(){
 if(!editing)return;
 const {wasId}=editing;editing=null;editMode(false);clearText();$('commentError').textContent='';
 $('commentIsId').checked=wasId;showTimes();release();$('commentForm').dispatchEvent(new Event('posted'));
}
// What was changed, as the site stores it.
function readEdit(){
 const {was,tape}=editing,differs=id=>$(id).value.trim()!==was[id],change={},from=starts[tape],last=starts[tape+1]??axisMax;
 if(!typed())wrong('idArtist','Add the artist or the title first.');
 if(NAMES.some(differs))change.body=typed();
 const start=readField('idStart'),end=readField('idEnd');
 if(start===null)wrong('idStart','Add the start time.');
 if(end===null)wrong('idEnd','Add the end time.');
 if(end<=start)wrong('idEnd','The end time has to come after the start time.');
 for(const [id,t,name] of [['idStart',start,'start'],['idEnd',end,'stop']]){
  if(!differs(id))continue;
  if(t<Math.floor(from)||t>last+.05)wrong(id,'This track is in the footage from '+clock(from)+' to '+clock(last)+'. The footage breaks there.');
  change[name]={tape,sec:Math.round(Math.max(0,t-from)*10)/10};
 }
 if(differs('idLink'))change.url=$('idLink').value.trim();
 return change;
}
async function saveEdit(){
 let change;
 try{change=readEdit()}catch(err){$('commentError').textContent=err.message;err.field?.focus();return}
 if(!Object.keys(change).length){closeEdit();return}
 const {id,key}=editing,btn=$('commentSend');btn.disabled=true;$('commentError').textContent='';
 try{
  const undo=await editTrack(id,key,change,$('commentName').value.trim());
  track('track_edit');closeEdit();done(clashNow(id,key)||'Saved: '+(comments.find(c=>c.id===id)?.body??''),undo);
 }catch(err){$('commentError').textContent=err.message}
 btn.disabled=false;
}
// Reads the fields: where the ID goes, and what is posted with it. Throws what is wrong, with the field to go to.
function readTimes(at){
 const start=readField('idStart'),end=readField('idEnd'),url=$('idLink').value.trim();
 const given=start!==null&&(!asFilled('idStart')||filled.moved);
 if(filled&&!given)at=filled.at;
 if(given){const k=Math.max(0,starts.findLastIndex(s=>Math.floor(s)<=start));at={tape:k,sec:Math.round(Math.max(0,start-starts[k])*10)/10}}
 if(end!==null&&(given||!asFilled('idEnd'))){
  const from=starts[at.tape]+at.sec,last=starts[at.tape+1]??axisMax;
  if(end<=from)wrong(start===null?'idStart':'idEnd',start===null?'Add the start time too, because the end is before '+clock(from)+'.':'The end time has to come after the start time.');
  if(end>last+1)wrong('idEnd','The footage breaks at '+clock(last)+', so the track ends there at the latest.');
  end>last&&($('idEnd').value=clock(last));
  return {at,extra:{timed:given,stop:Math.round((Math.min(end,last)-starts[at.tape])*10)/10,url}};
 }
 return {at,extra:{timed:given,url}};
}
// Someone already named this track. What was sent with the new ID goes to the track itself: times, and the link if it
// has none.
async function passOn(c,e){
 const said=[],at=sec=>({tape:c.tape,sec});
 if(c.timed||c.stop!=null){
  await editTrack(null,e.key,{...(c.timed&&{start:at(c.sec)}),...(c.stop!=null&&{stop:at(c.stop)})},c.name);
  said.push('Your times are saved.');
 }
 const named=comments.find(x=>x.id===e.comment);
 if(c.video&&named&&!named.video){
  const r=await fetch(LINKS,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({track:named.id,url:'https://youtu.be/'+c.video})}),data=await r.json().catch(()=>null);
  if(r.ok&&data){named.video=data.video;render();said.push('Your link is added.')}
 }
 return ['That track already has an ID.',...said].join(' ');
}
// Moving the timeline by hand while a comment is being written moves the comment with it.
let moved=false;
export function repin(){moved=!!held}
function hold(){if(!held)held={tape,sec};stamp()}
function release(){held=null;stamp()}
// A track ID is typed as an artist, a title and a version or mix, and kept as one line: Artist - Title (Version).
// Any other comment has the one field.
const NAMES=['idArtist','idTitle','idMix'];
function typed(){
 if(!$('commentIsId').checked)return $('commentText').value.trim();
 const [artist,title,mix]=NAMES.map(id=>$(id).value.replace(/\s+/g,' ').trim()),named=[artist,title].filter(Boolean).join(' - ');
 return named&&mix?named+' ('+mix.replace(/^\((.*)\)$/,'$1')+')':named;
}
function clearText(){for(const id of ['commentText',...NAMES])$(id).value='';clearTimes();document.activeElement?.blur()}
// On a phone the one line stands for the form until it is tapped, and mobile.js then moves on to the artist.
const firstField=()=>$('commentIsId').checked&&$('idArtist').offsetParent?$('idArtist'):$('commentText');
// Changing between a track ID and a comment takes along what has been typed.
function switchKind(){
 const isTrack=$('commentIsId').checked,text=$('commentText');
 if(isTrack){if(text.value.trim()&&!NAMES.some(id=>$(id).value.trim())){$('idTitle').value=text.value.trim().slice(0,110)}text.value=''}
 else{$('commentIsId').checked=true;const was=typed();$('commentIsId').checked=false;if(!text.value.trim())text.value=was;for(const id of NAMES)$(id).value=''}
 showTimes();if(held)fillTimes(playlistAt(held.tape,held.sec));stamp();
}

export function initComments(options){
 opts=options;
 $('playlistBtn').onclick=()=>{const p=$('playlistPanel');p.hidden=!p.hidden;$('playlistBtn').setAttribute('aria-pressed',String(!p.hidden))};
 $('prevBtn').onclick=()=>skipTrack(-1);$('nextBtn').onclick=()=>skipTrack(1);
 $('prevSetBtn').onclick=()=>skipSet(-1);$('nextSetBtn').onclick=()=>skipSet(1);
 $('closePlaylist').onclick=()=>{$('playlistPanel').hidden=true;$('playlistBtn').setAttribute('aria-pressed','false')};
 const wrap=$('scrub').parentElement,tip=$('segmentTip');
 wrap.addEventListener('pointermove',ev=>{
  if(!axisMax){tip.hidden=true;return}
  const r=$('trackSegments').getBoundingClientRect(),w=$('scrub').getBoundingClientRect();
  const e=segmentAt((ev.clientX-r.left)/r.width*axisMax,4/r.width*axisMax);
  tip.hidden=!e;if(!e)return;
  tip.textContent=(e.known?e.title:'Unknown track · click to name it')+' · '+span(e)+' ('+dur(e)+')';tip.style.left=Math.min(Math.max(ev.clientX-w.left,90),w.width-90)+'px';
 });
 wrap.addEventListener('pointerleave',()=>{tip.hidden=true});
 // Clicking a striped (unknown) bar opens the comment bar to name it. The bars sit under
 // the slider, so this listens on the wrapper and only takes clicks on the bar strip.
 // A drag that happens to end on the strip only moves the playhead.
 let press=null;
 wrap.addEventListener('pointerdown',ev=>{press=[ev.clientX,ev.clientY]},true);
 wrap.addEventListener('click',ev=>{
  if(!axisMax||pinching()||document.body.classList.contains('marking')||(press&&Math.hypot(ev.clientX-press[0],ev.clientY-press[1])>4))return;
  const r=$('trackSegments').getBoundingClientRect();if(ev.clientY<r.top-3||ev.clientY>r.bottom+3)return;
  const e=segmentAt((ev.clientX-r.left)/r.width*axisMax,4/r.width*axisMax);
  if(e&&!e.known){ev.preventDefault();nameTrack(e)}
 });
 $('commentName').value=localStorage.getItem(NAME)||'';
 initMarks({starts:()=>starts,total:()=>axisMax,tracks:()=>list,comment:id=>comments.find(c=>c.id===id),reload:load,clash:clashNow,current:()=>playlistAt(tape,sec),now:()=>starts[tape]+sec,
  go:t=>{const k=Math.max(0,starts.findLastIndex(s=>s<=t));opts.jump?.(k,t-starts[k])},
  changed:()=>{render();opts.setsMoved?.()}});
 $('commentIsId').checked=localStorage.getItem(NAME+'-id')!=='0';
 $('commentIsId').onchange=()=>{localStorage.setItem(NAME+'-id',$('commentIsId').checked?'1':'0');switchKind()};
 showTimes();
 for(const [button,id] of [['idStartNow','idStart'],['idEndNow','idEnd']])$(button).onclick=()=>{$(id).value=clock(starts[tape]+sec);$('commentError').textContent='';stamp()};
 $('idStart').oninput=stamp;
 for(const id of ['idStart','idEnd'])$(id).onchange=()=>{const t=read($(id).value);if(t!==null)$(id).value=clock(t)};
 for(const id of ['commentText',...NAMES]){
  $(id).addEventListener('focus',()=>{const fresh=!held&&!typed();hold();if(fresh)fillTimes(playlistAt(held.tape,held.sec))});$(id).addEventListener('input',hold);
  $(id).addEventListener('blur',e=>{if(!NAMES.includes(e.relatedTarget?.id)&&!['commentText',...NAMES].some(id=>$(id).value.trim()))release()});
 }
 $('commentForm').onsubmit=async e=>{
  e.preventDefault();
  if(editing){saveEdit();return}
  const name=$('commentName').value.trim(),body=typed(),btn=$('commentSend');
  if(!body){$('commentError').textContent=$('commentIsId').checked?'Add the artist or the title first.':'Write a comment first.';firstField().focus();return}
  if(!name){$('commentError').textContent='Add your name so others know who named it.';$('commentName').focus();return}
  const isTrack=$('commentIsId').checked;let at=held||{tape,sec},extra={};
  try{if(isTrack)({at,extra}=readTimes(at))}catch(err){$('commentError').textContent=err.message;err.field?.focus();return}
  btn.disabled=true;$('commentError').textContent='';
  try{const c=await post(body,name,at,extra),e=c&&list.find(e=>e.repeats?.includes(c)&&e.key);
   let said=(isTrack?'Track ID':'Comment')+' added at '+where(at);
   if(e&&(c.timed||c.stop!=null||c.video))said=await passOn(c,e).catch(()=>'Your track ID was added, but not its times or link. Add them with Mark times and Add link.');
   if(c?.video)track('youtube_link_add');
   track('comment_submit',{comment_type:isTrack?'track_id':'comment',set_name:setOf(at.tape,at.sec).name});
   if(isTrack)track('track_id_submit',{set_name:setOf(at.tape,at.sec).name});
   localStorage.setItem(NAME,name);clearText();release();$('commentForm').dispatchEvent(new Event('posted'));
   const warn=isTrack&&c&&clashNow(e?.comment??c.id,e?.key);if(warn)done(said+(/[.]$/.test(said)?' ':'. ')+warn);else opts.toast?.(said)}
  catch(err){$('commentError').textContent=err.message}
  btn.disabled=false;
 };
 $('commentForm').addEventListener('keydown',e=>{if(e.key==='Escape'){if(editing)closeEdit();else{clearText();release()}}e.stopPropagation()});
 $('editCancel').onclick=closeEdit;
 $('linkForm').onsubmit=e=>{
  e.preventDefault();const url=$('linkUrl').value.trim();
  if(!url){$('linkError').textContent='Paste a YouTube link first.';$('linkUrl').focus();return}
  sendLink({track:linking,url,website:$('linkSite').value});
 };
 $('linkForm').addEventListener('keydown',e=>{if(e.key==='Escape')closeLink();e.stopPropagation()});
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
 if(moved){moved=false;if(held){held={tape,sec};fillTimes(playlistAt(tape,sec));stamp()}}
 if(!held)stamp();
 lastTimeline=timeline;showPlaying();
 // Comments float up on screen as the tape reaches them and stay for FEED_SECONDS. A track ID comes up at its
 // track's start and goes with its track, in step with the now playing box, whenever in the track it was posted.
 const now=playlistAt(t,s),at=c=>isId(c)?now?.comment===c.id?now.sec:Infinity:c.sec;
 const due=timeline.live?comments.filter(c=>c.tape===t&&s>=at(c)-.05&&s-at(c)<FEED_SECONDS).sort((a,b)=>at(a)-at(b)).slice(-3):[];
 const key=due.map(c=>c.id+'@'+at(c)).join();
 if(key===lastShown)return;lastShown=key;
 const feed=$('commentFeed');feed.hidden=!due.length;
 feed.replaceChildren(...due.map(c=>{
  const d=document.createElement('div'),who=document.createElement('strong'),text=document.createElement('span'),when=document.createElement('time');
  d.className='feed-item';who.textContent=c.name;text.textContent=c.body;when.textContent=format(starts.length?starts[c.tape]+at(c):at(c));
  d.append(when,who,text);d.classList.toggle('chat',!isId(c));if(isId(c)){const a=youtubeAnchor({...c,title:c.body});if(a)d.append(a)}return d;
 }));
}
