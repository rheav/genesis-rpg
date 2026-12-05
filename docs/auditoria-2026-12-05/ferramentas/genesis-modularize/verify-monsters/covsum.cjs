const fs=require('fs');const target=process.argv[2];const src=fs.readFileSync(target,'utf8');
const lineStarts=[0];for(let i=0;i<src.length;i++) if(src[i]==='\n') lineStarts.push(i+1);
const lineOf=o=>{let lo=0,hi=lineStarts.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(lineStarts[mid]<=o)lo=mid;else hi=mid-1;}return lo+1;};
const covered=new Int32Array(src.length).fill(-1);
for(const f of fs.readdirSync('cov')){const j=JSON.parse(fs.readFileSync('cov/'+f));for(const s of j.result){if(!s.url.endsWith(process.argv[3]))continue;
 for(const fn of s.functions) for(const r of fn.ranges){ for(let o=r.startOffset;o<r.endOffset&&o<src.length;o++) covered[o]=r.count; } }}
// innermost range wins because V8 lists outer first then nested
const zeroLines=new Set();
for(let o=0;o<src.length;o++){ if(covered[o]===0 && !/\s/.test(src[o])) zeroLines.add(lineOf(o)); }
const arr=[...zeroLines].sort((a,b)=>a-b);
// compress
const out=[];let s=null,p=null;for(const l of arr){if(s===null){s=p=l;continue;} if(l===p+1){p=l;continue;} out.push(s===p?`${s}`:`${s}-${p}`); s=p=l;} if(s!==null) out.push(s===p?`${s}`:`${s}-${p}`);
fs.writeFileSync('uncovered.txt',out.join('\n'));
console.log('uncovered lines',arr.length,'of',lineStarts.length);
