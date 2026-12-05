// Conservative cascade-flip finder: pairs whose relative order the plan inverts, same specificity, same pseudo-element, overlapping properties.
import { readFileSync } from 'node:fs';
const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const SC='/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/styles-css';
const css=readFileSync(ROOT+'/styles.css','utf8'); const L=css.split('\n');
const plan=JSON.parse(readFileSync(SC+'/'+(process.env.PLAN||'plan-final.json')+'','utf8'));
const items=JSON.parse(readFileSync('items.json','utf8'));
const pos=new Map(); const own=new Map(); let k=0; for(const f of plan) for(const [a,b] of f.ranges) for(let l=a;l<=b;l++){pos.set(l,k++); own.set(l,f.file);} 
const splitTop=(s)=>{const out=[];let d=0,cur='';for(const c of s){if(c==='('||c==='[')d++; if(c===')'||c===']')d--; if(c===','&&d===0){out.push(cur.trim());cur='';} else cur+=c;} out.push(cur.trim()); return out;};
function spec(sel){ let a=0,b=0,c=0; let s=sel;
  // :not/:is/:has -> max of args; :where -> 0
  s=s.replace(/:where\((?:[^()]|\([^()]*\))*\)/g,'');
  s=s.replace(/:(not|is|has)\(((?:[^()]|\([^()]*\))*)\)/g,(m,fn,args)=>{const sp=splitTop(args).map(spec).sort((x,y)=>x[0]-y[0]||x[1]-y[1]||x[2]-y[2]).pop(); a+=sp[0];b+=sp[1];c+=sp[2]; return ' ';});
  a+=(s.match(/#[\w-]+/g)||[]).length; s=s.replace(/#[\w-]+/g,' ');
  b+=(s.match(/\.[\w-]+/g)||[]).length; s=s.replace(/\.[\w-]+/g,' ');
  b+=(s.match(/\[[^\]]*\]/g)||[]).length; s=s.replace(/\[[^\]]*\]/g,' ');
  c+=(s.match(/::[\w-]+/g)||[]).length; s=s.replace(/::[\w-]+/g,' ');
  c+=(s.match(/:(before|after|first-line|first-letter)\b/g)||[]).length; s=s.replace(/:(before|after|first-line|first-letter)\b/g,' ');
  b+=(s.match(/:[\w-]+(\([^)]*\))?/g)||[]).length; s=s.replace(/:[\w-]+(\([^)]*\))?/g,' ');
  c+=(s.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g)||[]).length;
  return [a,b,c]; }
function subject(sel){ const parts=sel.trim().split(/\s*[\s>+~]\s*/); const last=parts[parts.length-1]; const pe=(last.match(/::?(before|after|placeholder|selection|[\w-]+(?=$))/)||[''])[0];
  return { classes:(last.replace(/:not\([^)]*\)/g,'').match(/\.[\w-]+/g)||[]).map(x=>x.slice(1)), ids:(last.match(/#[\w-]+/g)||[]), tag:(last.match(/^[a-zA-Z][\w-]*/)||[''])[0], pe:/::?before/.test(last)?'before':/::?after/.test(last)?'after':/::[\w-]+/.test(last)?last.match(/::[\w-]+/)[0]:'' , last}; }
function decls(it){ const body=L.slice(it.start-1,it.end).join('\n'); const inner=body.slice(body.indexOf('{')+1,body.lastIndexOf('}')).replace(/\/\*[\s\S]*?\*\//g,''); const o={}; for(const d of inner.split(';')){const i=d.indexOf(':'); if(i>0) o[d.slice(0,i).trim().toLowerCase()]=d.slice(i+1).trim();} return o; }
const ov=(p,q)=>{ if(p===q) return true; if(p.startsWith('--')||q.startsWith('--')) return false; if(p==='all'||q==='all') return true;
  const ins=['top','left','right','bottom']; if((p==='inset'&&ins.includes(q))||(q==='inset'&&ins.includes(p))) return true;
  if((p==='gap'&&/^(row|column)-gap$/.test(q))||(q==='gap'&&/^(row|column)-gap$/.test(p))) return true;
  if(/^place-/.test(p)&&q.endsWith(p.slice(6))) return true; if(/^place-/.test(q)&&p.endsWith(q.slice(6))) return true;
  return q.startsWith(p+'-')||p.startsWith(q+'-'); };
const rules=items.filter(it=>it.kind==='rule'&&!it.prelude.startsWith('@')).map(it=>({it,sels:splitTop(it.prelude),d:decls(it),p:pos.get(it.start),f:own.get(it.start)}));
const out=[];
for(let i=0;i<rules.length;i++) for(let j=i+1;j<rules.length;j++){ const A=rules[i],B=rules[j]; if(A.p<B.p) continue;
  const props=[]; for(const p of Object.keys(A.d)) for(const q of Object.keys(B.d)) if(ov(p,q) && !(p===q&&A.d[p]===B.d[q])) props.push(p===q?p:p+'/'+q);
  if(!props.length) continue;
  for(const sa of A.sels) for(const sb of B.sels){ const x=spec(sa).join(), y=spec(sb).join(); if(x!==y) continue; const xa=subject(sa), xb=subject(sb); if(xa.pe!==xb.pe) continue; if(xa.tag&&xb.tag&&xa.tag!==xb.tag) continue; if(xa.ids.length&&xb.ids.length&&xa.ids.join()!==xb.ids.join()) continue;
    out.push(`${A.it.start}[${A.f}] ${sa}  <->  ${B.it.start}[${B.f}] ${sb}  spec=${x} props=${[...new Set(props)].join(',')}`); }
}
console.log(out.join('\n')); console.log('candidates',out.length);
