// Independent free-variable / import-assign / unused-import check over the rehearsal copy.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Linter } from '/Users/rheavictor/Code/jullias-place/node_modules/eslint/lib/api.js';
const root = process.argv[2];
const files = [];
(function walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(root);
const linter = new Linter({ configType: 'flat' });
const browserGlobals = Object.fromEntries(['window','document','performance','Math','Map','Set','WeakMap','Array','Object','Number','String','Uint32Array','Uint8Array','Uint8ClampedArray','Float32Array','Int16Array','Int32Array','Uint16Array','Float64Array','Infinity','NaN','console','OffscreenCanvas','ImageData','HTMLCanvasElement','Date','JSON','Symbol','Boolean','Error','TypeError','isFinite','parseInt','parseFloat','Promise','requestAnimationFrame','globalThis','undefined','Image','navigator','structuredClone','Reflect','Proxy','BigInt','queueMicrotask','setTimeout','clearTimeout','RangeError','isNaN','Path2D','devicePixelRatio','location','URL','fetch','DOMMatrix','Intl'].map(k=>[k,'readonly']));
for (const f of files) {
  const code = readFileSync(f, 'utf8');
  const msgs = linter.verify(code, [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: browserGlobals }, rules: { 'no-undef': 'error', 'no-import-assign': 'error', 'no-unused-vars': ['warn', { vars: 'all', args: 'none' }], 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-shadow-restricted-names': 'error' } }], 'm.js');
  for (const m of msgs) console.log(f.replace(root, ''), m.line, m.ruleId, m.message);
}
