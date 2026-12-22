// Offsets in the edited camera tapes. These are estimates, not wall-clock times.
// The running order follows DJ Hutcho's review of Entropy III.
// Tempo breaks suggest the early and late joins, but cannot identify a DJ.
export const sets = [
 // The first minute of tape 1 is the venue being set up before the event, with no music (Mal).
 {name:'Intro',detail:'Before doors · venue setup, no music',tape:0,sec:0,break:true,intro:true},
 {name:'Mr.T',detail:'Opening jungle set',tape:0,sec:60},
 {name:'DJ Hutcho',detail:'Techno / trancecore',tape:0,sec:460},
 {name:'DJ Kev',detail:'Jump-up, happy hardcore, trancecore · 2 hr set',tape:0,sec:1030},
 {name:'DJ Paul Holden',detail:'Likely hard house / hardcore',tape:1,sec:0,direct:0},
 // The MC introduces "the one and only Ultra-Sonic" on tape 2 at 04:40 to 05:00.
 // UltraSonic's part starts at 32:30 overall (tape 2 04:32), where the camera moves to the stage (Mal).
 {name:'UltraSonic',detail:'Live PA · hardcore / happy hardcore',tape:1,sec:272.5,direct:3859},
 // UltraSonic's set ends at 1:01:56 overall (tape 3 05:56), and Greg Packer follows from there (Mal).
 {name:'Greg Packer',detail:'Jungle / hardcore',tape:2,sec:356,direct:7205},
 {name:'Daz Willott',detail:'Tek house',tape:2,sec:1640},
 {name:'Greg Packer',detail:'Old school breakbeat rave',tape:4,sec:130},
 {name:'Mr.T',detail:'Closing mix · style unknown',tape:5,sec:800},
];
export const paIn=sets[5].direct, paOut=7168, packerIn=sets[6].direct;
const change={name:'Stage change',detail:'After UltraSonic',break:true};
const close={name:'House lights',detail:'End of the night',break:true};
export function currentSet(tape,sec,directTime=null){
 if(directTime!==null){
  if(directTime>=paOut&&directTime<packerIn)return change;
  return sets.findLast(s=>s.direct!==undefined&&directTime>=s.direct)??sets[4];
 }
 if(tape===6&&sec>=157)return close;
 return sets.findLast(s=>tape>s.tape||(tape===s.tape&&sec>=s.sec))??sets[0];
}
export function cueTime(s,starts,extended,duration){
 if(!extended||s.tape===0)return starts[s.tape]+s.sec;
 if(s.direct!==undefined)return starts[1]+s.direct;
 // The extended cut rejoins the camera at tape four, partway through Daz's set.
 return starts[1]+duration+Math.max(0,starts[s.tape]+s.sec-starts[3]);
}
