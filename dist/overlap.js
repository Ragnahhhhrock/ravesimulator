// Only one track plays at any moment (Mal, 2026-12-28). Times set by hand stay as they are: where two named tracks both
// claim a stretch, each is marked with the clash until someone fixes it. Estimates and tracks with no name make room.
const LEAST=20; // seconds a named track with an estimated edge keeps when it makes room; less than that is a clash
const byHand=kind=>kind==='mark';
export function onePerMoment(list){
 for(const e of list)e.clashes=[];
 const order=(a,b)=>a.tape-b.tape||a.sec-b.sec,gone=new Set();
 const cut=(a,b)=>{a.end=b.sec;a.stop=b.start},push=(b,a)=>{b.sec=a.end;b.start=a.stop;b.mix=0};
 const named=list.filter(e=>e.known).sort(order);
 named.forEach((a,k)=>{
  for(const b of named.slice(k+1)){
   const over=Math.min(a.end,b.end)-b.sec;
   if(b.tape!==a.tape||over<=0)continue;
   // Times are given in whole seconds, so less than that is no clash.
   if(a.end-b.sec<1||!byHand(a.stop)&&(!byHand(b.start)&&b.sec>a.sec||b.sec-a.sec>=LEAST))cut(a,b);
   else if(!byHand(b.start)&&b.end-a.end>=LEAST)push(b,a);
   else{const from=b.sec,to=Math.min(a.end,b.end);a.clashes.push({with:b,from,to});b.clashes.push({with:a,from,to})}
  }
 });
 for(const u of list.filter(e=>!e.known).sort(order)){
  const length=u.end-u.sec;let parts=[{sec:u.sec,end:u.end,start:u.start,stop:u.stop,mix:u.mix}];
  for(const n of named){
   if(n.tape!==u.tape||n.end<=u.sec||n.sec>=u.end)continue;
   // Both edges are estimates and the next track is mixed in: the named one ends where it starts.
   if(!byHand(n.stop)&&u.end>n.end&&u.sec-n.sec>=LEAST){cut(n,u);continue}
   parts=parts.flatMap(p=>n.end<=p.sec||n.sec>=p.end?[p]:[
    {...p,end:n.sec,stop:n.start},{...p,sec:n.end,start:n.stop,mix:0}].filter(x=>x.end>x.sec));
  }
  const best=parts.reduce((a,b)=>a&&a.end-a.sec>=b.end-b.sec?a:b,null);
  if(!best||best.end-best.sec<Math.min(3,length))gone.add(u);else Object.assign(u,best);
 }
 const left=list.filter(e=>!gone.has(e)).sort(order);
 left.forEach((a,k)=>{const b=left[k+1];if(b&&b.tape===a.tape&&!a.known&&!b.known&&a.end>b.sec)cut(a,b)});
 return left;
}
