// Golden: src/ui/hud.js stays a move-only refactor of the v1.0.0 file (5543 lines, md5 01f381ad...).
//  move:     every top-level declaration of v1.0.0 hud.js (except createHUD, whose body is meant to change)
//            exists exactly once, byte-identical (minus `export`), across src/ui/hud.js + src/ui/hud/**.
//  api:      the keys of the object createHUD returns are unchanged.
//  contract: for each `const x = createSomething({...})` panel imported by hud.js, every `x.method` hud.js uses
//            is returned by that factory, and every ctx key the factory destructures is passed by hud.js.
// usage: node hud.mjs [projectRoot]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import * as acorn from 'acorn';
import { rootArg } from './lib.mjs';

const ROOT = rootArg();
const TAG = 'v1.0.0';
const parse = (code) => acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const walk = (n, fn) => {
  if (!n || typeof n.type !== 'string') return;
  fn(n);
  for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v.type === 'string') walk(v, fn); }
};
function decls(code) {
  const out = new Map();
  for (const st of parse(code).body) {
    const d = st.type === 'ExportNamedDeclaration' || st.type === 'ExportDefaultDeclaration' ? st.declaration : st;
    if (!d) continue;
    const names = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : [];
    for (const n of names) out.set(n, code.slice(d.start, d.end));
  }
  return out;
}
function apiKeys(code) {
  const fn = parse(code).body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
  const ret = fn?.body.body.findLast((s) => s.type === 'ReturnStatement');
  return ret ? ret.argument.properties.map((p) => p.key?.name ?? '...').sort() : [];
}
const listJs = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const f = join(dir, e.name);
  return e.isDirectory() ? listJs(f) : f.endsWith('.js') ? [f] : [];
}) : []);

const problems = [];
const hudPath = join(ROOT, 'src/ui/hud.js');
const oldCode = execFileSync('git', ['show', `${TAG}:src/ui/hud.js`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const hudCode = readFileSync(hudPath, 'utf8');

// move
const found = new Map();
for (const f of [hudPath, ...listJs(join(ROOT, 'src/ui/hud'))]) {
  for (const [n, src] of decls(readFileSync(f, 'utf8'))) (found.get(n) || found.set(n, []).get(n)).push({ f: f.slice(ROOT.length + 1), src });
}
const oldDecls = decls(oldCode);
for (const [n, src] of oldDecls) {
  if (n === 'createHUD') continue;
  const hits = found.get(n) || [];
  if (hits.length === 0) problems.push(`move: ${n} missing`);
  else if (hits.length > 1) problems.push(`move: ${n} declared ${hits.length} times (${hits.map((h) => h.f).join(', ')})`);
  else if (hits[0].src !== src) problems.push(`move: ${n} changed in ${hits[0].f}`);
}

// api
const oldApi = apiKeys(oldCode).join(','), newApi = apiKeys(hudCode).join(',');
if (oldApi !== newApi) problems.push(`api: createHUD return keys differ\n  ${TAG}: ${oldApi}\n  now: ${newApi}`);

// contract
const hud = parse(hudCode);
const importOf = {};
for (const st of hud.body) if (st.type === 'ImportDeclaration') for (const s of st.specifiers) importOf[s.local.name] = resolve(dirname(hudPath), st.source.value);
const panels = {};
walk(hud, (n) => {
  if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init?.type === 'CallExpression' && n.init.callee.type === 'Identifier'
    && /^create\w+/.test(n.init.callee.name) && importOf[n.init.callee.name]) {
    const arg = n.init.arguments[0];
    panels[n.id.name] = { factory: n.init.callee.name, file: importOf[n.init.callee.name], ctxKeys: arg?.type === 'ObjectExpression' ? arg.properties.map((p) => p.key?.name).filter(Boolean) : null };
  }
});
const used = {};
walk(hud, (n) => { if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && panels[n.object.name]) (used[n.object.name] ||= new Set()).add(n.property.name); });
for (const [v, p] of Object.entries(panels)) {
  let fn; walk(parse(readFileSync(p.file, 'utf8')), (n) => { if (n.type === 'FunctionDeclaration' && n.id?.name === p.factory) fn = n; });
  if (!fn) { problems.push(`contract: factory ${p.factory} not found in ${p.file.slice(ROOT.length + 1)}`); continue; }
  const rets = []; walk(fn.body, (n) => { if (n.type === 'ReturnStatement' && n.argument?.type === 'ObjectExpression') rets.push(n); });
  const retKeys = new Set((rets.at(-1)?.argument.properties || []).map((q) => q.key?.name));
  for (const m of used[v] || []) if (!retKeys.has(m)) problems.push(`contract: hud.js uses ${v}.${m} but ${p.factory} does not return it`);
  const param = fn.params[0];
  if (param?.type === 'ObjectPattern' && p.ctxKeys) for (const q of param.properties) {
    const k = q.key?.name;
    if (k && !p.ctxKeys.includes(k)) problems.push(`contract: ${p.factory} destructures ctx.${k} but hud.js does not pass it`);
  }
}

// No line numbers and no hud.js size here: both change with every split; the names and the verdict do not.
console.log(JSON.stringify({ tag: TAG, decls: [...oldDecls.keys()].sort(), apiKeys: oldApi.split(','), problems }, null, 1));
