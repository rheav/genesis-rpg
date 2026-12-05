import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
const root = process.argv[2];
function walk(d, o = []) { for (const e of readdirSync(d)) { const f = join(d, e); statSync(f).isDirectory() ? walk(f, o) : f.endsWith('.js') && o.push(f); } return o; }
const files = walk(join(root, 'src'));
const g = new Map();
for (const f of files) { const c = readFileSync(f, 'utf8'); const deps = [...c.matchAll(/^(?:import|export)[^;]*?from '(\.[^']+)'/gms)].map((m) => resolve(dirname(f), m[1])).filter((p) => p.includes('/src/')); g.set(f, deps); }
const cycles = new Set(); const stack = []; const onStack = new Set(); const done = new Set();
function dfs(n) { stack.push(n); onStack.add(n); for (const d of g.get(n) || []) { if (onStack.has(d)) cycles.add(stack.slice(stack.indexOf(d)).map((x) => x.replace(root + '/src/', '')).join(' -> ')); else if (!done.has(d)) dfs(d); } stack.pop(); onStack.delete(n); done.add(n); }
for (const f of files) if (!done.has(f)) dfs(f);
console.log(cycles.size ? [...cycles].join('\n') : 'no cycles');
