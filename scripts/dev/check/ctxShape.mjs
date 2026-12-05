// Shape of the combat context (plan step 80). createCombatCtx(app) must return the same keys, in the same order, with
// the same kind (get / method / value), all own and enumerable, as the literal `const combatCtx = { ... }` that boot()
// held in src/main.js at REF: monsters.js spreads it ({ ...ctx, player }), so a getter turned into a value, a lost key
// or a non-enumerable one would change behaviour silently. Runs in Node: createCombatCtx does not touch the DOM.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as acorn from 'acorn';
import { ROOT } from '../lib/esm.mjs';

// The plan's reference. The v1.1 fixes changed some of the literal's bodies, not its keys or their kinds.
const REF = 'v1.0.0';
const code = execFileSync('git', ['show', `${REF}:src/main.js`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
const boot = ast.body.find((n) => n.type === 'FunctionDeclaration' && n.id.name === 'boot');
const lit = boot?.body.body
  .flatMap((s) => (s.type === 'VariableDeclaration' ? s.declarations : []))
  .find((d) => d.id.name === 'combatCtx' && d.init?.type === 'ObjectExpression')?.init;
if (!lit) {
  console.error(`[ctxShape] FAIL: no \`const combatCtx = { ... }\` in boot() at ${REF}:src/main.js`);
  process.exit(1);
}
const kindOf = (p) => (p.kind === 'get' ? 'get' : p.kind === 'set' ? 'set' : p.method ? 'method' : 'value');
const want = lit.properties.map((p) => `${p.key.name ?? p.key.value}:${kindOf(p)}`);

const { createCombatCtx } = await import(pathToFileURL(join(ROOT, 'src/app/combatCtx.js')).href);
// stubs are plain objects, so a function-valued own property can only be one of the literal's methods
const app = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (t[k] = {})) });
const ctx = createCombatCtx(app);
const bad = [];
const got = Object.entries(Object.getOwnPropertyDescriptors(ctx)).map(([k, d]) => {
  if (!d.enumerable) bad.push(`${k} is not enumerable`);
  const kind = d.get ? 'get' : d.set ? 'set' : typeof d.value === 'function' ? 'method' : 'value';
  return `${k}:${kind}`;
});
if (Object.getPrototypeOf(ctx) !== Object.prototype) bad.push('the context is not a plain object');
if (got.join(',') !== want.join(',')) {
  const n = Math.max(got.length, want.length);
  for (let i = 0; i < n; i++) if (got[i] !== want[i]) { bad.push(`key #${i}: ${REF} ${want[i] ?? '<none>'}, now ${got[i] ?? '<none>'}`); break; }
}
bad.forEach((b) => console.error(b));
console.log(`[ctxShape] ${bad.length ? 'FAIL' : 'PASS'}: ${got.length} keys vs ${want.length} at ${REF}, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
