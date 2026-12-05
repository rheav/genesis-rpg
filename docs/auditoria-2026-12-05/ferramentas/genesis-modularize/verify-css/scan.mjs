// Independent scanner: top-level CSS items (rules, at-rules, comments) -> plan file; checks splits, coverage, out-final fidelity.
import { readFileSync, existsSync } from 'node:fs';
const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const SC='/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css';
const css=readFileSync(ROOT+'/styles.css','utf8');
const plan=JSON.parse(readFileSync(SC+'/plan-final.json','utf8'));
const L=css.split('\n'); const N=L.length - (L[L.length-1]===''?1:0);
const starts=[0]; for(let i=0;i<css.length;i++) if(css[i]==='\n') starts.push(i+1);
const lineAt=(idx)=>{let lo=0,hi=starts.length-1;while(lo<hi){const m=(lo+hi+1)>>1; if(starts[m]<=idx) lo=m; else hi=m-1;} return lo+1;};
const items=[]; let depth=0, pre='', preStart=-1, top=null;
for(let i=0;i<css.length;i++){
  const c=css[i];
  if(c==='/'&&css[i+1]==='*'){const e=css.indexOf('*/',i+2); if(depth===0&&preStart<0) items.push({kind:'comment',start:lineAt(i),end:lineAt(e+1),text:css.slice(i,e+2).slice(0,70)}); i=e+1; continue;}
  if(c==='"'||c==="'"){let j=i+1; while(css[j]!==c){if(css[j]==='\\')j++; j++;} if(preStart<0&&depth===0)preStart=i; if(depth===0)pre+=css.slice(i,j+1); i=j; continue;}
  if(c==='{'){ if(depth===0){top={kind:'rule',prelude:pre.trim().replace(/\s+/g,' '),start:lineAt(preStart<0?i:preStart)};} depth++; pre=''; preStart=-1; continue;}
  if(c==='}'){ depth--; if(depth===0){top.end=lineAt(i); items.push(top); top=null;} pre=''; preStart=-1; continue;}
  if(c===';'&&depth===0){ if(pre.trim()) items.push({kind:'stmt',prelude:pre.trim(),start:lineAt(preStart),end:lineAt(i)}); pre=''; preStart=-1; continue;}
  if(depth===0){ if(!/\s/.test(c)&&preStart<0) preStart=i; if(preStart>=0) pre+=c; }
}
console.log('lines',N,'depth end',depth,'rules',items.filter(x=>x.kind==='rule'&&!x.prelude.startsWith('@')).length,'at-rules',items.filter(x=>x.kind!=='comment'&&x.prelude.startsWith('@')).map(x=>x.prelude+'@'+x.start).join(' | '),'stmts',items.filter(x=>x.kind==='stmt').length,'comments',items.filter(x=>x.kind==='comment').length);
const owner=new Array(N+2).fill(null);
for(const f of plan) for(const [a,b] of f.ranges) for(let l=a;l<=b;l++){ if(owner[l]) console.log('OVERLAP',l); owner[l]=f.file; }
for(let l=1;l<=N;l++) if(!owner[l]) console.log('UNCOVERED line',l,JSON.stringify(L[l-1]));
for(let l=N+1;l<owner.length;l++) if(owner[l]) console.log('range beyond EOF',l);
for(const it of items){ const s=new Set(); for(let l=it.start;l<=it.end;l++) s.add(owner[l]); if(s.size>1) console.log('SPLIT',it.kind,it.start,it.end,[...s]); }
// a rule sharing a line with another item?
const lineItems=new Map(); for(const it of items) for(let l=it.start;l<=it.end;l++){ (lineItems.get(l)||lineItems.set(l,[]).get(l)).push(it);} 
// boundary comments: comment immediately before a range end (header that belongs to the next section)
for(const f of plan) for(const [a,b] of f.ranges){
  const inR=items.filter(it=>it.start>=a&&it.end<=b);
  const last=inR[inR.length-1]; if(last&&last.kind==='comment') console.log('TRAILING COMMENT at end of',f.file,a+'-'+b,'line',last.start,last.text);
  const first=inR[0]; console.log('range',f.file,a+'-'+b,'first item:',first.kind,first.start,(first.text||first.prelude).slice(0,60));
}
// out-final fidelity: exact concatenation
for(const f of plan){ const p=SC+'/out-final/src/styles/'+f.file; const got=readFileSync(p,'utf8'); const exp=f.ranges.map(([a,b])=>L.slice(a-1,b).join('\n').replace(/^\n+|\n+$/g,'')).join('\n\n')+'\n'; if(got!==exp) console.log('OUT-FINAL MISMATCH',f.file); }
// specificity-free export of rules for cascade analysis
import { writeFileSync } from 'node:fs';
writeFileSync('items.json',JSON.stringify(items,null,0));
