// "Name the tracks" page. Attendees and DJs from the night type an artist and
// title for each track in tracklist.js. Answers are kept in localStorage while
// they type. "Post my IDs" saves each one as a track ID comment through
// /api/comments (comments-api.mjs), the same place the playlist takes names from.
// Where the API is unavailable (local server, preview), answers go out as a link
// (id.html#ids=...) instead; opening it shows them for checking and offers to post them.
import {tracks,trackName} from './tracklist.js';
import {currentSet} from './lineup.js';

const $=id=>document.getElementById(id);
const KEY='entropy3-track-ids';
const slots=tracks.flatMap((tape,k)=>tape.map(t=>({...t,tape:k,set:currentSet(k,t.sec)})));
const byNumber=new Map(slots.map(s=>[s.number,s]));
const format=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const clean=(v,n=120)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
const API='/api/comments';
// Where a comment for this track is pinned: just after the mix-in, as the playlist does.
const pin=slot=>Math.round((slot.sec+(slot.mix||0)+1)*10)/10;
// Track ID comments already posted, matched to tracks the same way as comments.js.
let api=false,named=new Map();
async function loadNamed(){
 try{
  const r=await fetch(API,{headers:{accept:'application/json'}});
  if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))throw 0;
  const {comments}=await r.json();api=true;
  for(const c of comments.filter(c=>c.is_id!==0&&c.is_id!==false).sort((a,b)=>a.sec-b.sec)){
   const slot=slots.findLast(t=>t.tape===c.tape&&t.sec<=c.sec+3&&c.sec<(t.end??t.sec+60));
   if(slot&&!named.has(slot.number))named.set(slot.number,c);
  }
 }catch{api=false}
}
const body=(artist,title,sure,note)=>{
 const extra=[sure?'':'not sure',note].filter(Boolean).join('; ');
 return clean([artist,title].filter(Boolean).join(' – ')+(extra?' ('+extra+')':''),280);
};
async function postOne(slot,name,text){
 const r=await fetch(API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tape:slot.tape,sec:pin(slot),name,body:text,isId:true})});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(data.error||'Could not post. Try again.');
 return data.comment;
}

function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}}
let saved=load();saved.ids??={};
function save(){try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}}

function toast(text){const t=$('toast');t.textContent=text;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2200)}

// Link format: base64url of {v,w,t:[[number,artist,title,sure,note]]}.
function encode(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 let bin='';for(const b of bytes)bin+=String.fromCharCode(b);
 return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decode(text){
 const bin=atob(text.replace(/-/g,'+').replace(/_/g,'/'));
 return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))));
}
function answers(){
 return Object.entries(saved.ids)
  .map(([n,a])=>[Number(n),clean(a.artist),clean(a.title),a.sure!==false?1:0,clean(a.note,200)])
  .filter(([n,artist,title])=>byNumber.has(n)&&(artist||title)&&!saved.ids[n].posted)
  .sort((a,b)=>a[0]-b[0]);
}

// Audio: one shared player, switching tape files as needed.
const player=$('player');let playing=null;
function stop(){player.pause();if(playing)playing.textContent='▶';playing=null}
function play(slot,button){
 if(playing===button){stop();return}
 stop();
 const src='audio/tape'+(slot.tape+1)+'.ogg';
 const start=()=>{player.currentTime=slot.sec;player.play().catch(()=>toast('Press ▶ again to play.'))};
 if(player.src.endsWith(src)&&player.readyState>=1)start();
 else{if(!player.src.endsWith(src))player.src=src;player.addEventListener('loadedmetadata',start,{once:true});player.load()}
 button.textContent='■';playing=button;
}
player.addEventListener('error',()=>{toast('This tape could not be played in this browser.');stop()});

// ----- Form -----
let filter='all';
function rowFor(slot){
 const a=saved.ids[slot.number]||{},known=slot.artist||slot.title;
 const row=document.createElement('section');row.className='slot';row.dataset.n=slot.number;
 row.innerHTML=`<div class="slot-head"><button type="button" class="play" aria-label="Play track ${slot.number}">▶</button>
 <div><b>Track ${slot.number}</b> <span>Tape ${slot.tape+1} · ${format(slot.sec)}</span><small></small></div></div>
 <div class="fields"><label>Artist<input name="artist" maxlength="120" autocomplete="off"></label>
 <label>Title<input name="title" maxlength="120" autocomplete="off"></label>
 <label class="sure"><input type="checkbox" name="sure"> Not sure</label>
 <label class="wide">Notes <input name="note" maxlength="200" autocomplete="off" placeholder="Label, mix, who played it…"></label></div>`;
 const have=named.get(slot.number);
 row.querySelector('small').textContent=slot.set.name+(slot.set.detail?' · '+slot.set.detail:'')+(have?' · Named as '+have.body+' by '+have.name:known?' · Listed as '+trackName(slot):'');
 if(a.posted){const p=document.createElement('small');p.className='posted';p.textContent='✓ Posted: '+a.posted;row.querySelector('.slot-head div').append(p)}
 row.querySelector('.play').onclick=e=>play(slot,e.currentTarget);
 for(const input of row.querySelectorAll('input')){
  if(input.type==='checkbox')input.checked=a.sure===false;else input.value=a[input.name]||'';
  input.addEventListener('input',()=>{
   const entry=saved.ids[slot.number]??={};
   if(input.type==='checkbox')entry.sure=!input.checked;else entry[input.name]=input.value;
   delete entry.posted;row.querySelector('.posted')?.remove();
   if(!entry.artist&&!entry.title&&!entry.note)delete saved.ids[slot.number];
   save();updateCount();
  });
 }
 return row;
}
function applyFilter(){
 for(const row of $('slots').querySelectorAll('.slot')){
  const slot=byNumber.get(Number(row.dataset.n)),a=saved.ids[slot.number];
  const mine=!!(a&&(a.artist||a.title));
  row.hidden=filter==='open'?!!(slot.artist||slot.title||named.has(slot.number)):filter==='mine'?!mine:false;
 }
}
function updateCount(){
 const n=answers().length;
 $('count').textContent=n===1?'1 ID ready to post':n+' IDs ready to post';
 $('sendBtn').disabled=!n;
}
function buildForm(){
 $('form').hidden=false;$('bar').hidden=false;
 $('who').value=saved.who||'';
 $('who').addEventListener('input',()=>{saved.who=$('who').value;save()});
 let tape=-1;
 for(const slot of slots){
  if(slot.tape!==tape){tape=slot.tape;const h=document.createElement('h2');h.className='tape';h.textContent='Tape '+(tape+1);$('slots').append(h)}
  $('slots').append(rowFor(slot));
 }
 for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{
  filter=b.dataset.filter;
  for(const o of document.querySelectorAll('[data-filter]'))o.setAttribute('aria-pressed',o===b);
  applyFilter();
  for(const h of $('slots').querySelectorAll('.tape')){let s=h.nextElementSibling,any=false;while(s&&!s.classList.contains('tape')){if(!s.hidden)any=true;s=s.nextElementSibling}h.hidden=!any}
 };
 updateCount();
 $('sendBtn').onclick=openSend;
}

async function openSend(){
 const who=clean($('who').value,40);
 if(!who){toast('Add your name first, so we know who named them.');$('who').focus();return}
 const list=answers();
 if(api){
  $('sendBtn').disabled=true;let done=0;
  try{
   for(const [n,artist,title,sure,note] of list){
    const slot=byNumber.get(n),text=body(artist,title,sure,note);
    await postOne(slot,who,text);saved.ids[n].posted=text;save();done++;
   }
   toast(done===1?'1 track ID posted. Thank you!':done+' track IDs posted. Thank you!');
  }catch(e){toast((done?done+' posted. ':'')+e.message)}
  location.reload();return;
 }
 const link=location.origin+location.pathname+'#ids='+encode({v:1,w:who,t:list});
 const text='Entropy III track IDs from '+who+' ('+list.length+' track'+(list.length===1?'':'s')+'):\n'+link;
 $('sendText').value=text;
 $('shareBtn').hidden=!navigator.share;
 $('shareBtn').onclick=()=>navigator.share({title:'Entropy III track IDs',text:'Entropy III track IDs from '+who,url:link}).catch(()=>{});
 $('copyBtn').onclick=()=>copy(text,'Link copied');
 $('mailBtn').href='mailto:?subject='+encodeURIComponent('Entropy III track IDs from '+who)+'&body='+encodeURIComponent(text);
 $('sendDialog').showModal();
}
async function copy(text,done){
 try{await navigator.clipboard.writeText(text);toast(done)}
 catch{const t=$('sendText');t.value=text;t.select();toast('Select and copy the text')}
}

// ----- Review view (opened from a sent link) -----
function buildReview(data){
 const who=clean(data.w,40)||'someone',list=(Array.isArray(data.t)?data.t:[])
  .map(r=>[Number(r[0]),clean(r[1]),clean(r[2]),r[3]?1:0,clean(r[4],200)])
  .filter(r=>byNumber.has(r[0])&&(r[1]||r[2]));
 $('review').hidden=false;$('from').textContent=who;
 $('reviewLead').textContent=list.length+' track'+(list.length===1?'':'s')+' named. Press ▶ to check each one against the tape.';
 for(const r of list){
  const slot=byNumber.get(r[0]),row=document.createElement('section');row.className='slot';
  row.innerHTML=`<div class="slot-head"><button type="button" class="play">▶</button><div><b></b> <span></span><strong></strong><small></small></div></div>`;
  row.querySelector('b').textContent='Track '+slot.number;
  row.querySelector('span').textContent='Tape '+(slot.tape+1)+' · '+format(slot.sec)+' · '+slot.set.name;
  row.querySelector('strong').textContent=[r[1],r[2]].filter(Boolean).join(' – ')+(r[3]?'':' (not sure)');
  row.querySelector('small').textContent=r[4];
  row.querySelector('.play').setAttribute('aria-label','Play track '+slot.number);
  row.querySelector('.play').onclick=e=>play(slot,e.currentTarget);
  $('reviewList').append(row);
 }
 $('copyCode').disabled=!list.length||!api;
 $('copyCode').onclick=async()=>{
  $('copyCode').disabled=true;let done=0;
  try{for(const r of list){await postOne(byNumber.get(r[0]),who,body(r[1],r[2],r[3],r[4]));done++}
   toast(done+' posted as track ID comments');$('copyCode').textContent='Posted';
  }catch(e){toast((done?done+' posted. ':'')+e.message);$('copyCode').disabled=false;list.splice(0,done)}
 };
 $('mergeBtn').onclick=()=>{
  for(const r of list){const e=saved.ids[r[0]]??={};if(!e.artist&&!e.title)Object.assign(e,{artist:r[1],title:r[2],sure:!!r[3],note:r[4]})}
  save();location.hash='';location.reload();
 };
}

const hash=new URLSearchParams(location.hash.slice(1)).get('ids');
await loadNamed();
if(hash){
 try{buildReview(decode(hash))}
 catch{toast('This link is damaged. Ask for it to be sent again.');buildForm()}
}else buildForm();
