// Tracks heard on the seven camera tapes. Times are seconds into each tape.
// The start of each track comes from an audio analysis of the tapes: it marks the
// points where the timbre and harmony change most, so a long mix can move a start
// by 30 seconds or more, and a short blend can be missed. No published tracklist
// for Entropy III has been found, so most tracks wait for an ID.
// `likely:true` marks a best guess rather than a confirmed ID.
// To name a track, fill in artist and title, e.g.
//   {sec:290,artist:'Artist',title:'Track title',by:'Shazam'},
// Add a `by` note saying how it was identified (Shazam, attendee, ear).
export const tracks=[
 // Tape 1 · doors, Mr.T, DJ Hutcho, DJ Kev
 [{sec:60},{sec:110},{sec:290},{sec:484},{sec:618},{sec:890},{sec:1018},{sec:1126},{sec:1338},{sec:1517},{sec:1619}],
 // Tape 2 · Paul Holden, UltraSonic
 [{sec:0},{sec:58},{sec:146},{sec:322},{sec:416},{sec:550},{sec:649},{sec:766},{sec:946},{sec:1091,artist:'Ultra-Sonic',title:'Check Your Head',likely:true,by:'named by Mal, matched to the “rev heads, petrol heads, acid heads, techno heads” vocal at 20:00'},{sec:1262},{sec:1386},{sec:1646}],
 // Tape 3 · UltraSonic, Greg Packer, Daz Willott
 [{sec:0},{sec:196},{sec:287},{sec:426},{sec:667},{sec:748},{sec:991},{sec:1222},{sec:1486},{sec:1626}],
 // Tape 4 · late night
 [{sec:0},{sec:156},{sec:246},{sec:432},{sec:609},{sec:700},{sec:832},{sec:954},{sec:1129},{sec:1317},{sec:1438},{sec:1598}],
 // Tape 5 · Greg Packer, old school
 [{sec:0},{sec:370},{sec:462}],
 // Tape 6 · final sets
 [{sec:0},{sec:76},{sec:171},{sec:362},{sec:462},{sec:604},{sec:988},{sec:1198},{sec:1357},{sec:1518}],
 // Tape 7 · last tracks
 [{sec:0},{sec:130,title:'“Straight Outta Compton” vocal · track ID needed',by:'vocal heard on tape from 03:00'}],
];
// Numbered across the night so a track can be referred to as "track 23".
let n=0;
for(const tape of tracks)for(const t of tape)t.number=++n;
export const trackCount=n;
export function trackName(t){
 return (t.artist&&t.title?t.artist+' – '+t.title:t.title||t.artist||'ID needed')+(t.likely?' (likely)':'');
}
export function currentTrack(tape,sec){
 return tracks[tape]?.findLast(t=>sec>=t.sec)??null;
}

// Tracks Mal remembers from the night that have not yet been matched to a tape time.
export const remembered=[
 {artist:'Ultra-Sonic',title:'Annihilating Rhythm (parts 1 and 2)',note:'UltraSonic live PA'},
 {artist:'Q-Tex',title:'Power of Love (’97 mix)'},
 {artist:'Charly Lownoise & Mental Theo',title:'Wonderful Days'},
 {artist:'Positive',title:'Love Nation'},
 {artist:'Fabulous Baker Boys',title:'Oh Boy'},
 {artist:'Ruff Kutz',title:'The Kemist'},
 {title:'Silk Cuts 6'},
];
