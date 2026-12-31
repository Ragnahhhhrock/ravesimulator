// Turns DJ Rousa's tracklist (dj-rousa.txt, kept exactly as it was sent) into dist/tracklist.js.
// For a new version: replace dj-rousa.txt and run `node tools/tracklist/build.mjs`. It stops and says what is wrong if
// two tracks overlap, a time makes no sense, or a fix in fixes.json no longer matches a line and should be removed.
//   fixes.json   lines that conflict with their neighbours, and what is used instead ("use": null leaves the line out)
//   links.json   YouTube videos found for tracks that have no link in the list, by the track's name
import {readFileSync,writeFileSync} from 'node:fs';
import {sets} from '../../dist/lineup.js';
const file=name=>new URL(name,import.meta.url),json=name=>JSON.parse(readFileSync(file(name),'utf8'));
const NIGHT=2*3600+33*60+57,fixes=json('fixes.json'),links=json('links.json');
const problems=[],tracks=[],used=new Set(),linked=new Set();
const plain=s=>s.toLowerCase().replace(/[^a-z]/g,'').replace(/^dj/,'');
const seconds=t=>t.split(':').reduce((a,x)=>a*60+Number(x),0);
const video=url=>/(?:v=|youtu\.be\/)([\w-]{11})/.exec(url)?.[1];
let set=0;
// A heading or a note that names the next DJ starts that DJ's set. Any other note is only a note.
function heading(text){
 const name=plain(text.replace(/^[#\s-]+/,'').replace(/^this is\s+/i,'').replace(/\(.*$|-+\s*$/g,''));
 if(!name||name===plain(sets[set].name))return;
 const next=sets.findIndex((s,k)=>k>set&&plain(s.name)===name);
 if(next>0)set=next;
}
for(let line of readFileSync(file('dj-rousa.txt'),'utf8').split(/\r?\n/).map(l=>l.trim())){
 if(!line)continue;
 const fix=fixes.find(f=>f.line===line);
 if(fix){used.add(fix);if(!fix.use)continue;line=fix.use}
 if(/^(#|--)/.test(line)){heading(line);continue}
 const m=/^(\d+:\d\d:\d\d)\s*-\s*(\d+:\d\d:\d\d)\s*\|\s*([^|]+?)\s*(?:\|\s*(\S+))?((?:\s*~(?:start|end))*)$/.exec(line.replace(/[\u200e\u200f]/g,''));
 if(!m){problems.push('Cannot read: '+line);continue}
 const marks=(m[3].match(/~(start|end)/g)||[]).join()+m[5],text=m[3].replace(/\s*~(start|end)/g,'').replace(/\s*[–—]\s*|(?<=\S)-\s+|\s+-\s+/g,' - ').replace(/\s+/g,' ').trim();
 const t={from:seconds(m[1]),to:seconds(m[2]),set};
 if(marks.includes('start'))t.aboutFrom=true;
 if(marks.includes('end'))t.aboutTo=true;
 if(!/^id needed$/i.test(text))t.name=text;
 if(m[4]){
  t.video=video(m[4]);if(!t.video)problems.push('Not a YouTube video: '+line);
  const at=/[?&]t=(\d+)/.exec(m[4]);if(at)t.videoAt=Number(at[1]);
 }
 else if(links[text]){t.video=links[text];linked.add(text)}
 const last=tracks.at(-1);
 if(t.to<=t.from||t.to>NIGHT)problems.push('Times make no sense: '+line);
 if(last&&t.from<last.to)problems.push('Overlaps the track before it: '+line);
 tracks.push(t);
}
for(const f of fixes)if(!used.has(f))problems.push('Fix no longer needed, remove it: '+f.line);
for(const n in links)if(!linked.has(n))console.warn('Link not used: '+n);
if(problems.length){console.error(problems.join('\n'));process.exit(1)}
const row=t=>' {'+Object.entries(t).map(([k,v])=>k+':'+(typeof v==='string'?JSON.stringify(v):v)).join(',')+'}';
writeFileSync(new URL('../../dist/tracklist.js',import.meta.url),`// The tracks played on the night, by DJ Rousa. This is the only track list the site uses.
// Made by tools/tracklist/build.mjs from DJ Rousa's own file; change that file and run it again instead of editing here.
// from and to are seconds on the whole night's timeline. A track plays from one up to the other, and nothing plays in
// between. set is its place in lineup.js. A track with no name still needs an ID. aboutFrom and aboutTo mark estimates.
export const credit='DJ Rousa';
export const tracks=[
${tracks.map(row).join(',\n')}
];
`);
const named=tracks.filter(t=>t.name);
console.log(`${tracks.length} tracks, ${named.length} named, ${named.filter(t=>t.video).length} with a video`);
console.log('No video: '+named.filter(t=>!t.video).map(t=>t.name).join(' | '));
