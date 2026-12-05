import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
const target = resolve(ROOT, process.argv[2]);
function walk(d, o = []) { for (const e of readdirSync(d)) { const f = join(d, e); if (statSync(f).isDirectory()) walk(f, o); else if (/\.m?js$/.test(f)) o.push(f); } return o; }
const files = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'scripts'))];
const used = new Map();
for (const f of files) {
  const ast = espree.parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  for (const st of ast.body) {
    if ((st.type === 'ImportDeclaration' || st.type === 'ExportNamedDeclaration' || st.type === 'ExportAllDeclaration') && st.source && resolve(dirname(f), st.source.value) === target) {
      const names = (st.specifiers || []).map(s => s.imported ? s.imported.name : (s.local?.name ?? s.type));
      console.log(f.replace(ROOT + '/', ''), st.type, names.join(', ') || '*');
      for (const n of names) { if (!used.has(n)) used.set(n, []); used.get(n).push(f.replace(ROOT + '/src/', '')); }
    }
  }
  const txt = readFileSync(f, 'utf8');
  if (/import\(\s*['"][^'"]*skills\.js/.test(txt)) console.log('DYNAMIC import in', f);
}
console.log('\nexternal usage:'); for (const [n, fs] of [...used].sort()) console.log(n.padEnd(36), fs.join(' '));
