// Per-top-level-declaration free-variable check (tighter than file-level undeclared.mjs).
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis), 'undefined', 'window', 'document', 'performance', 'requestAnimationFrame', 'localStorage', 'navigator', 'Image', 'HTMLCanvasElement', 'ImageData', 'arguments', 'OffscreenCanvas']);
function scopeFree(fnNode, outer) {
  // proper-ish lexical scoping: each function/block gets its own scope (var hoisting approximated to function scope)
  const free = new Set();
  const walk = (n, scope, parent, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach((c) => walk(c, scope, parent, key));
    const decl = (p, s) => { if (!p) return; if (p.type === 'Identifier') s.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => decl(q.value || q.argument, s)); else if (p.type === 'ArrayPattern') p.elements.forEach((e) => decl(e, s)); else if (p.type === 'AssignmentPattern') decl(p.left, s); else if (p.type === 'RestElement') decl(p.argument, s); };
    const hoist = (body, s) => { for (const st of body) { if (st.type === 'VariableDeclaration') st.declarations.forEach((d) => decl(d.id, s)); if (st.type === 'FunctionDeclaration') s.add(st.id.name); } };
    if (/Function/.test(n.type)) {
      const s = new Set(); if (n.id) s.add(n.id.name); n.params.forEach((p) => decl(p, s));
      const sc = [...scope, s];
      n.params.forEach((p) => walk(p, sc, n, 'params'));
      if (n.body.type === 'BlockStatement') hoist(n.body.body, s);
      return walk(n.body, sc, n, 'body');
    }
    if (n.type === 'BlockStatement' || n.type === 'Program' || n.type === 'SwitchStatement') { const s = new Set(); hoist(n.body || n.cases.flatMap((c) => c.consequent), s); const sc = [...scope, s]; for (const k of Object.keys(n)) if (!['type','start','end','loc'].includes(k)) walk(n[k], sc, n, k); return; }
    if (n.type === 'ForStatement' || n.type === 'ForOfStatement' || n.type === 'ForInStatement') { const s = new Set(); const init = n.init || n.left; if (init?.type === 'VariableDeclaration') init.declarations.forEach((d) => decl(d.id, s)); const sc = [...scope, s]; for (const k of Object.keys(n)) if (!['type','start','end','loc'].includes(k)) walk(n[k], sc, n, k); return; }
    if (n.type === 'CatchClause') { const s = new Set(); decl(n.param, s); return walk(n.body, [...scope, s], n, 'body'); }
    if (n.type === 'Identifier') {
      if (parent && ((parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent.type === 'Property' && key === 'key' && !parent.computed) || parent.type === 'ExportSpecifier' || parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement')) return;
      if (!scope.some((s) => s.has(n.name)) && !outer.has(n.name) && !GLOBALS.has(n.name)) free.add(n.name);
      return;
    }
    for (const k of Object.keys(n)) if (!['type','start','end','loc'].includes(k)) walk(n[k], scope, n, k);
  };
  walk(fnNode, [], null, null);
  return free;
}
for (const f of process.argv.slice(2)) {
  const ast = acorn.parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  const outer = new Set();
  for (const n of ast.body) {
    if (n.type === 'ImportDeclaration') n.specifiers.forEach((s) => outer.add(s.local.name));
    const d = n.declaration || n;
    if (d.type === 'VariableDeclaration') d.declarations.forEach((x) => outer.add(x.id.name));
    if (d.id) outer.add(d.id.name);
  }
  const free = scopeFree(ast, outer);
  console.log(free.size ? `${f}: FREE ${[...free].join(', ')}` : `${f}: ok`);
}
