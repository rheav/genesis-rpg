// Scanner: boot() closure of main.js -> every declaration + free refs per unit, mapped to the plan's target modules.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const kids = (n) => Object.entries(n).filter(([k]) => !['loc','start','end'].includes(k)).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter((c) => c && typeof c.type === 'string').map((c) => [c, k]));
const declared = (p, out) => { if (!p) return; if (p.type === 'Identifier') out.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => declared(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach((e) => declared(e, out)); else if (p.type === 'AssignmentPattern') declared(p.left, out); else if (p.type === 'RestElement') declared(p.argument, out); };
const boot = ast.body.find((s) => s.type === 'FunctionDeclaration' && s.id.name === 'boot');
const top = new Map(); // name -> {line, kind}
for (const st of boot.body.body) {
  if (st.type === 'VariableDeclaration') for (const d of st.declarations) { const s = new Set(); declared(d.id, s); for (const n of s) top.set(n, { line: st.loc.start.line, kind: st.kind, end: st.loc.end.line }); }
  if (st.type === 'FunctionDeclaration') top.set(st.id.name, { line: st.loc.start.line, kind: 'function', end: st.loc.end.line });
}
// free refs of a node to boot-scope names (scope-aware enough: params + inner decls shadow)
function freeRefs(node) {
  const reads = new Set(), writes = new Set();
  (function walk(n, parent, key, shadow) {
    if (/Function/.test(n.type)) { shadow = new Set(shadow); n.params.forEach((p) => declared(p, shadow)); if (n.id && n.type !== 'FunctionDeclaration') shadow.add(n.id.name);
      (function col(m) { for (const [c] of kids(m)) { if (c.type === 'VariableDeclarator') declared(c.id, shadow); if (c.type === 'FunctionDeclaration') shadow.add(c.id.name); if (c.type==='CatchClause'&&c.param) declared(c.param, shadow); if (!/Function/.test(c.type)) col(c); } })(n.body); }
    if (n.type === 'Identifier') {
      if (!top.has(n.name) || shadow.has(n.name)) return;
      if (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) return;
      if (parent.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) return;
      if (parent.type === 'VariableDeclarator' && key === 'id') return;
      if (parent.type === 'FunctionDeclaration' && key === 'id') return;
      if ((parent.type === 'AssignmentExpression' && key === 'left') || parent.type === 'UpdateExpression') writes.add(n.name); else reads.add(n.name);
      return;
    }
    for (const [c, k] of kids(n)) walk(c, n, k, shadow);
  })(node, null, null, new Set());
  return { reads, writes };
}
const units = [];
for (const st of boot.body.body) {
  const L = st.loc.start.line, E = st.loc.end.line;
  let label;
  if (st.type === 'FunctionDeclaration') label = `function ${st.id.name}`;
  else if (st.type === 'VariableDeclaration') label = `${st.kind} ${st.declarations.map((d) => d.id.name || '{..}').join(',')}`;
  else label = st.type + ':' + code.slice(st.start, Math.min(st.end, st.start + 50)).replace(/\s+/g, ' ');
  // object literal methods (combatCtx, createHUD callbacks) get their own units
  const obj = st.type === 'VariableDeclaration' && (st.declarations[0].init?.type === 'ObjectExpression' ? st.declarations[0].init : st.declarations[0].init?.arguments?.[0]?.type === 'ObjectExpression' ? st.declarations[0].init.arguments[0] : null);
  if (obj && obj.properties.length > 5) {
    for (const p of obj.properties) { const r = freeRefs({ type: "Wrap", body: p }); units.push({ L: p.loc.start.line, E: p.loc.end.line, label: `${label} . ${p.key?.name}${p.kind==='get'?' (get)':''}`, ...r }); }
  } else { const r = freeRefs(st); units.push({ L, E, label, ...r }); }
}
console.log(JSON.stringify({ top: Object.fromEntries(top), units: units.map((u) => ({ ...u, reads: [...u.reads], writes: [...u.writes] })) }));
