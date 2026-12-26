// Every track heard on the seven camera tapes, with where it starts and ends. Times are
// seconds into each tape. Found by analysing the tape audio (scripts/track-boundaries.py):
// a track change shows up as a lasting shift in harmony, timbre and rhythm. Where two
// tracks are mixed together, the next track starts before the last one ends, and `mix`
// is how many seconds they overlap. The camera stopped between shots, so a track can
// also end at a cut.
// `start` says how sure the start is:
//   'id'     a track ID comment that matches a change in the audio
//   'set'    a set change Mal timed
//   'strong' a clear change in the audio
//   'weak'   a smaller change in the audio; could be a breakdown within one track
//   'tape'   the start of a camera tape
// Names come from track ID comments on the site (dist/comments.js), not from this file.
// IDs with no matching change in the audio within 12 s were not used to place a start,
// because some were saved while the comment clock was stuck on the Vimeo recording:
// tape 1 09:16, tape 2 00:30 and 03:12, tape 3 01:17 and 22:33, tape 4 10:35 and
// 24:34, tape 6 12:16.
export const tracks=[
 // Tape 1 · doors, Mr.T, DJ Hutcho, DJ Kev
 [{sec:60,end:109,start:'set'},
  // Mal: the first set starts at 3:27, so this track is started there by hand.
  {sec:207,end:252,start:'set'},
  {sec:252,end:368,start:'weak'},
  {sec:368,end:489,start:'strong'},
  {sec:466,end:527,mix:23,start:'id'},
  {sec:514,end:594,mix:13,start:'id'},
  {sec:583,end:617,mix:11,start:'weak'},
  {sec:617,end:750,start:'strong'},
  {sec:750,end:810,start:'strong'},
  {sec:810,end:1018,start:'id'},
  {sec:1018,end:1061,start:'id'},
  {sec:1061,end:1125,start:'strong'},
  {sec:1125,end:1175,start:'weak'},
  {sec:1175,end:1254,start:'weak'},
  {sec:1254,end:1420,start:'strong'},
  {sec:1420,end:1494,start:'id'},
  {sec:1488,end:1578,mix:6,start:'weak'},
  {sec:1578,end:1620,start:'strong'},
  {sec:1620,end:1677,start:'weak'}],
 // Tape 2 · DJ Kev (to 30:05), Paul Holden, UltraSonic
 [{sec:0,end:71,start:'tape'},
  {sec:61,end:140,mix:10,start:'weak'},
  {sec:140,end:272.5,start:'id'},
  {sec:272.5,end:307,start:'set'},
  {sec:307,end:424,start:'strong'},
  {sec:424,end:516,start:'weak'},
  {sec:516,end:571,start:'weak'},
  {sec:558,end:743,mix:13,start:'weak'},
  {sec:743,end:817,start:'strong'},
  {sec:817,end:851,start:'weak'},
  {sec:851,end:918,start:'id'},
  {sec:918,end:968,start:'weak'},
  {sec:968,end:1009,start:'strong'},
  {sec:999,end:1061,mix:10,start:'weak'},
  {sec:1061,end:1090,start:'weak'},
  {sec:1090,end:1200,start:'weak'},
  {sec:1173,end:1262,mix:27,start:'strong'},
  {sec:1262,end:1384,start:'id'},
  {sec:1384,end:1487,start:'strong'},
  {sec:1475,end:1509,mix:12,start:'id'},
  {sec:1509,end:1681,start:'weak'}],
 // Tape 3 · UltraSonic, Greg Packer, Daz Willott
 [{sec:0,end:33,start:'tape'},
  {sec:33,end:85,start:'strong'},
  {sec:85,end:126,start:'strong'},
  {sec:126,end:215,start:'weak'},
  {sec:215,end:263,start:'weak'},
  {sec:263,end:289,start:'weak'},
  {sec:289,end:356,start:'strong'},
  {sec:356,end:429,start:'set'},
  {sec:429,end:590,start:'weak'},
  {sec:590,end:668,start:'weak'},
  {sec:660,end:759,mix:8,start:'weak'},
  {sec:759,end:991,start:'strong'},
  {sec:991,end:1222,start:'id'},
  {sec:1222,end:1251,start:'strong'},
  {sec:1251,end:1330,start:'id'},
  {sec:1330,end:1485,start:'weak'},
  {sec:1485,end:1628,start:'strong'},
  {sec:1628,end:1719,start:'weak'},
  {sec:1719,end:1743,start:'id'}],
 // Tape 4 · late night
 [{sec:0,end:164,start:'tape'},
  {sec:155,end:367,mix:9,start:'weak'},
  {sec:367,end:412,start:'strong'},
  {sec:412,end:471,start:'weak'},
  {sec:471,end:725,start:'weak'},
  {sec:725,end:833,start:'weak'},
  {sec:833,end:911,start:'strong'},
  {sec:911,end:940,start:'id'},
  {sec:940,end:994,start:'strong'},
  {sec:994,end:1019,start:'id'},
  {sec:1019,end:1185,start:'weak'},
  {sec:1185,end:1317,start:'weak'},
  {sec:1317,end:1419,start:'strong'},
  {sec:1419,end:1536,start:'strong'},
  {sec:1536,end:1561,start:'weak'},
  {sec:1561,end:1731,start:'strong'}],
 // Tape 5 · Greg Packer, old school
 [{sec:0,end:30,start:'tape'},
  {sec:23,end:172,mix:7,start:'id'},
  {sec:172,end:197,start:'weak'},
  {sec:197,end:369,start:'strong'},
  {sec:369,end:437,start:'weak'},
  {sec:437,end:462,start:'weak'},
  {sec:462,end:497,start:'strong'},
  {sec:497,end:559,start:'strong'}],
 // Tape 6 · final sets
 [{sec:0,end:51,start:'tape'},
  {sec:51,end:77,start:'weak'},
  {sec:77,end:111,start:'strong'},
  {sec:111,end:187,start:'weak'},
  {sec:157,end:313,mix:30,start:'strong'},
  {sec:313,end:614,start:'strong'},
  {sec:614,end:656,start:'strong'},
  {sec:656,end:991,start:'weak'},
  {sec:991,end:1063,start:'weak'},
  {sec:1036,end:1230,mix:27,start:'weak'},
  {sec:1230,end:1280,start:'weak'},
  {sec:1280,end:1358,start:'weak'},
  {sec:1358,end:1431,start:'weak'},
  {sec:1431,end:1511,start:'strong'},
  {sec:1511,end:1687,start:'weak'}],
 // Tape 7 · last track. Mal had the short track that followed it (from 02:02) removed, so this one runs to the end.
 [{sec:0,end:155.9,start:'tape'}]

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

// Tracks Mal remembers from the night that have not yet been named in a track ID comment.
export const remembered=[
 {artist:'Fabulous Baker Boys',title:'Oh Boy'},
];
