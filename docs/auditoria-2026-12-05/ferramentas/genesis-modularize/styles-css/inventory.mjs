// Read-only inventory of top-level CSS blocks in styles.css.
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2];
const css = readFileSync(file, 'utf8');
const lineAt = (() => { const starts=[0]; for (let i=0;i<css.length;i++) if (css[i]==='\n') starts.push(i+1); return (idx)=>{ let lo=0,hi=starts.length-1; while(lo<hi){const m=(lo+hi+1)>>1; if(starts[m]<=idx) lo=m; else hi=m-1;} return lo+1; }; })();
const blocks = []; // {start,end,prelude,kind,children}
let depth=0, i=0, buf='', bufStart=-1, stack=[], comments=[];
while (i < css.length) {
  const ch = css[i];
  if (ch==='/' && css[i+1]==='*') { const e = css.indexOf('*/', i+2); comments.push({start:lineAt(i), end:lineAt(e), text: css.slice(i, e+2)}); i = e+2; continue; }
  if (ch==='"' || ch==="'") { let j=i+1; while (j<css.length && css[j]!==ch) { if (css[j]==='\\') j++; j++; } if (bufStart<0) bufStart=i; buf += css.slice(i, j+1); i=j+1; continue; }
  if (ch==='{') { const node={prelude: buf.trim().replace(/\s+/g,' '), start: lineAt(bufStart<0?i:bufStart), children:[], depth}; stack.push(node); depth++; buf=''; bufStart=-1; i++; continue; }
  if (ch==='}') { depth--; const node=stack.pop(); node.end=lineAt(i); if (stack.length) stack[stack.length-1].children.push(node); else blocks.push(node); buf=''; bufStart=-1; i++; continue; }
  if (ch===';' && depth===0) { const t=buf.trim(); if (t) blocks.push({prelude:t, start:lineAt(bufStart), end:lineAt(i), children:[], depth:0}); buf=''; bufStart=-1; i++; continue; }
  if (ch===';') { buf=''; bufStart=-1; i++; continue; }
  if (!/\s/.test(ch) && bufStart<0) bufStart=i;
  buf += ch; i++;
}
if (depth!==0) console.error('UNBALANCED depth', depth);
writeFileSync(process.argv[3], JSON.stringify({blocks, comments}, null, 1));
console.log('top-level blocks', blocks.length, 'comments', comments.length);
