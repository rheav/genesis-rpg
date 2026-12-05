import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
const files = walk(join(ROOT, 'src'));
const src = Object.fromEntries(files.map((f) => [f, readFileSync(f, 'utf8')]));
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
let unusedExt = [], deadTotally = [];
for (const f of files) {
  const re = /^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm;
  let m;
  while ((m = re.exec(src[f]))) {
    const name = m[1];
    const wr = new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`, 'g');
    let ext = 0;
    for (const g of files) if (g !== f) ext += (src[g].match(wr) || []).length;
    ext += (html.match(wr) || []).length;
    const internal = (src[f].match(wr) || []).length - 1;
    if (ext === 0) (internal === 0 ? deadTotally : unusedExt).push(`${relative(ROOT, f)}:${src[f].slice(0, m.index).split('\n').length} ${name}${internal ? ' (internal uses: ' + internal + ')' : ''}`);
  }
}
console.log('EXPORTS NEVER REFERENCED ANYWHERE ELSE (dead):', deadTotally.length); deadTotally.forEach((x) => console.log('  ' + x));
console.log('EXPORTS ONLY USED INSIDE THEIR OWN FILE:', unusedExt.length); unusedExt.forEach((x) => console.log('  ' + x));
