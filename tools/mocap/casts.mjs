// Lists the figures placed from the footage in dist/main.js (every castAt call, and the MCs) as JSON, for place.py.
import {readFileSync} from 'node:fs';
const src=readFileSync('dist/main.js','utf8'),out=[];
const names=src.match(/^const blk=.*$/m)[0].replace('const ','');
const castAt=(t0,t1,o={})=>out.push({id:o.move??t0+'/'+(o.side??0),t0,t1,d:o.d??2.2,side:o.side??0,back:!!o.back,turned:o.ang!==undefined,y:o.y??0,shirt:o.shirt??null});
for(let i=src.indexOf('\ncastAt(');i>=0;i=src.indexOf('castAt(',i)){
 i+=src[i]==='\n'?1:0;let depth=0,j=i+6;do{if(src[j]==='(')depth++;if(src[j]===')')depth--;j++}while(depth);
 new Function('castAt','eyePose',`const ${names} ${src.slice(i,j)}`)(castAt,()=>[]);i=j}
// The MCs' places on stage: [from, to, which MC, x, z, facing].
const mcs=new Function('return '+src.match(/^const mcTrace=(\[\[[\s\S]*?\]\]);/m)[1])();
console.log(JSON.stringify({casts:out,mcs}));
