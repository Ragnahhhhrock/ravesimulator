// Timestamped comments, like the ones on a SoundCloud or Mixcloud track. Each is pinned to a tape and a second into it.
// Comments are shared through /api/comments (media.mjs, stored in D1). Where that is unavailable, such as a local server
// or the preview, they are kept on this device. They never touch the tracklist, which is fixed (tracklist.js); track IDs
// posted as comments before it was are left out.
import {track} from './track.js';
import {timeText} from './zoom.js';
import {format} from './playlist.js';
import {currentSet} from './lineup.js';
const API='/api/comments',LOCAL='ravesim-comments',NAME='ravesim-comment-name',FEED_SECONDS=10;
let comments=[],shared=true,starts=[],total=0,tape=0,sec=0,lastShown=null,opts={};
const $=id=>document.getElementById(id);
const where=c=>format((starts[c.tape]??0)+c.sec);
const plain=c=>c.is_id===0||c.is_id===false;

function local(){try{return JSON.parse(localStorage.getItem(LOCAL)||'[]')}catch{return []}}
async function load(){
 try{
  const r=await fetch(API,{headers:{accept:'application/json'}});
  if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))throw 0;
  comments=(await r.json()).comments.filter(plain);shared=true;
 }catch{comments=local().filter(plain);shared=false}
 render();
}
async function post(body,name,at){
 const c={tape:at.tape,sec:Math.round(at.sec*10)/10,name,body};
 if(shared){
  const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...c,isId:false,website:$('commentSite').value})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'The comment could not be posted. Try again.');
  comments.push(data.comment);
 }else{
  const saved={...c,is_id:0,id:'l'+Date.now(),created_at:new Date().toISOString()};
  localStorage.setItem(LOCAL,JSON.stringify([...local(),saved]));comments.push(saved);
 }
 render();
}
function line(c){
 const b=document.createElement('button');b.type='button';b.className='comment-item';
 const when=document.createElement('time'),who=document.createElement('strong'),text=document.createElement('span');
 when.textContent=where(c);who.textContent=c.name;text.textContent=c.body;
 b.append(when,who,text);b.onclick=()=>opts.jump?.(c.tape,c.sec);
 return b;
}
function render(){
 $('commentList').replaceChildren(...[...comments].sort((a,b)=>a.tape-b.tape||a.sec-b.sec).map(line));
 $('commentTotal').textContent=comments.length?String(comments.length):'';
 $('commentEmpty').hidden=!!comments.length;
 $('commentNote').textContent=shared?'Comments are public. Anyone visiting the site can read them.':'Shared comments are unavailable here, so comments are saved on this device only.';
 const marks=$('commentMarks');marks.hidden=!total;if(!total)return;
 marks.replaceChildren(...comments.map(c=>{
  const m=document.createElement('button');m.type='button';m.className='comment-mark';
  m.style.left=100*(starts[c.tape]+c.sec)/total+'%';
  m.title=where(c)+' · '+c.name+': '+c.body;m.setAttribute('aria-label','Comment at '+m.title);
  m.onclick=()=>opts.jump?.(c.tape,c.sec);return m;
 }));
}

// The comment bar sits under the timeline and always shows the current moment. Once
// someone starts typing, the moment is held so the comment lands where they heard it.
let held=null,moved=false;
function stamp(){const at=held||{tape,sec};$('commentAt').textContent=timeText((starts[at.tape]??0)+at.sec)}
// Moving the timeline by hand while a comment is being written moves the comment with it.
export function repin(){moved=!!held}
function hold(){if(!held)held={tape,sec};stamp()}
function release(){held=null;stamp()}
function clearText(){$('commentText').value='';document.activeElement?.blur()}

export function initComments(options){
 opts=options;
 $('commentName').value=localStorage.getItem(NAME)||'';
 const text=$('commentText');
 text.addEventListener('focus',hold);text.addEventListener('input',hold);
 text.addEventListener('blur',()=>{if(!text.value.trim())release()});
 $('commentForm').onsubmit=async e=>{
  e.preventDefault();
  const name=$('commentName').value.trim(),body=text.value.trim(),btn=$('commentSend'),error=$('commentError'),at=held||{tape,sec};
  if(!body){error.textContent='Write a comment first.';text.focus();return}
  if(!name){error.textContent='Add your name first.';$('commentName').focus();return}
  btn.disabled=true;error.textContent='';
  try{
   await post(body,name,at);
   track('comment_submit',{comment_type:'comment',set_name:currentSet(at.tape,at.sec).name});
   localStorage.setItem(NAME,name);clearText();release();$('commentForm').dispatchEvent(new Event('posted'));
   opts.toast?.('Comment added at '+where(at));
  }catch(err){error.textContent=err.message}
  btn.disabled=false;
 };
 $('commentForm').addEventListener('keydown',e=>{if(e.key==='Escape'){clearText();release()}e.stopPropagation()});
 load();
}

// Called with the playback clock. Comments float up on screen as the tape reaches them and stay for FEED_SECONDS.
export function commentsTick(t,s,timeline){
 if(timeline.starts!==starts){({starts,total}=timeline);render()}
 tape=t;sec=s;
 if(moved){moved=false;if(held)held={tape,sec}}
 stamp();
 const due=timeline.live?comments.filter(c=>c.tape===t&&s>=c.sec-.05&&s-c.sec<FEED_SECONDS).sort((a,b)=>a.sec-b.sec).slice(-3):[];
 const key=due.map(c=>c.id).join();
 if(key===lastShown)return;lastShown=key;
 const feed=$('commentFeed');feed.hidden=!due.length;
 feed.replaceChildren(...due.map(c=>{
  const d=document.createElement('div'),who=document.createElement('strong'),text=document.createElement('span'),when=document.createElement('time');
  d.className='feed-item chat';who.textContent=c.name;text.textContent=c.body;when.textContent=where(c);
  d.append(when,who,text);return d;
 }));
}
