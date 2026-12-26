// Zooms the timeline in on part of the night, so a track's start can be found and stamped to a tenth of a
// second. The slider covers only the part on show; the strip under it stands for the whole night and moves
// that part. Every time is still a position on the whole night's timeline.
import {track} from './track.js';
const $=id=>document.getElementById(id);
const scrub=$('scrub'),wrap=scrub.parentElement,inner=$('timeStripInner'),ruler=$('timeRuler'),map=$('zoomMap'),part=$('zoomPart'),head=$('zoomHead');
const CLOSEST=30,FINE=300; // the shortest stretch it zooms to, and the longest that shows tenths, in seconds
const STEPS=[5,10,15,30,60,120,300,600,900,1800,3600];
const clamp=(v,a,b)=>Math.min(Math.max(v,a),b);
let now=0,max=0,from=0,span=0,follow=true,drawn='',pinch=null,pinchEnd=-1e9,reported=false;

const zoomed=()=>span<max;
const closest=()=>Math.min(max,CLOSEST);
export const position=()=>now;
// True while two fingers are zooming, and just after, when the slider still reports the first finger's drag.
export const pinching=()=>!!pinch||performance.now()-pinchEnd<350;
const clock=t=>{const s=Math.floor(t+1e-6),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(h?2:1,'0')+':'+String(s%60).padStart(2,'0')};
export function timeText(t){
 if(!Number.isFinite(t))return '0:00';
 if(!zoomed()||span>FINE)return clock(t);
 const tenths=Math.round(t*10);return clock(tenths/10)+'.'+tenths%10;
}
function length(s){
 s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60;
 return h?h+'h '+m+'m':m?m+'m'+(s%60?' '+s%60+'s':''):s+'s';
}

function draw(){
 const width=wrap.clientWidth,key=[from,span,max,width].join();
 if(key===drawn)return;drawn=key;
 const on=zoomed();
 scrub.min=from;scrub.max=from+span;
 inner.style.left=-100*from/span+'%';inner.style.width=100*max/span+'%';
 document.body.classList.toggle('timelineZoomed',on);
 ruler.hidden=!on;
 part.style.left=100*from/max+'%';part.style.width=100*span/max+'%';
 map.setAttribute('aria-valuemax',Math.round(max-span));map.setAttribute('aria-valuenow',Math.round(from));
 map.setAttribute('aria-valuetext',clock(from)+' to '+clock(from+span));
 $('zoomOut').disabled=$('zoomAll').disabled=!on;$('zoomIn').disabled=span<=closest();
 $('zoomAll').textContent=on?length(span):'Zoom';
 $('zoomAll').title=on?'Showing '+length(span)+'. Select to show the whole night':'Zoom in on the timeline';
 $('zoomAll').setAttribute('aria-label',$('zoomAll').title);
 if(!on)return;
 const step=STEPS.find(s=>s/span*width>=64)??3600,ticks=[];
 for(let t=Math.ceil(from/step)*step;t<=from+span;t+=step){
  const x=(t-from)/span,b=document.createElement('b');b.textContent=clock(t);b.style.left=100*x+'%';
  b.className=x*width<22?'first':(1-x)*width<22?'last':'';ticks.push(b);
 }
 ruler.replaceChildren(...ticks);
}
function show(start,length){
 span=clamp(length,closest(),max);
 // Whole tenths, because the slider counts its steps from its start.
 from=span<max?Math.round(clamp(start,0,max-span)*10)/10:0;
 draw();thumb();
}
function thumb(){
 scrub.value=now;head.style.left=(max?100*now/max:0)+'%';
 wrap.classList.toggle('away',now<from-.05||now>from+span+.05);
}
// Zooms by a factor, keeping one moment where it is on screen.
function zoom(factor,at=now>=from&&now<=from+span?now:from+span/2){
 if(!max)return;
 const next=clamp(span*factor,closest(),max);
 show(at-(at-from)*next/span,next);
 follow=now>=from&&now<=from+span;
 if(!reported&&zoomed()){reported=true;track('timeline_zoom')}
}
function pan(start){show(start,span);follow=now>=from&&now<=from+span}

// Moves the part on show while something is dragged to either end of it.
export function nudge(x){
 const r=wrap.getBoundingClientRect(),side=x<r.left+10?-1:x>r.right-10?1:0;
 if(side&&zoomed())pan(from+side*span*.012);
}
// Zooms to a stretch of the night, with some room either side.
export function reveal(a,b){
 if(!max)return;
 const size=Math.max(closest(),b-a+2*Math.max(5,(b-a)*.12));show((a+b-size)/2,size);follow=now>=from&&now<=from+span;
}

// Called with the playback clock and the length of whatever is playing.
export function place(t,length){
 map.hidden=!length;
 if(Math.abs(length-max)>1||!span){max=length;from=0;span=max;follow=true}
 else if(length!==max){if(!zoomed())span=length;max=length;show(from,span)}
 const jumped=Math.abs(t-now)>1.5;now=t;
 // The view turns the page as the night plays, and goes along with any jump, unless it was moved away by hand.
 if(zoomed()&&(jumped||follow)&&(t<from||t>from+span)){follow=true;from=Math.round(clamp(jumped?t-span/2:t-span*.1,0,max-span)*10)/10}
 draw();thumb();
}

$('zoomIn').onclick=()=>zoom(.5);$('zoomOut').onclick=()=>zoom(2);$('zoomAll').onclick=()=>{follow=true;show(0,max)};
export const timeAt=x=>{const r=ruler.parentElement.getBoundingClientRect();return from+clamp((x-r.left)/r.width,0,1)*span};
wrap.addEventListener('wheel',e=>{
 e.preventDefault();if(!max)return;
 const unit=e.deltaMode?16:1,side=e.shiftKey?e.deltaX||e.deltaY:e.deltaX;
 if(!e.ctrlKey&&(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)))pan(from+side*unit*span/wrap.clientWidth);
 else zoom(Math.exp(clamp(e.deltaY*unit,-120,120)*(e.ctrlKey?.01:.003)),timeAt(e.clientX));
},{passive:false});

// Two fingers zoom and move the timeline.
const fingers=e=>{const [a,b]=e.touches;return {gap:Math.max(20,Math.abs(a.clientX-b.clientX)),mid:(a.clientX+b.clientX)/2}};
wrap.addEventListener('touchstart',e=>{
 if(e.touches.length!==2||!max)return;
 e.preventDefault();const f=fingers(e);pinch={gap:f.gap,span,at:timeAt(f.mid)};
},{passive:false});
wrap.addEventListener('touchmove',e=>{
 if(!pinch||e.touches.length<2)return;
 e.preventDefault();const f=fingers(e),next=clamp(pinch.span*pinch.gap/f.gap,closest(),max),r=ruler.parentElement.getBoundingClientRect();
 show(pinch.at-clamp((f.mid-r.left)/r.width,0,1)*next,next);follow=now>=from&&now<=from+span;
},{passive:false});
for(const type of ['touchend','touchcancel'])wrap.addEventListener(type,e=>{if(pinch&&e.touches.length<2){pinch=null;pinchEnd=performance.now()}});

// The strip for the whole night: drag the lit part, or select anywhere else to move it there.
let grip=null;
const nightAt=x=>{const r=map.getBoundingClientRect();return (x-r.left)/r.width*max};
map.addEventListener('pointerdown',e=>{
 const at=nightAt(e.clientX),slack=8/map.clientWidth*max;
 grip=at>=from-slack&&at<=from+span+slack?at-from:span/2;
 map.setPointerCapture(e.pointerId);pan(at-grip);
});
map.addEventListener('pointermove',e=>{if(grip!==null)pan(nightAt(e.clientX)-grip)});
for(const type of ['pointerup','pointercancel'])map.addEventListener(type,()=>{grip=null});
map.addEventListener('keydown',e=>{
 const step={ArrowLeft:-.25,ArrowRight:.25,PageUp:-1,PageDown:1}[e.key];
 if(step)pan(from+step*span);else if(e.key==='Home')pan(0);else if(e.key==='End')pan(max);else return;
 e.preventDefault();e.stopPropagation();
});
