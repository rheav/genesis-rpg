// Inventory + closure analysis for renderer.js (read-only).
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const FILE = process.argv[2];
const FACTORY = process.argv[3] || 'createRenderer';
const code = readFileSync(FILE, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

const L = (n) => `${n.loc.start.line}-${n.loc.end.line}`;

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

// ---------- top-level inventory ----------
const top = [];
for (const st of ast.body) {
  const n = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
  const exp = st.type === 'ExportNamedDeclaration';
  if (n.type === 'FunctionDeclaration') top.push({ name: n.id.name, kind: 'function', range: L(st), lines: st.loc.end.line - st.loc.start.line + 1, exp, node: n });
  else if (n.type === 'VariableDeclaration') for (const d of n.declarations) top.push({ name: patternNames(d.id).join(','), kind: n.kind, range: L(st), lines: st.loc.end.line - st.loc.start.line + 1, exp, node: d });
  else if (n.type === 'ImportDeclaration') top.push({ name: n.specifiers.map((s) => s.local.name).join(','), kind: 'import', range: L(st), lines: 0, src: n.source.value });
  else top.push({ name: '?', kind: n.type, range: L(st) });
}
const topNames = new Set(top.flatMap((t) => t.name.split(',')));

// ---------- scope-aware reference collector ----------
const SKIP = new Set(['loc', 'start', 'end', 'type', 'range']);
function children(node) {
  const out = [];
  for (const k of Object.keys(node)) {
    if (SKIP.has(k)) continue;
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) { if (c && typeof c.type === 'string') out.push([k, c]); }
    else if (v && typeof v.type === 'string') out.push([k, v]);
  }
  return out;
}
const isFn = (n) => n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';

// collect declarations directly owned by a function body (var + function decls hoisted) and block-level let/const/class
function blockDecls(stmts, fnLevel) {
  const names = [];
  for (const s of stmts) {
    const n = s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s;
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') names.push(n.id.name);
    else if (n.type === 'VariableDeclaration' && (n.kind !== 'var')) for (const d of n.declarations) patternNames(d.id, names);
  }
  if (fnLevel) collectVars(stmts, names);
  return names;
}
function collectVars(node, names) {
  if (Array.isArray(node)) { for (const c of node) collectVars(c, names); return; }
  if (!node || typeof node.type !== 'string') return;
  if (isFn(node)) return;
  if (node.type === 'VariableDeclaration' && node.kind === 'var') for (const d of node.declarations) patternNames(d.id, names);
  for (const [, c] of children(node)) collectVars(c, names);
}

// Walk `root` (a function node). Report each identifier reference that resolves to a binding in `targetScopeNames`
// (i.e. not shadowed by anything inside root). Returns {reads:Set, writes:Set, mutates:Set, calls:Set}
function analyzeRefs(root, targetNames) {
  const res = { reads: new Set(), writes: new Set(), mutates: new Set() };
  const scopes = [];
  const declared = (name) => scopes.some((s) => s.has(name));
  const ref = (name, mode) => {
    if (declared(name)) return;
    if (!targetNames.has(name)) return;
    res[mode].add(name);
  };
  function rootOfMember(m) { while (m.type === 'MemberExpression') m = m.object; return m; }
  function visitPatternWrite(p) {
    if (!p) return;
    switch (p.type) {
      case 'Identifier': ref(p.name, 'writes'); break;
      case 'MemberExpression': { const r = rootOfMember(p); if (r.type === 'Identifier') ref(r.name, 'mutates'); visit(p); break; }
      case 'ObjectPattern': for (const pr of p.properties) { if (pr.type === 'RestElement') visitPatternWrite(pr.argument); else { if (pr.computed) visit(pr.key); visitPatternWrite(pr.value); } } break;
      case 'ArrayPattern': for (const e of p.elements) visitPatternWrite(e); break;
      case 'RestElement': visitPatternWrite(p.argument); break;
      case 'AssignmentPattern': visitPatternWrite(p.left); visit(p.right); break;
    }
  }
  function visitPatternDefaults(p) {
    if (!p) return;
    if (p.type === 'AssignmentPattern') { visit(p.right); visitPatternDefaults(p.left); }
    else if (p.type === 'ObjectPattern') for (const pr of p.properties) { if (pr.computed) visit(pr.key); visitPatternDefaults(pr.type === 'RestElement' ? pr.argument : pr.value); }
    else if (p.type === 'ArrayPattern') for (const e of p.elements) visitPatternDefaults(e);
  }
  function visitFn(fn) {
    const s = new Set();
    if (fn.id && fn.type === 'FunctionExpression') s.add(fn.id.name);
    for (const p of fn.params) patternNames(p, [...[]]).forEach((n) => s.add(n));
    for (const p of fn.params) patternNames(p).forEach((n) => s.add(n));
    if (fn.body.type === 'BlockStatement') blockDecls(fn.body.body, true).forEach((n) => s.add(n));
    scopes.push(s);
    for (const p of fn.params) visitPatternDefaults(p);
    if (fn.body.type === 'BlockStatement') for (const st of fn.body.body) visit(st); else visit(fn.body);
    scopes.pop();
  }
  function visit(node) {
    if (!node || typeof node.type !== 'string') return;
    switch (node.type) {
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': visitFn(node); return;
      case 'BlockStatement': case 'StaticBlock': {
        scopes.push(new Set(blockDecls(node.body, false)));
        for (const st of node.body) visit(st);
        scopes.pop(); return;
      }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const s = new Set();
        const init = node.init || node.left;
        if (init && init.type === 'VariableDeclaration' && init.kind !== 'var') init.declarations.forEach((d) => patternNames(d.id).forEach((n) => s.add(n)));
        scopes.push(s);
        if (node.type === 'ForStatement') { visit(node.init); visit(node.test); visit(node.update); }
        else { if (node.left.type === 'VariableDeclaration') visit(node.left); else visitPatternWrite(node.left); visit(node.right); }
        visit(node.body);
        scopes.pop(); return;
      }
      case 'CatchClause': { const s = new Set(patternNames(node.param)); scopes.push(s); visit(node.body); scopes.pop(); return; }
      case 'VariableDeclarator': visitPatternDefaults(node.id); visit(node.init); return;
      case 'ClassDeclaration': case 'ClassExpression': visit(node.superClass); visit(node.body); return;
      case 'MethodDefinition': case 'PropertyDefinition': if (node.computed) visit(node.key); visit(node.value); return;
      case 'Property': if (node.computed) visit(node.key); visit(node.value); return;
      case 'MemberExpression': visit(node.object); if (node.computed) visit(node.property); return;
      case 'LabeledStatement': visit(node.body); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'AssignmentExpression': visitPatternWrite(node.left); if (node.operator !== '=' && node.left.type === 'Identifier') ref(node.left.name, 'reads'); visit(node.right); return;
      case 'UpdateExpression': if (node.argument.type === 'Identifier') { ref(node.argument.name, 'writes'); ref(node.argument.name, 'reads'); } else visitPatternWrite(node.argument); return;
      case 'Identifier': ref(node.name, 'reads'); return;
      case 'ImportDeclaration': return;
    }
    for (const [, c] of children(node)) visit(c);
  }
  visitFn(root);
  return res;
}

// ---------- top-level dependency graph ----------
const fmt = (s) => [...s].sort().join(', ');
console.log('=== TOP-LEVEL ===');
for (const t of top) {
  let deps = '';
  if (t.node && (t.kind === 'function' || t.node.init)) {
    const fnNode = t.kind === 'function' ? t.node : { type: 'ArrowFunctionExpression', params: [], body: t.node.init };
    const r = analyzeRefs(fnNode, topNames);
    r.reads.delete(t.name);
    deps = fmt(new Set([...r.reads, ...r.writes, ...r.mutates]));
    if (r.writes.size) deps += ` | WRITES: ${fmt(r.writes)}`;
  }
  console.log(`${t.range}\t${t.lines}\t${t.exp ? 'export ' : ''}${t.kind} ${t.name}${t.src ? ' from ' + t.src : ''}\t-> ${deps}`);
}

// ---------- factory inner inventory ----------
const fac = top.find((t) => t.name === FACTORY);
if (fac) {
  const body = fac.node.body.body;
  const inner = [];
  for (const st of body) {
    if (st.type === 'FunctionDeclaration') inner.push({ name: st.id.name, kind: 'function', st, fn: st });
    else if (st.type === 'VariableDeclaration') for (const d of st.declarations) inner.push({ name: patternNames(d.id).join(','), kind: st.kind, st, fn: d.init && isFn(d.init) ? d.init : null, init: d.init });
    else inner.push({ name: '<' + st.type + '>', kind: 'stmt', st });
  }
  const closureNames = new Set(inner.filter((i) => i.kind !== 'stmt').flatMap((i) => i.name.split(',')));
  fac.node.params.forEach((p) => patternNames(p).forEach((n) => closureNames.add(n)));
  const closureFns = new Set(inner.filter((i) => i.fn || i.kind === 'function').map((i) => i.name));
  console.log(`\n=== ${FACTORY} INNER (params: ${fac.node.params.map((p) => patternNames(p)).flat().join(',')}) ===`);
  for (const i of inner) {
    const node = i.fn || (i.init ? { type: 'ArrowFunctionExpression', params: [], body: i.init } : (i.st.type !== 'FunctionDeclaration' ? { type: 'ArrowFunctionExpression', params: [], body: { type: 'BlockStatement', body: [i.st] } } : null));
    let info = '';
    if (node) {
      const r = analyzeRefs(node, closureNames);
      const t = analyzeRefs(node, topNames);
      r.reads.delete(i.name);
      const varsR = [...r.reads].filter((n) => !closureFns.has(n));
      const fnsC = [...r.reads].filter((n) => closureFns.has(n));
      info = `\n      closureVars R: ${fmt(new Set(varsR))}\n      closureVars W: ${fmt(r.writes)}\n      closureVars mutated(member): ${fmt(r.mutates)}\n      calls inner fns: ${fmt(new Set(fnsC))}\n      module syms: ${fmt(new Set([...t.reads]))}`;
    }
    console.log(`  ${L(i.st)}\t${i.st.loc.end.line - i.st.loc.start.line + 1}\t${i.kind} ${i.name}${info}`);
  }
  const ret = body.find((s) => s.type === 'ReturnStatement');
  if (ret) console.log('\nRETURN', L(ret), code.slice(ret.start, ret.end).replace(/\s+/g, ' ').slice(0, 1500));
}
