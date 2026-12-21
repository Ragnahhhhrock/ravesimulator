// Timestamped comments, like the ones on a SoundCloud or Mixcloud track, so listeners
// can name tracks at the moment they hear them. Each comment is pinned to a tape and
// a second into that tape, the same clock that dist/tracklist.js uses.
// Comments are shared through /api/comments (media.mjs, stored in D1). Where that is
// unavailable, such as a local server or the preview, they are kept on this device.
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
 const c={tape:at.tape,sec:Math.round(at.sec*10)/10,name,body};
 if(shared){
  const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...c,website:$('commentSite').value})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(data.error||'The comment could not be posted. Try again.');
  comments.push(data.comment);
 }else{
  const saved={...c,id:'l'+Date.now(),created_at:new Date().toISOString()};
  localStorage.setItem(LOCAL,JSON.stringify([...local(),saved]));comments.push({...saved,mine:true});
 }
 render();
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
function render(){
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
 $('commentName').value=localStorage.getItem(NAME)||'';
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
 const now=comments.filter(c=>c.tape===t&&s>=c.sec-1&&s-c.sec<6).sort((a,b)=>b.sec-a.sec)[0]||null;
 if(now===lastShown)return;lastShown=now;
 const pop=$('commentNow');pop.hidden=!now;
 if(now){pop.replaceChildren();const who=document.createElement('strong');who.textContent=now.name+' ';pop.append(who,now.body)}
}
