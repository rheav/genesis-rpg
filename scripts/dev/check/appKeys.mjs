// The `app` object of src/main.js boot() (plan step 76 on): `const app = { ... }`, then `Object.assign(app, createX(app))`.
// 1. Every `app.x` (and `const { x } = app`) in src/main.js and src/app/ is a key of the literal or of what a factory
//    returns: a typo would read undefined at runtime, only when that path runs.
// 2. No key comes from two sources: Object.assign would overwrite the first one without a word.
// 3. No factory `createX(app)` captures mutable state at creation in a top-level declaration: fields of S
//    (`const { player } = S`, `const p = app.S.player`), app.hud or app.combatCtx (null until boot fills them in).
//    Those are read when the function runs. S itself and the services never change, so destructuring them is fine.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from 'acorn';
import { ROOT, listFiles, rel, resolveSpec } from '../lib/esm.mjs';

const parse = (abs) => acorn.parse(readFileSync(abs, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const walk = (node, fn) => {
  if (!node || typeof node.type !== 'string') return;
  fn(node);
  for (const k in node) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach((x) => walk(x, fn));
    else if (v && typeof v.type === 'string') walk(v, fn);
  }
};
const isId = (n, name) => n?.type === 'Identifier' && n.name === name;
const keyOf = (p) => (p.type === 'Property' && !p.computed ? p.key.name ?? p.key.value : null);
const objKeys = (obj, where, bad) => obj.properties.map((p) => {
  const k = keyOf(p);
  if (k == null) bad.push(`${where}: spread or computed key, its keys cannot be checked`);
  return k;
}).filter((k) => k != null);

const MAIN = join(ROOT, 'src/main.js');
const bad = [];
const sources = new Map(); // key -> [source label]
const addKey = (k, src) => { if (!sources.has(k)) sources.set(k, []); sources.get(k).push(src); };

// --- keys: the literal and every Object.assign(app, ...) in main.js
const mainAst = parse(MAIN);
const imports = new Map(); // local name -> abs path
for (const n of mainAst.body) {
  if (n.type !== 'ImportDeclaration') continue;
  for (const s of n.specifiers) if (s.type === 'ImportSpecifier') imports.set(s.local.name, resolveSpec(MAIN, n.source.value));
}
let literal = null;
walk(mainAst, (n) => {
  if (n.type === 'VariableDeclarator' && isId(n.id, 'app') && n.init?.type === 'ObjectExpression') literal = n;
});
if (!literal) {
  console.log('[appKeys] PASS: no app object in src/main.js yet');
  process.exit(0);
}
for (const k of objKeys(literal.init, `src/main.js:${literal.loc.start.line}`, bad)) addKey(k, 'app literal');

function factoryReturnKeys(abs, name) {
  const ast = parse(abs);
  let fn = null;
  for (const n of ast.body) {
    const d = n.type === 'ExportNamedDeclaration' ? n.declaration : null;
    if (d?.type === 'FunctionDeclaration' && d.id.name === name) fn = d;
  }
  if (!fn) { bad.push(`${rel(abs)}: no exported function ${name}`); return []; }
  const rets = fn.body.body.filter((s) => s.type === 'ReturnStatement');
  if (rets.length !== 1 || rets[0].argument?.type !== 'ObjectExpression') {
    bad.push(`${rel(abs)}: ${name} must end with one top-level \`return { ... }\` (its keys are what app receives)`);
    return [];
  }
  return objKeys(rets[0].argument, `${rel(abs)}:${rets[0].loc.start.line}`, bad);
}
walk(mainAst, (n) => {
  if (n.type !== 'CallExpression' || n.callee.type !== 'MemberExpression') return;
  if (!isId(n.callee.object, 'Object') || !isId(n.callee.property, 'assign') || !isId(n.arguments[0], 'app')) return;
  const at = `src/main.js:${n.loc.start.line}`;
  for (const a of n.arguments.slice(1)) {
    if (a.type === 'ObjectExpression') objKeys(a, at, bad).forEach((k) => addKey(k, `Object.assign at ${at}`));
    else if (a.type === 'CallExpression' && a.callee.type === 'Identifier' && imports.has(a.callee.name)) {
      const abs = imports.get(a.callee.name);
      factoryReturnKeys(abs, a.callee.name).forEach((k) => addKey(k, `${a.callee.name} (${rel(abs)})`));
    } else bad.push(`${at}: Object.assign(app, …) argument is neither an object literal nor an imported createX(app) call`);
  }
});
for (const [k, srcs] of sources) if (srcs.length > 1) bad.push(`app.${k} comes from ${srcs.length} sources: ${srcs.join(', ')}`);

// --- uses: app.x and `{ x } = app` in main.js and src/app/
const files = [MAIN, ...listFiles(join(ROOT, 'src/app'), ['.js'])];
let uses = 0;
for (const abs of files) {
  const ast = parse(abs);
  const use = (k, line) => {
    uses++;
    if (!sources.has(k)) bad.push(`${rel(abs)}:${line}: app.${k} is not a key of the app literal nor of any factory`);
  };
  walk(ast, (n) => {
    if (n.type === 'MemberExpression' && isId(n.object, 'app')) {
      if (n.computed) bad.push(`${rel(abs)}:${n.loc.start.line}: app[…] cannot be checked; use app.name`);
      else use(n.property.name, n.loc.start.line);
    }
    if (n.type === 'VariableDeclarator' && isId(n.init, 'app') && n.id.type === 'ObjectPattern') {
      for (const p of n.id.properties) {
        const k = keyOf(p);
        if (k == null) bad.push(`${rel(abs)}:${n.loc.start.line}: rest or computed pattern on app cannot be checked`);
        else use(k, n.loc.start.line);
      }
    }
  });

  // --- factories: no capture of mutable state at the top of createX(app)
  if (abs === MAIN) continue;
  for (const st of ast.body) {
    const fn = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
    if (fn?.type !== 'FunctionDeclaration' || !/^create/.test(fn.id.name) || !isId(fn.params[0], 'app')) continue;
    // the object a member chain starts from: app.S.player -> ['app', 'S', 'player']
    const chain = (e) => {
      const out = [];
      while (e?.type === 'MemberExpression' && !e.computed) { out.unshift(e.property.name); e = e.object; }
      if (e?.type !== 'Identifier') return null;
      out.unshift(e.name);
      return out;
    };
    for (const s of fn.body.body) {
      if (s.type !== 'VariableDeclaration') continue;
      for (const d of s.declarations) {
        const c = chain(d.init);
        if (!c) continue;
        const at = `${rel(abs)}:${d.loc.start.line}: ${fn.id.name}`;
        const pattern = d.id.type === 'ObjectPattern';
        const sPath = c[0] === 'S' ? c.slice(1) : c[0] === 'app' && c[1] === 'S' ? c.slice(2) : null;
        if (sPath && (sPath.length || pattern)) bad.push(`${at} captures a field of S at creation; read S.x when the function runs`);
        if (c[0] === 'app' && (c[1] === 'hud' || c[1] === 'combatCtx')) bad.push(`${at} captures app.${c[1]} at creation (null until boot sets it)`);
        if (c.length === 1 && c[0] === 'app' && pattern) {
          for (const p of d.id.properties) {
            const k = keyOf(p);
            if (k === 'hud' || k === 'combatCtx') bad.push(`${at} destructures app.${k} at creation (null until boot sets it)`);
          }
        }
      }
    }
  }
}

bad.forEach((b) => console.error(b));
console.log(`[appKeys] ${bad.length ? 'FAIL' : 'PASS'}: ${sources.size} app keys, ${uses} uses in ${files.length} files, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
