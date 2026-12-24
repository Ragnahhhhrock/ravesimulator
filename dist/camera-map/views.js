// Isometric and 3D views of the camera map, drawn from the same plan as the top-down map in index.html.
// Units are metres, x to the right wall, z towards the bar, y up. Walls are cut away at 1.5 m to see inside.
import * as THREE from '../vendor/three.module.js';

const WHITE=new THREE.Color(0xffffff),CUT=1.5,COL={cam:0xff4b1f,fix:0x1559ff};
// Reads the plan's SVG paths, which use only absolute M, L, H, V and Z, into lists of points.
function lines(d){const out=[];let c='',x=0,y=0,pend=null;
 for(const k of d.match(/[MLHVZ]|-?[\d.]+/g)){if(/[A-Z]/.test(k)){c=k;if(c==='Z')out.at(-1).push(out.at(-1)[0]);continue}
  const v=+k;if(c==='H')x=v;else if(c==='V')y=v;else if(pend===null){pend=v;continue}else{x=pend;y=v;pend=null}
  if(c==='M'){out.push([[x,y]]);c='L'}else out.at(-1).push([x,y])}
 return out}

// plan: {hall, entry, room, box, walls} as SVG paths. on: {start(), move({x,z}|{dir}), spot(p)}.
// objs: the movable objects from objects.json. on also takes pick(id) and place({x,z}) for moving them.
export function makeViews({canvas,plan,spots,ground,objs=[],canEdit,on}){
 const gl=new THREE.WebGLRenderer({canvas,antialias:true});gl.setPixelRatio(Math.min(2,devicePixelRatio));gl.setClearColor(0x1c0916);
 const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight(0xffffff,0x9a6d80,2.1));const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(-12,30,18);scene.add(sun);
 const mat=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
 const box=(x,z,w,d,h,c,y=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x+w/2,y+h/2,z+d/2);scene.add(m);return m};
 const slab=(d,h,c,y=0)=>{const s=new THREE.Shape(lines(d)[0].map(p=>new THREE.Vector2(p[0],-p[1]))),m=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false}),mat(c));m.rotation.x=-Math.PI/2;m.position.y=y;scene.add(m);return m};
 const bar=(a,b,w,h,c)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=new THREE.Mesh(new THREE.BoxGeometry(l+w,h,w),mat(c));m.position.set((a[0]+b[0])/2,h/2,(a[1]+b[1])/2);m.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);scene.add(m)};
 const run=(d,w,h,c)=>{for(const l of lines(d))for(let i=1;i<l.length;i++)bar(l[i-1],l[i],w,h,c)};

 box(-28.6,-17.4,10.6,28.4,.1,0x4a2a41,-.3);box(12.2,-17.4,3,41.6,.1,0x4a2a41,-.3);
 slab(plan.hall,.2,0xf6e3d6,-.2);slab(plan.entry,.04,0xe9a99d,-.02);slab(plan.room,.04,0xdcbcb8,-.02);box(-18,-4.1,2.3,1.7,.04,0xe8c18f,-.01);box(-25.6,14.25,5.1,8,.1,0xc9a7a4,-.2);
 run(plan.walls,.3,CUT,0x7d4a62);run('M-20.5 14.25H-25.6V22.25H-20.5',.08,1,0xf6e3d6);
 // Movable objects, each one mesh made from the parts it is built of in the recreation
 const things=new Map(),shapes=[new THREE.BoxGeometry(1,1,1),new THREE.SphereGeometry(.5,10,7),new THREE.CylinderGeometry(.5,.5,1,10)].map(g=>g.toNonIndexed());
 for(const o of objs){const pos=[],nor=[],col=[],v=new THREE.Vector3(),c=new THREE.Color(),nm=new THREE.Matrix3();
  for(const p of o.parts){const m=new THREE.Matrix4().set(p[0],p[3],p[6],p[9],p[1],p[4],p[7],p[10],p[2],p[5],p[8],p[11],0,0,0,1),g=shapes[p[13]];if(Math.abs(m.determinant())<1e-9){m.elements[8]||=1e-3;m.elements[9]||=1e-3;m.elements[10]||=1e-3}nm.getNormalMatrix(m);c.setHex(p[12]).lerp(WHITE,.14);
   for(let i=0;i<g.attributes.position.count;i++){v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);pos.push(v.x,v.y,v.z);v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize();nor.push(v.x,v.y,v.z);col.push(c.r,c.g,c.b)}}
  const g=new THREE.BufferGeometry();for(const [k,a] of [['position',pos],['normal',nor],['color',col]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));m.matrixAutoUpdate=false;m.frustumCulled=false;m.userData.id=o.id;scene.add(m);things.set(o.id,{o,m,now:o})}
 const turnBy=(deg,x=0,y=0,z=0)=>new THREE.Matrix4().makeRotationY(-deg*Math.PI/180).setPosition(x,y,z);
 const outline=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:COL.fix,depthTest:false,transparent:true}));outline.matrixAutoUpdate=false;outline.renderOrder=10;outline.visible=false;scene.add(outline);
 let moving=null; // null unless objects are being moved, then the chosen one's id or ''
 function objects(list,sel){moving=sel;for(const m of [rim,dot,foot,post])m.visible=sel===null;for(const m of [turn,turnRim,stem])m.visible=canEdit&&sel===null;
  for(const [id,n] of list){const t=things.get(id);if(!t)continue;t.now=n;const b=t.o;
   t.m.matrix.copy(turnBy(n.turn,n.x,n.y,n.z)).scale(new THREE.Vector3(n.w/b.w,n.h/b.h,n.d/b.d)).multiply(turnBy(-b.turn)).multiply(new THREE.Matrix4().makeTranslation(-b.x,-b.y,-b.z));t.m.matrixWorldNeedsUpdate=true;
   if(t.tag)t.tag.position.set(n.x+t.tag.userData.dx,n.y+n.h+t.tag.userData.dy,n.z+t.tag.userData.dz)}
  const n=things.get(sel)?.now;outline.visible=!!n;if(n){outline.matrix.copy(turnBy(n.turn,n.x,n.y+n.h/2,n.z)).scale(new THREE.Vector3(n.w+.05,n.h+.05,n.d+.05));outline.matrixWorldNeedsUpdate=true}
  if(!canvas.hidden)render()}

 const label=(s,x,y,z,size=1,c='#fbeadf')=>{const g=document.createElement('canvas').getContext('2d'),f='700 56px "Familjen Grotesk",system-ui,sans-serif';g.font=f;const w=Math.ceil(g.measureText(s).width)+24;g.canvas.width=w;g.canvas.height=76;g.font=f;g.textBaseline='middle';g.lineJoin='round';g.lineWidth=12;g.strokeStyle='#1c0916';g.strokeText(s,12,40);g.fillStyle=c;g.fillText(s,12,40);
  const t=new THREE.CanvasTexture(g.canvas);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));m.scale.set(w/76*1.5*size,1.5*size,1);m.position.set(x,y,z);m.renderOrder=5;scene.add(m);return m};
 for(const a of [['Dressing room',-9.6,2.3,-15,.8],['Dance floor',1.5,.3,1,1.2],['Small room',-12.4,.4,19.8],['Chillout',-23.05,.6,18.5,.9],['Out the front',-23.3,.4,2,.9],['Lobby',-16.8,1.9,1,.8],['Toilets',11.25,1.9,18.5,.8],['Fire exit',13.6,1.2,-13.4,.8]])label(...a);
 // These names go along with their objects: how far above the top of each, and any offset.
 for(const [id,s,x,y,z,size] of [['stage','Stage',5,.5,0,1.2],['djbox','DJ box',0,.8,0,1],['bar','Bar',2.4,.6,0,1],['octopus','Octopus',1.5,.3,1,.8],['lights-desk','Lights desk',0,.9,0,.7]]){const t=things.get(id);if(!t)continue;t.tag=label(s,t.o.x+x,t.o.y+t.o.h+y,t.o.z+z,size);Object.assign(t.tag.userData,{dx:x,dy:y,dz:z})}

 const dots=[];for(const p of spots){const r=.14+Math.sqrt(p.t)/60,m=new THREE.Mesh(new THREE.CircleGeometry(r,24),new THREE.MeshBasicMaterial({color:0x8b3a52,transparent:true,opacity:.6,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(p.x,ground(p.x,p.z)+.04,p.z);m.userData.spot=p;scene.add(m);dots.push(m)}

 // The camcorder: a dot at its height, a line down to the floor, and the pyramid of what it sees
 const flat=(c,o={})=>new THREE.MeshBasicMaterial({color:c,transparent:true,...o}),top={depthTest:false};
 const ball=(r,c,n)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),flat(c,top));m.renderOrder=n;scene.add(m);return m};
 const line=(c,n,o={})=>{const m=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3)),new THREE.LineBasicMaterial({color:c,transparent:true,...o}));m.renderOrder=n;m.frustumCulled=false;scene.add(m);return m};
 const setLine=(l,a,b)=>{const p=l.geometry.attributes.position;p.setXYZ(0,...a);p.setXYZ(1,...b);p.needsUpdate=true};
 const rim=ball(.62,0xffffff,8),dot=ball(.48,COL.cam,9),foot=new THREE.Mesh(new THREE.RingGeometry(.3,.5,28),flat(COL.cam,{depthTest:false}));foot.rotation.x=-Math.PI/2;foot.renderOrder=7;scene.add(foot);
 const post=line(COL.cam,7,top),stem=line(COL.cam,8,top),turnRim=ball(.42,COL.cam,8),turn=ball(.28,0xffffff,9);
 const ghost=ball(.35,COL.cam,6),ghostLine=line(COL.fix,6,top);ghost.material.opacity=.45;
 const cone=new THREE.Group();cone.rotation.order='YXZ';scene.add(cone);
 const cg=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(15),3));cg.setIndex([0,1,2,0,2,3,0,3,4,0,4,1,1,3,2,1,4,3]);
 const eg=new THREE.BufferGeometry().setAttribute('position',cg.attributes.position);eg.setIndex([0,1,0,2,0,3,0,4,1,2,2,3,3,4,4,1]);
 const fill=new THREE.Mesh(cg,flat(COL.cam,{opacity:.24,side:THREE.DoubleSide,depthWrite:false})),edge=new THREE.LineSegments(eg,new THREE.LineBasicMaterial({color:COL.cam}));fill.frustumCulled=edge.frustumCulled=false;fill.renderOrder=3;cone.add(fill,edge);
 for(const m of [turn,turnRim,stem])m.visible=canEdit;

 // ---- viewpoint
 const HOME=new THREE.Vector3(-6.2,0,3.2),target=HOME.clone(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,-100,200),persp=new THREE.PerspectiveCamera(38,1,.5,300);
 let mode='iso',az=0,elv=0,zoom=1,close=false,pose=null,act=null;
 const cam=()=>mode==='iso'?ortho:persp;
 const home=()=>{az=mode==='iso'?Math.PI/4:.42;elv=mode==='iso'?Math.atan(1/Math.SQRT2):.72;zoom=close?2.4:1};
 function render(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const s=gl.getSize(new THREE.Vector2());if(s.x!==w||s.y!==h)gl.setSize(w,h,false);
  // Hold the view still while the camera is dragged, or the point under the pointer would run away from it.
  if(!act||act.k==='orbit'){if(close&&things.get(moving))target.set(things.get(moving).now.x,things.get(moving).now.y+things.get(moving).now.h/2,things.get(moving).now.z);else if(close&&pose)target.set(pose.x,pose.y,pose.z);else target.copy(HOME)}
  const c=cam(),dir=new THREE.Vector3(Math.sin(az)*Math.cos(elv),Math.sin(elv),Math.cos(az)*Math.cos(elv)),a=w/h;
  if(c===ortho){const v=27/zoom*Math.max(1,1.04/a);ortho.left=-v*a;ortho.right=v*a;ortho.top=v;ortho.bottom=-v;c.position.copy(target).addScaledVector(dir,60)}
  else{persp.aspect=a;c.position.copy(target).addScaledVector(dir,75/zoom*Math.max(1,1.04/a))}
  c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld();gl.render(scene,c)}
 function show(p,o){pose=p;const col=p.fixed?COL.fix:COL.cam,g=ground(p.x,p.z)+.05,a=p.dir*Math.PI/180;
  for(const m of [dot,foot,post,stem,turnRim,edge])m.material.color.setHex(col);
  rim.position.set(p.x,p.y,p.z);dot.position.copy(rim.position);foot.position.set(p.x,g,p.z);setLine(post,[p.x,g,p.z],[p.x,p.y,p.z]);
  turn.position.set(p.x+Math.sin(a)*3.4,p.y,p.z-Math.cos(a)*3.4);turnRim.position.copy(turn.position);setLine(stem,[p.x,p.y,p.z],turn.position.toArray());
  ghost.visible=ghostLine.visible=!!p.fixed;if(p.fixed){ghost.position.set(o.x,o.y,o.z);setLine(ghostLine,[o.x,o.y,o.z],[p.x,p.y,p.z])}
  cone.position.copy(rim.position);cone.rotation.set(p.pitch,-a,0);const r=8,x=Math.tan(p.fov*Math.PI/360)*r,y=x*.75;[[0,0,0],[-x,y,-r],[x,y,-r],[x,-y,-r],[-x,-y,-r]].forEach((v,i)=>cg.attributes.position.setXYZ(i,...v));cg.attributes.position.needsUpdate=true;
  if(!canvas.hidden)render()}

 // ---- pointer: drag the camera or its handle; drag elsewhere to turn the view; pinch or wheel to zoom
 const ray=new THREE.Raycaster(),down=new Map();let pinch=null;
 const aim=e=>{const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam())};
 const near=(e,m)=>{const r=canvas.getBoundingClientRect(),v=m.position.clone().project(cam());return Math.hypot((v.x+1)/2*r.width+r.left-e.clientX,(1-v.y)/2*r.height+r.top-e.clientY)};
 const level=e=>{aim(e);const q=new THREE.Vector3();return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-pose.y),q)};
 const grab=e=>{if(!canEdit||!pose||moving!==null)return null;const a=near(e,turn),b=near(e,dot);return Math.min(a,b)>24?null:a<b?'turn':'move'};
 const over=e=>{aim(e);return ray.intersectObjects([...things.values()].map(t=>t.m))[0]};
 canvas.addEventListener('touchstart',e=>{if(e.touches.length>1||grab(e.touches[0])||moving&&over(e.touches[0])?.object.userData.id===moving)e.preventDefault()},{passive:false});
 const spread=()=>{const [a,b]=[...down.values()];return{d:Math.hypot(a.x-b.x,a.y-b.y),y:(a.y+b.y)/2}};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(down.size===2){act=null;pinch=spread();return}
  const hit=moving!==null&&over(e);if(hit){const id=hit.object.userData.id;
   // A finger first chooses an object and then drags it; a mouse can do both at once.
   if(e.pointerType==='mouse'||id===moving){if(id!==moving&&!on.pick(id))return;const n=things.get(id).now;act={k:'object',x:e.clientX,y:e.clientY,far:0,level:hit.point.y,ox:n.x-hit.point.x,oz:n.z-hit.point.z};return}
   act={k:'orbit',x:e.clientX,y:e.clientY,far:0,id};return}
  const k=grab(e);act={k:k??'orbit',x:e.clientX,y:e.clientY,far:0};if(k){on.start();const q=level(e);if(q){act.ox=pose.x-q.x;act.oz=pose.z-q.z}}};
 canvas.onpointermove=e=>{if(!down.has(e.pointerId)){if(e.pointerType==='mouse'){aim(e);canvas.style.cursor=moving!==null?over(e)?'grab':'move':grab(e)?'grab':ray.intersectObjects(dots)[0]?'pointer':'move'}return}
  down.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&down.size===2){const n=spread();zoomBy(n.d/pinch.d);tilt((n.y-pinch.y)*.008);pinch=n;render();return}
  if(!act)return;const dx=e.clientX-act.x,dy=e.clientY-act.y;act.far+=Math.abs(dx)+Math.abs(dy);act.x=e.clientX;act.y=e.clientY;
  if(act.k==='orbit'){az-=dx*.008;if(mode==='3d')tilt(dy*.006);render();return}
  if(act.k==='object'){if(act.far<4)return;aim(e);const q=new THREE.Vector3();if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-act.level),q))on.place({x:q.x+act.ox,z:q.z+act.oz});return}
  const q=level(e);if(!q)return;on.move(act.k==='move'?{x:q.x+(act.ox??0),z:q.z+(act.oz??0)}:{dir:Math.atan2(q.x-pose.x,-(q.z-pose.z))*180/Math.PI})};
 const up=e=>{down.delete(e.pointerId);if(down.size<2)pinch=null;if(act?.k==='orbit'&&act.far<6&&e.type==='pointerup'&&moving!==null){if(act.id)on.pick(act.id)}else if(act?.k==='orbit'&&act.far<6&&e.type==='pointerup'){aim(e);const h=ray.intersectObjects(dots)[0];if(h)on.spot(h.object.userData.spot)}act=null;render()};
 canvas.onpointerup=canvas.onpointercancel=up;
 const tilt=d=>{elv=Math.min(1.5,Math.max(.12,elv+d))},zoomBy=k=>{zoom=Math.min(8,Math.max(.7,zoom*k))};
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015));render()},{passive:false});
 canvas.onkeydown=e=>{const f={ArrowLeft:()=>az-=.13,ArrowRight:()=>az+=.13,ArrowUp:()=>tilt(.1),ArrowDown:()=>tilt(-.1),'+':()=>zoomBy(1.2),'=':()=>zoomBy(1.2),'-':()=>zoomBy(1/1.2)}[e.key];if(f){e.preventDefault();e.stopPropagation();f();render()}};
 const seen=new ResizeObserver(render);seen.observe(canvas);canvas.addEventListener('webglcontextrestored',render);
 return{show,render,objects,set(m){mode=m;home();render()},follow(v){close=v;zoom=v?2.4:1;render()}}}
