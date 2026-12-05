import { readFileSync } from 'node:fs';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg/';
const all = [];
for (const f of process.argv.slice(2)) {
  const lines = readFileSync(ROOT + f, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)(?:export\s+)?(?:async\s+)?function\s+([\w$]+)\s*\(/) || lines[i].match(/^(\s*)([\w$]+)\s*\([^)]*\)\s*\{\s*$/);
    if (!m || ['if', 'for', 'while', 'switch', 'catch'].includes(m[2])) continue;
    const ind = m[1];
    for (let j = i + 1; j < lines.length; j++) if (lines[j].startsWith(ind + '}') && !lines[j].startsWith(ind + '} ')) { all.push([j - i + 1, `${f}:${i + 1} ${m[2]}`]); break; }
  }
}
all.sort((a, b) => b[0] - a[0]);
console.log(all.slice(0, 22).map(([n, s]) => `${String(n).padStart(5)}  ${s}`).join('\n'));
console.log('functions > 150 lines:', all.filter(([n]) => n > 150).length, '| > 300:', all.filter(([n]) => n > 300).length);
