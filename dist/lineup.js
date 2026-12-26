// Offsets in the edited camera tapes. These are estimates, not wall-clock times.
// The running order follows DJ Hutcho's review of Entropy III.
// Tempo breaks suggest the early and late joins, but cannot identify a DJ.
export const sets = [
 // Mal's timing of the start of tape 1: 0:00 to 1:48 is before the event, with the sound check; 1:49 to
 // 2:03 shows Mallorca Lee painting the Ultra-Sonic tag in the car park; the event starts at 2:06; the first
 // arrivals file in from 2:30; the first set starts at 3:27. Mal guesses that set is Mr.T, who is also first
 // in the running order in DJ Hutcho's review.
 {name:'Pre-event and sound check',detail:'Before doors · venue setup and sound check',tape:0,sec:0,break:true,intro:true},
 {name:'Mallorca Lee US tag',detail:'Before doors · Mallorca Lee paints the Ultra-Sonic tag',tape:0,sec:109,break:true,intro:true},
 {name:'Event start',detail:'Doors open',tape:0,sec:126,break:true,intro:true},
 {name:'First arrivals',detail:'The first ravers file in through the main entrance',tape:0,sec:150,break:true,intro:true},
 {name:'Mr.T',detail:'Opening jungle set · first set',tape:0,sec:207},
 // Mal: DJ Hutcho is behind the decks at 4:42, and it was Hutcho, not Mr.T, playing at 5:49 while DJ Kev and Daz
 // Willott stood in the DJ box. The DJ on the decks at 3:37 to 3:45 wears a pale top and a cap turned backwards
 // (Mr.T); Hutcho is first seen at 4:34. The changeover is not on the tape, so 4:34 is used.
 {name:'DJ Hutcho',detail:'Techno / trancecore',tape:0,sec:274},
 // Mal: DJ Kev is on the decks at 8:46, 9:24 and 9:48, with Hutcho standing behind him at 9:24. Hutcho is last
 // seen mixing at 6:00 and the changeover is not on camera, so Kev's first sighting at 8:46 is used.
 {name:'DJ Kev',detail:'Jump-up, happy hardcore, trancecore · 2 hr set',tape:0,sec:526},
 // Mal, 26 December 2026: DJ Kev says he, not Paul Holden, played Q-Tex "Power of Love '97" (28:27 to 30:05). Paul
 // Holden is first seen on the decks at 30:24 (Mal). The changeover is not on camera, so the start of the next
 // track at 30:05 is used: an estimate.
 {name:'DJ Paul Holden',detail:'Likely hard house / hardcore',tape:1,sec:147.9,direct:0},
 // The MC introduces "the one and only Ultra-Sonic" on tape 2 at 04:40 to 05:00.
 // UltraSonic's part starts at 32:30 overall (tape 2 04:32), where the camera moves to the stage (Mal).
 {name:'UltraSonic',detail:'Live PA · hardcore / happy hardcore',tape:1,sec:272.5,direct:3859},
 // UltraSonic's set ends at 1:01:56 overall (tape 3 05:56), and Greg Packer follows from there (Mal).
 {name:'Greg Packer',detail:'Jungle / hardcore',tape:2,sec:356,direct:7205},
 {name:'Daz Willott',detail:'Tek house',tape:2,sec:1640},
 {name:'Greg Packer',detail:'Old school breakbeat rave',tape:4,sec:130},
 {name:'Mr.T',detail:'Closing mix · style unknown',tape:5,sec:800},
];
export const paIn=sets[8].direct, paOut=7168, packerIn=sets[9].direct;
const change={name:'Stage change',detail:'After UltraSonic',break:true};
const gap={name:'Between sets',detail:'No DJ set at this point',break:true};
const close={name:'House lights',detail:'End of the night',break:true};
export function currentSet(tape,sec,directTime=null){
 if(directTime!==null){
  if(directTime>=paOut&&directTime<packerIn)return change;
  return sets.findLast(s=>s.direct!==undefined&&directTime>=s.direct)??sets[7];
 }
 if(tape===6&&sec>=157)return close;
 const s=sets.findLast(s=>tape>s.tape||(tape===s.tape&&sec>=s.sec))??sets[0];
 // `end` is only there when a set was marked as stopping before the next one starts (dist/marks.js).
 return s.end&&(tape>s.end.tape||(tape===s.end.tape&&sec>=s.end.sec))?gap:s;
}
export function cueTime(s,starts,extended,duration){
 if(!extended||s.tape===0)return starts[s.tape]+s.sec;
 if(s.direct!==undefined)return starts[1]+s.direct;
 // The extended cut rejoins the camera at tape four, partway through Daz's set.
 return starts[1]+duration+Math.max(0,starts[s.tape]+s.sec-starts[3]);
}
