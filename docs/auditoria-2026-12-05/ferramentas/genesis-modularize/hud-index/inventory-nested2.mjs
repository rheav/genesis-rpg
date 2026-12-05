// Inventory of hud.js: top-level decls + createHUD inner decls with closure reads/writes.
import { readFileSync, writeFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const FILE = process.argv[2] || '/Users/rheavictor/Code/apps/genesis-rpg/src/ui/hud.js';
const FACTORY = process.argv[3] || 'createHUD';
const OUT = process.argv[4] || '/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/hud-index/inventory.json';
const code = readFileSync(FILE, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

const L = (n) => `${n.loc.start.line}-${n.loc.end.line}`;
const isFn = (n) => n && /Function/.test(n.type);

function patternNames(p, out = []) {
  if (!p) return out;
  switch (p.type) {
    case 'Identifier': out.push(p.name); break;
    case 'ObjectPattern': for (const pr of p.properties) patternNames(pr.type === 'RestElement' ? pr.argument : pr.value, out); break;
    case 'ArrayPattern': for (const e of p.elements) patternNames(e, out); break;
    case 'RestElement': patternNames(p.argument, out); break;
    case 'AssignmentPattern': patternNames(p.left, out); break;
  }
  return out;
}

function childNodes(node) {
  const out = [];
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'type' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) { for (const x of v) if (x && typeof x.type === 'string') out.push([k, x]); }
    else if (v && typeof v.type === 'string') out.push([k, v]);
  }
  return out;
}

// hoisted var names in function body (not crossing nested functions)
function collectVar(node, out) {
  if (!node || typeof node.type !== 'string') return;
  if (isFn(node)) return;
  if (node.type === 'VariableDeclaration' && node.kind === 'var') for (const d of node.declarations) patternNames(d.id, out);
  for (const [, c] of childNodes(node)) collectVar(c, out);
}
function blockDecls(stmts) {
  const names = [];
  for (const s of stmts) {
    const d = s.type === 'ExportNamedDeclaration' ? s.declaration : s;
    if (!d) continue;
    if (d.type === 'VariableDeclaration' && d.kind !== 'var') for (const x of d.declarations) patternNames(x.id, names);
    if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') names.push(d.id.name);
  }
  return names;
}

// Generic resolver: calls onRef(name, scope, isWrite, node, isMemberWrite) for each identifier ref.
function walk(node, scope, onRef, parent, key) {
  if (!node) return;
  const t = node.type;
  if (isFn(node)) {
    const s = { names: new Set(), parent: scope, fn: node };
    if (node.id && t === 'FunctionExpression') s.names.add(node.id.name);
    for (const p of node.params) patternNames(p, []).forEach((n) => s.names.add(n));
    if (t !== 'ArrowFunctionExpression') s.names.add('arguments');
    const vars = []; collectVar(node.body, vars); vars.forEach((n) => s.names.add(n));
    if (node.body.type === 'BlockStatement') blockDecls(node.body.body).forEach((n) => s.names.add(n));
    // default params may reference outer
    for (const p of node.params) walkPattern(p, s, onRef);
    if (node.body.type === 'BlockStatement') for (const st of node.body.body) walk(st, s, onRef, node.body, 'body');
    else walk(node.body, s, onRef, node, 'body');
    return;
  }
  if (t === 'BlockStatement' || t === 'Program' || t === 'StaticBlock') {
    const s = { names: new Set(blockDecls(node.body)), parent: scope };
    for (const st of node.body) walk(st, s, onRef, node, 'body');
    return;
  }
  if (t === 'SwitchStatement') {
    walk(node.discriminant, scope, onRef, node);
    const all = node.cases.flatMap((c) => c.consequent);
    const s = { names: new Set(blockDecls(all)), parent: scope };
    for (const c of node.cases) { walk(c.test, s, onRef, c); for (const st of c.consequent) walk(st, s, onRef, c); }
    return;
  }
  if (t === 'ForStatement' || t === 'ForInStatement' || t === 'ForOfStatement') {
    const s = { names: new Set(), parent: scope };
    const init = t === 'ForStatement' ? node.init : node.left;
    if (init && init.type === 'VariableDeclaration' && init.kind !== 'var') init.declarations.forEach((d) => patternNames(d.id, []).forEach((n) => s.names.add(n)));
    for (const [k, c] of childNodes(node)) walk(c, s, onRef, node, k);
    return;
  }
  if (t === 'CatchClause') {
    const s = { names: new Set(patternNames(node.param, [])), parent: scope };
    walk(node.body, s, onRef, node, 'body');
    return;
  }
  if (t === 'ClassDeclaration' || t === 'ClassExpression') {
    if (node.superClass) walk(node.superClass, scope, onRef, node);
    walk(node.body, scope, onRef, node);
    return;
  }
  if (t === 'VariableDeclarator') { walkPattern(node.id, scope, onRef, true); walk(node.init, scope, onRef, node, 'init'); return; }
  if (t === 'MemberExpression') { walk(node.object, scope, onRef, node, 'object'); if (node.computed) walk(node.property, scope, onRef, node, 'property'); return; }
  if (t === 'Property' || t === 'PropertyDefinition' || t === 'MethodDefinition') {
    if (node.computed) walk(node.key, scope, onRef, node, 'key');
    if (t === 'Property' && node.shorthand && node.value.type === 'Identifier') { onRef(node.value.name, scope, false, node.value); return; }
    walk(node.value, scope, onRef, node, 'value');
    return;
  }
  if (t === 'LabeledStatement' || t === 'BreakStatement' || t === 'ContinueStatement') { if (node.body) walk(node.body, scope, onRef, node); return; }
  if (t === 'AssignmentExpression') {
    walkPattern(node.left, scope, onRef, true);
    walk(node.right, scope, onRef, node, 'right');
    return;
  }
  if (t === 'UpdateExpression') {
    if (node.argument.type === 'Identifier') onRef(node.argument.name, scope, true, node.argument);
    else walkPattern(node.argument, scope, onRef, true);
    return;
  }
  if (t === 'Identifier') { onRef(node.name, scope, false, node); return; }
  if (t === 'ImportDeclaration' || t === 'ExportNamedDeclaration' && !node.declaration) return;
  for (const [k, c] of childNodes(node)) walk(c, scope, onRef, node, k);
}
function walkPattern(p, scope, onRef, isWrite) {
  if (!p) return;
  switch (p.type) {
    case 'Identifier': if (isWrite) onRef(p.name, scope, true, p); break;
    case 'MemberExpression': {
      // root object mutated
      let o = p; while (o.type === 'MemberExpression') { if (o.computed) walk(o.property, scope, onRef, o); o = o.object; }
      if (o.type === 'Identifier') onRef(o.name, scope, false, o, true); else walk(o, scope, onRef, p);
      break;
    }
    case 'ObjectPattern': for (const pr of p.properties) { if (pr.type === 'RestElement') walkPattern(pr.argument, scope, onRef, isWrite); else { if (pr.computed) walk(pr.key, scope, onRef, pr); walkPattern(pr.value, scope, onRef, isWrite); } } break;
    case 'ArrayPattern': for (const e of p.elements) walkPattern(e, scope, onRef, isWrite); break;
    case 'RestElement': walkPattern(p.argument, scope, onRef, isWrite); break;
    case 'AssignmentPattern': walkPattern(p.left, scope, onRef, isWrite); walk(p.right, scope, onRef, p); break;
  }
}
function resolve(name, scope) { for (let s = scope; s; s = s.parent) if (s.names.has(name)) return s; return null; }

// ---------- top-level inventory
const top = [];
const moduleScope = { names: new Set(blockDecls(ast.body)), parent: null, module: true };
for (const st of ast.body) {
  const d = st.type.startsWith('Export') ? st.declaration || st : st;
  let names = [];
  if (d.type === 'VariableDeclaration') d.declarations.forEach((x) => patternNames(x.id, names));
  else if (d.id) names = [d.id.name];
  top.push({ names, kind: d.type === 'VariableDeclaration' ? d.kind : d.type, exported: st.type.startsWith('Export'), lines: L(st), n: st.loc.end.line - st.loc.start.line + 1 });
}

// module-level deps of each top-level decl (other module names it references)
for (const [i, st] of ast.body.entries()) {
  const refs = new Set();
  walk(st, moduleScope, (name, scope) => { const r = resolve(name, scope); if (r === moduleScope && !top[i].names.includes(name)) refs.add(name); }, null);
  top[i].moduleRefs = [...refs];
}

// ---------- factory inner inventory
const outer = ast.body.find((s) => (s.declaration || s).id?.name === "createHUD"); const factoryStmt = (outer.declaration||outer).body.body.find((s) => s.id?.name === FACTORY);
const factory = factoryStmt.declaration || factoryStmt;
const outerFn=(outer.declaration||outer); const hudScope={names:new Set(),parent:moduleScope};
outerFn.params.forEach(p=>patternNames(p,[]).forEach(n=>hudScope.names.add(n))); blockDecls(outerFn.body.body).forEach(n=>hudScope.names.add(n));
const fScope = { names: new Set(), parent: hudScope, factory: true };
factory.params.forEach((p) => patternNames(p, []).forEach((n) => fScope.names.add(n)));
const fvars = []; collectVar(factory.body, fvars); fvars.forEach((n) => fScope.names.add(n));
blockDecls(factory.body.body).forEach((n) => fScope.names.add(n));

const inner = [];
for (const st of factory.body.body) {
  let names = [], kind = st.type;
  if (st.type === 'VariableDeclaration') { st.declarations.forEach((x) => patternNames(x.id, names)); kind = st.kind + (st.declarations.some((x) => isFn(x.init)) ? ' fn' : ''); }
  else if (st.type === 'FunctionDeclaration') names = [st.id.name];
  const reads = new Set(), writes = new Set(), mut = new Set(), mods = new Set(), hudR = new Set(), hudW = new Set();
  const onRef = (name, scope, isWrite, node, memberWrite) => {
    const r = resolve(name, scope);
    if (r === fScope) {
      if (names.includes(name) && st.type !== 'ExpressionStatement') return;
      if (isWrite) writes.add(name); else reads.add(name);
      if (memberWrite) mut.add(name);
    } else if (r === hudScope) { (isWrite? hudW: hudR).add(name); } else if (r === moduleScope) mods.add(name);
  };
  if (st.type === 'FunctionDeclaration') walk(st, fScope, onRef);
  else if (st.type === 'VariableDeclaration') {
    for (const dcl of st.declarations) {
      // writes to self in initializer are not "closure writes"
      walk(dcl.init, fScope, onRef, dcl, 'init');
    }
  } else walk(st, fScope, onRef);
  const head = code.slice(st.start, Math.min(st.end, st.start + 90)).split('\n')[0];
  inner.push({ names, kind, lines: L(st), n: st.loc.end.line - st.loc.start.line + 1, reads: [...reads].sort(), writes: [...writes].sort(), memberMutates: [...mut].sort(), moduleRefs: [...mods].sort(), hudR: [...hudR].sort(), hudW: [...hudW].sort(), head });
}

// which inner names are written by anyone (mutable closure state)
const writtenBy = {};
for (const it of inner) for (const w of it.writes) (writtenBy[w] ||= []).push(it.names.join(',') || it.head.slice(0, 40));
const mutatedBy = {};
for (const it of inner) for (const w of it.memberMutates) (mutatedBy[w] ||= []).push(it.names.join(',') || it.head.slice(0, 40));

writeFileSync(OUT, JSON.stringify({ top, inner, writtenBy, mutatedBy, factoryLines: L(factoryStmt) }, null, 1));
console.log('top', top.length, 'inner', inner.length, 'factory', L(factoryStmt));
