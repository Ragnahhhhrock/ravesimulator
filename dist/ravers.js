// The Ravers counter beside the logo: everyone who has visited, each browser counted once
// (ravers-api.mjs). It stays hidden where the count is unavailable, such as a local server.
const API='/api/ravers',KEY='ravesim-visitor',box=document.getElementById('ravers');
function visitor(){
 // With storage blocked every reload would look like a new raver, so read the total only.
 try{
  let id=localStorage.getItem(KEY);
  if(!id){id=crypto.randomUUID();localStorage.setItem(KEY,id)}
  return id;
 }catch{return null}
}
function show(total){
 document.getElementById('raverCount').textContent=total.toLocaleString('en-AU');
 box.hidden=false;
}
// The camera map shows this page in a frame, which is not a visit.
if(!document.body.classList.contains('shotView'))try{
 const id=visitor();
 const r=await fetch(API,id?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({visitor:id})}:{});
 const {ravers}=await r.json();
 if(r.ok&&Number.isInteger(ravers))show(ravers);
}catch{}
