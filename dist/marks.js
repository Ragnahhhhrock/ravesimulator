// Marking where a track or a DJ set starts and stops. Anyone's marks save straight away. Marks lie over the times in tracklist.js and lineup.js, which stay as they are.
// Whatever sits right next to a marked edge moves with it, unless that has a mark of its own.
import {sets} from './lineup.js';
import {track} from './track.js';
import {reveal} from './zoom.js';
const $=id=>document.getElementById(id),API='/api/marks';
// Mal's own link ends in #key=..., as on the camera map. Keep the key in this browser and take it out of the address.
let key=null;
{const k=/^#key=([0-9a-f]{32})$/.exec(location.hash);
 if(k){key=k[1];try{localStorage.setItem('cameraMapKey',key)}catch{}history.replaceState(null,'',location.pathname+location.search)}
 else try{key=localStorage.getItem('cameraMapKey')}catch{}}
let marks=new Map(),admin=false,opts={},item=null,draft=null;

// Each set's own times, before any marks, and a key that survives new sets being added to the list.
const seen={};
const plain=sets.map(s=>{
 const name=s.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30);
 seen[name]=(seen[name]||0)+1;s.key='s-'+name+'-'+seen[name];
 return {tape:s.tape,sec:s.sec};
});
const order=p=>p.tape*1e4+p.sec;
function applySets(){
 const own=sets.map(s=>marks.get(s.key+':start')),stops=sets.map(s=>marks.get(s.key+':stop'));
 const at=sets.map((s,k)=>own[k]??(k?stops[k-1]:undefined)??plain[k]);
 // A mark that would put the sets out of order is left out.
 for(let k=1;k<at.length;k++)if(order(at[k])<=order(at[k-1])){at[k]=plain[k];if(order(at[k])<=order(at[k-1]))at[k-1]=plain[k-1]}
 sets.forEach((s,k)=>{
  s.tape=at[k].tape;s.sec=at[k].sec;
  const stop=stops[k],next=at[k+1];
  s.end=stop&&order(stop)>order(s)&&(!next||order(stop)<order(next))?{tape:stop.tape,sec:stop.sec}:undefined;
 });
}
// Called with the tracks in order, each with a key; moves them to their marks, or else to the times their track ID was posted with.
export function applyTracks(list){
 const mark=(e,end)=>{const m=e.key&&marks.get(e.key+':'+end);return m&&m.tape===e.tape?m.sec:(end==='start'?e.idStart:e.idStop)??null};
 const rows=list.map((e,k)=>{const p=list[k-1];return {e,start:mark(e,'start'),stop:mark(e,'stop'),joined:!!p&&p.tape===e.tape&&p.end>=e.sec-.05}});
 rows.forEach((r,k)=>{
  const p=rows[k-1],mix=r.e.mix||0;let touched=false;
  if(r.start!==null){r.e.sec=r.start;r.e.start='mark';touched=true}
  else if(r.joined&&p.stop!==null&&p.stop-mix<r.e.end){r.e.sec=Math.max(0,p.stop-mix);r.e.start='mark';touched=true}
  if(p&&p.e.tape===r.e.tape){
   if(p.stop!==null){p.e.end=p.stop;p.e.stop='mark';touched=true}
   else if(r.joined&&r.start!==null){p.e.end=r.start+mix;p.e.stop='mark'}
   if(touched)r.e.mix=Math.max(0,p.e.end-r.e.sec);
  }
 });
 for(const r of rows){if(r.stop!==null){r.e.end=r.stop;r.e.stop='mark'}r.e.end=Math.max(r.e.end,r.e.sec+.5)}
}

// Where a track was marked as starting, for matching the track ID whose dot was dragged there.
export const startMark=k=>marks.get(k+':start');

export const isMarked=k=>marks.has(k+':start')||marks.has(k+':stop');
export const stopMark=k=>marks.get(k+':stop');
// Saves an edit to a track ID, `dot`, whose track has this key: any of start, stop, body and url. Returns what undoes it.
export async function editTrack(dot,k,change,name){
 const {edit}=await api('POST','',{item:(dot?'d'+dot+':':'')+k,...change,...(name&&{name})});
 await refresh(draft?k:null,true);
 return undoer(edit);
}
const undoer=edit=>async()=>{try{await api('POST','',{undo:edit});await refresh(null,true);moved('Put back.')}catch(e){moved(e.message)}};

// Mal's key, once the site has accepted it.
export const adminKey=()=>admin?key:null;

async function api(method,query='',body){
 const r=await fetch(API+query,{method,headers:{accept:'application/json',...(body&&{'content-type':'application/json'}),...(key&&{'x-map-key':key})},...(body&&{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data)throw Object.assign(new Error(data?.error||'That did not go through. Check your connection and try again.'),{status:r.status});
 return data;
}
async function load(){
 let r;
 try{r=await api('GET')}
 catch(e){if(e.status!==403||!key)throw e;key=null;r=await api('GET')}
 admin=!!r.admin;marks=new Map(r.marks.map(m=>[m.id,m]));
 applySets();opts.changed();
}

// ---- The form. Every time in it is a position on the whole night's timeline.
// Whole seconds. A moment is kept as tenths into its own recording, and recordings do not start on a whole second, so a
// time typed as 58:20 can come back as 58:19.96: hence the .051.
export const clock=t=>{const s=Math.floor(t+.051),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(h?2:1,'0')+':'+String(s%60).padStart(2,'0')};
// Colons, full stops and semicolons all separate hours, minutes and seconds: 12.15 is 12:15, never a fraction.
export function read(text){
 const p=text.trim().split(/[:.;]/).map(x=>x.trim()===''?NaN:Number(x));
 return p.length>3||p.some(x=>!(x>=0))?null:p.reduce((a,x)=>a*60+x,0);
}
const night=p=>opts.starts()[p.tape]+p.sec;
function items(){
 const nextSet=k=>k+1<sets.length?night(sets[k+1]):opts.total();
 const all=[...sets.map((s,k)=>({key:s.key,group:'Sets',name:s.name,start:night(s),stop:s.end?night(s.end):nextSet(k)})),
  ...opts.tracks().filter(e=>e.key).map(e=>({key:e.key,group:'Tracks',tape:e.tape,name:e.known?e.title:'Unknown track'+(e.number?' '+e.number:''),start:night(e),stop:opts.starts()[e.tape]+e.end}))];
 return all;
}
const field={start:$('markStart'),stop:$('markStop')},handle={start:$('markFrom'),stop:$('markTo')};
function note(text,bad){$('markNote').textContent=text;$('markNote').classList.toggle('bad',!!bad)}
function draw(){
 const on=!!draft;
 for(const end of ['start','stop']){
  handle[end].hidden=!on;if(!on)continue;
  handle[end].style.left=100*draft[end]/opts.total()+'%';
  handle[end].setAttribute('aria-valuetext',clock(draft[end]));handle[end].setAttribute('aria-valuenow',Math.round(draft[end]*10)/10);
  if(document.activeElement!==field[end])field[end].value=clock(draft[end]);
 }
 $('markSpan').hidden=!on;
 if(on){$('markSpan').style.left=100*draft.start/opts.total()+'%';$('markSpan').style.width=Math.max(0,100*(draft.stop-draft.start)/opts.total())+'%'}
 $('markSave').disabled=!on||!draft.moved.size;
 $('markBack').hidden=!item||!['start','stop'].some(e=>marks.has(item.key+':'+e));
}
// Tracks stay inside one stretch of footage, because the recording breaks between stretches.
function limits(){
 if(!item||item.tape===undefined)return [0,opts.total()];
 const s=opts.starts();return [s[item.tape],s[item.tape+1]??opts.total()];
}
function set(end,t){
 const [a,b]=limits(),to=Math.min(Math.max(Math.floor(t+.051),a),b);
 draft[end]=to;draft.moved.add(end);
 note(Math.abs(to-t)>1.1?'The footage breaks at '+clock(to)+', so the track '+end+'s there.':draft.stop<=draft.start?'The stop has to come after the start.':'',draft.stop<=draft.start);
 draw();
}
function choose(k){
 item=items().find(i=>i.key===k)??null;if(!item)return;
 if(![...$('markItem').options].some(o=>o.value===k))fill();
 $('markItem').value=k;draft={start:item.start,stop:item.stop,moved:new Set()};
 for(const f of Object.values(field))f.blur();
 note('');
 draw();reveal(Math.min(draft.start,item.start),Math.max(draft.stop,item.stop));
}
function fill(){
 const groups={};
 for(const i of items()){
  const g=groups[i.group]??=Object.assign(document.createElement('optgroup'),{label:i.group});
  g.append(Object.assign(document.createElement('option'),{value:i.key,textContent:clock(i.start)+'  '+i.name}));
 }
 $('markItem').replaceChildren(...Object.values(groups));
}
async function refresh(k,dots){if(dots)await opts.reload();await load();fill();if(k)choose(k)}

function open(on){
 if(on&&!opts.total())return;
 document.body.classList.toggle('marking',on);$('markBar').hidden=!on;$('markBtn').setAttribute('aria-expanded',String(on));
 if(!on){item=draft=null;draw();return}
 track('mark_times_open');
 $('markName').hidden=admin;$('markName').value||=$('commentName').value;
 fill();
 choose(opts.current()?.key??(sets.findLast(s=>night(s)<=opts.now())??sets[0]).key);
}
// Says what was just done to a track ID, with an Undo for a while.
let undoTimer=0;
export function moved(text,undo){
 const box=$('dotNote');clearTimeout(undoTimer);
 box.firstElementChild.textContent=text;box.lastElementChild.hidden=!undo;box.lastElementChild.onclick=undo;box.hidden=false;
 const warn=text.includes('⚠');box.classList.toggle('warn',warn);undoTimer=setTimeout(()=>{box.hidden=true},warn?20000:undo?12000:5000);
}
// A track ID's dot was dropped at a new moment, `to`, which now starts the track with this key.
export async function moveDot(c,k,to){
 try{const undo=await editTrack(c.id,k,{start:to});track('dot_move');moved(opts.clash(c.id,k)||c.body+' starts at '+clock(night(to)),undo)}
 catch(e){moved(e.message);opts.changed()}
}
export function initMarks(options){
 opts=options;
 $('markBtn').onclick=()=>open($('markBar').hidden);
 $('markClose').onclick=()=>{open(false);$('markBtn').focus()};
 $('markItem').onchange=()=>choose($('markItem').value);
 for(const end of ['start','stop']){
  const f=field[end],h=handle[end];
  f.onchange=()=>{const t=read(f.value);if(t===null)note('Write the time like 1:02:03',true);else if(f.value.trim()!==clock(draft[end]))set(end,t);f.value=clock(draft[end])};
  f.onkeydown=e=>{
   if(e.key==='Enter'){e.preventDefault();f.onchange()}
   const by={ArrowUp:1,ArrowDown:-1}[e.key];if(!by)return;
   e.preventDefault();set(end,(read(f.value)??draft[end])+by*(e.shiftKey?10:1));f.value=clock(draft[end]);
  };
  $(end==='start'?'markStartNow':'markStopNow').onclick=()=>{f.blur();set(end,opts.now())};
  $(end==='start'?'markStartHear':'markStopHear').onclick=()=>opts.go(Math.max(0,draft[end]-3));
  // Drag a handle along the timeline.
  let grip=null;
  h.onpointerdown=e=>{e.preventDefault();e.stopPropagation();grip=e.clientX-h.getBoundingClientRect().left;h.setPointerCapture(e.pointerId);h.focus({preventScroll:true})};
  h.onpointermove=e=>{if(grip===null)return;const r=h.parentElement.getBoundingClientRect();set(end,(e.clientX-grip-r.left)/r.width*opts.total())};
  h.onpointerup=h.onpointercancel=()=>{grip=null};
  h.onclick=e=>e.stopPropagation();
  h.onkeydown=e=>{const by={ArrowLeft:-1,ArrowRight:1}[e.key];if(!by)return;e.preventDefault();e.stopPropagation();set(end,draft[end]+by*(e.shiftKey?10:1))};
 }
 $('markBack').onclick=async()=>{
  const k=item.key;$('markBack').disabled=true;
  try{await api('DELETE','?item='+encodeURIComponent(k));await refresh(k);note('Back to the estimated times.')}catch(e){note(e.message,true)}
  $('markBack').disabled=false;
 };
 $('markBar').onsubmit=async e=>{
  e.preventDefault();if(!draft?.moved.size)return;
  if(draft.stop<=draft.start)return note('The stop has to come after the start.',true);
  const body={item:item.key,website:$('markSite').value,...(!admin&&{name:$('markName').value.trim()})},starts=opts.starts(),k=item.key;
  for(const end of draft.moved){
   const tape=item.tape??Math.max(0,starts.findLastIndex(s=>s<=draft[end]));
   body[end]={tape,sec:Math.round((draft[end]-starts[tape])*10)/10};
  }
  $('markSave').disabled=true;
  try{
   await api('POST','',body);track('mark_times_send',{item_type:item.group==='Sets'?'set':'track'});
   await refresh(k);const warn=item?.group==='Tracks'&&opts.clash(null,k);note(warn?'Saved. '+warn:'Saved.',!!warn);
  }catch(err){note(err.message,true);draw()}
 };
 // The site's own keys (walking, pause, zoom) stay out of the form.
 $('markBar').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')$('markClose').onclick()});
 load().catch(()=>{});
}
