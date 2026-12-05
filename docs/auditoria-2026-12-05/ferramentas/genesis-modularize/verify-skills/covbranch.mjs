import { readFileSync, readdirSync } from 'node:fs';
const [dir, target, rangesFile] = process.argv.slice(2);
const src = readFileSync(target.replace('file://', ''), 'utf8');
const ls = [0]; for (let i = 0; i < src.length; i++) if (src[i] === '\n') ls.push(i + 1);
let fns; for (const f of readdirSync(dir)) { const j = JSON.parse(readFileSync(dir + '/' + f)); for (const r of j.result) if (r.url === target) fns = r.functions; }
const ranges = fns.flatMap(f => f.ranges);
const countAt = (line) => { const off = ls[line - 1] + src.slice(ls[line - 1]).search(/\S/); let best = null; for (const r of ranges) if (r.startOffset <= off && off < r.endOffset && (!best || r.endOffset - r.startOffset < best.endOffset - best.startOffset)) best = r; return best?.count; };
for (const l of readFileSync(rangesFile, 'utf8').trim().split('\n')) { const [a] = l.split(/\s+/)[0].split('-'); const c = countAt(+a + 1); if (!c) console.log('BRANCH NEVER RUN', l); }
console.log('done');
