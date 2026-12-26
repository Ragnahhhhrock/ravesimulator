// The anchors come from the same head transforms used to draw the performers.
// The camera is updated explicitly because the software renderer skips that step.
export function performerLabels(layer,camera){
 const tags=new Map(),anchors=[],occupied=[];
 let enabled=true;
 function begin(){anchors.length=0}
 function add(id,role,name,position,priority){
  anchors.push({id,role,name,position,priority});
 }
 function draw(){
  const {x,y,z}=camera.position;
  const inHall=z<15.9&&x<11.9&&x>-11.7&&!(x< -8.45&&z< -12);
  const visible=new Set();
  if(enabled&&inHall&&anchors.length){
   camera.updateMatrixWorld();
   occupied.length=0;
   const w=layer.clientWidth,h=layer.clientHeight;
   for(const a of anchors.sort((a,b)=>a.priority-b.priority)){
    // At the back of the room, one label for the live act keeps the stage clear.
    if(visible.has('pa')&&a.priority>0&&camera.position.distanceTo(a.position)>11)continue;
    const p=a.position.project(camera);
    if(!Number.isFinite(p.x+p.y+p.z)||Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1)continue;
    const left=(p.x+1)*w/2,base=(1-p.y)*h/2-4;
    if(base<36||base>h-16)continue;
    let tag=tags.get(a.id);
    if(!tag){
     tag=document.createElement('div');tag.className='performerLabel';
     tag.append(document.createElement('span'),document.createElement('strong'));
     tags.set(a.id,tag);layer.append(tag);
    }
    if(tag.firstChild.textContent!==a.role)tag.firstChild.textContent=a.role;
    if(tag.lastChild.textContent!==a.name)tag.lastChild.textContent=a.name;
    tag.hidden=false;
    const width=tag.offsetWidth,height=tag.offsetHeight;
    const center=Math.min(w-width/2-6,Math.max(width/2+6,left));
    let bottom=base-12;
    for(const b of occupied){
     if(Math.abs(center-b.center)<(width+b.width)/2+7&&bottom>b.top-5&&bottom-height<b.bottom+5)
      bottom=b.top-7;
    }
    if(bottom<height+4||base-bottom>115){tag.hidden=true;continue}
    occupied.push({center,width,bottom,top:bottom-height});
    tag.style.transform='translate3d('+Math.round(center-width/2)+'px,'+Math.round(bottom-height)+'px,0)';
    tag.style.setProperty('--leader',Math.round(base-bottom)+'px');
    tag.style.setProperty('--tip',Math.round(width/2+left-center)+'px');
    visible.add(a.id);
   }
  }
  for(const [id,tag] of tags)if(!visible.has(id))tag.hidden=true;
 }
 return {begin,add,draw,toggle(){enabled=!enabled;return enabled}};
}
