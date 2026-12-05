import { readFileSync, readdirSync } from 'node:fs';
const dir = process.argv[2], target = process.argv[3];
const src = readFileSync(target.replace('file://', ''), 'utf8');
const lineStart = [0]; for (let i = 0; i < src.length; i++) if (src[i] === '\n') lineStart.push(i + 1);
const lineOf = (off) => { let lo = 0, hi = lineStart.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lineStart[m] <= off) lo = m; else hi = m - 1; } return lo + 1; };
let fns;
for (const f of readdirSync(dir)) { const j = JSON.parse(readFileSync(dir + '/' + f)); for (const r of j.result) if (r.url === target) fns = r.functions; }
// line counts: apply ranges in order (outer first), innermost wins
const cnt = new Array(lineStart.length + 2).fill(null);
const ranges = fns.flatMap(f => f.ranges).sort((a, b) => (a.startOffset - b.startOffset) || (b.endOffset - a.endOffset));
for (const r of ranges) for (let l = lineOf(r.startOffset); l <= lineOf(Math.max(r.startOffset, r.endOffset - 1)); l++) cnt[l] = r.count;
const zeroFns = fns.filter(f => f.functionName && f.ranges[0].count === 0).map(f => `${f.functionName}@${lineOf(f.ranges[0].startOffset)}`);
let code = 0, zero = 0; const lines = src.split('\n');
for (let l = 1; l <= lines.length; l++) { const t = lines[l - 1].trim(); if (!t || t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue; code++; if (cnt[l] === 0) zero++; }
console.log('code lines', code, 'never executed', zero, ((zero / code) * 100).toFixed(1) + '%');
console.log('named functions never called:', zeroFns.join(', '));
