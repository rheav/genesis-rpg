// Codemod: turn a factory's closure variables into fields of one explicit state object, IN PLACE (no code moves).
//   let mode = 'title';      ->  S.mode = 'title';      (const S = {}; inserted before the first one)
//   mode = 'map' / mode      ->  S.mode = 'map' / S.mode
//   { mode }                 ->  { mode: S.mode }
// usage: node to-state-object.mjs <file> <factoryName> <stateName> <name,name,...>  > out.js
// Refuses (exit 2) when an inner function re-declares one of the names (shadowing) - fix those by hand first.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const [file, factoryName, S, list] = process.argv.slice(2);
const names = new Set(list.split(','));
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
let fac = ast.body.find((s) => s.id?.name === factoryName || s.declaration?.id?.name === factoryName);
fac = fac.declaration || fac;

const edits = []; // [start, end, text]
const kids = (n) => Object.entries(n).filter(([k]) => k !== 'loc').flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter((c) => c && typeof c.type === 'string').map((c) => [c, k]));
const declared = (pat, out) => {
  if (!pat) return;
  if (pat.type === 'Identifier') out.add(pat.name);
  else if (pat.type === 'ObjectPattern') pat.properties.forEach((p) => declared(p.type === 'RestElement' ? p.argument : p.value, out));
  else if (pat.type === 'ArrayPattern') pat.elements.forEach((e) => declared(e, out));
  else if (pat.type === 'AssignmentPattern') declared(pat.left, out);
  else if (pat.type === 'RestElement') declared(pat.argument, out);
};

// 1) factory-level declarations of the chosen names -> assignments on S
let firstDecl = null;
for (const st of fac.body.body) {
  if (st.type !== 'VariableDeclaration') continue;
  const hit = st.declarations.filter((d) => d.id.type === 'Identifier' && names.has(d.id.name));
  if (!hit.length) continue;
  if (hit.length !== st.declarations.length || st.declarations.length !== 1) { console.error('multi-declarator, split by hand:', code.slice(st.start, st.end)); process.exit(2); }
  const d = st.declarations[0];
  firstDecl ??= st;
  edits.push([st.start, d.id.end, `${S}.${d.id.name}`]); // "let x" -> "S.x"
  if (!d.init) edits.push([d.id.end, d.id.end, ' = undefined']);
}
edits.push([firstDecl.start, firstDecl.start, `const ${S} = {};\n  `]);

// 2) references (skip property keys / member props; refuse on shadowing)
(function walk(n, parent, key, shadow) {
  if (/Function/.test(n.type) && n !== fac) {
    shadow = new Set(shadow);
    n.params.forEach((p) => declared(p, shadow));
    (function collect(m) { for (const [c] of kids(m)) { if (c.type === 'VariableDeclarator') declared(c.id, shadow); if (c.type === 'FunctionDeclaration') shadow.add(c.id.name); if (!/Function/.test(c.type)) collect(c); } })(n.body);
    for (const nm of shadow) if (names.has(nm) && !(n.params.length === 0 && false)) { console.error(`shadowing of "${nm}" in function at offset ${n.start}`); process.exit(2); }
  }
  if (n.type === 'Identifier' && names.has(n.name) && !shadow.has(n.name)) {
    const isPropKey = (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) || (parent.type === 'MethodDefinition' && key === 'key');
    const isDeclId = parent.type === 'VariableDeclarator' && key === 'id';
    if (!isPropKey && !isDeclId) {
      if (parent.type === 'Property' && parent.shorthand) { if (key === 'value') edits.push([parent.start, parent.end, `${n.name}: ${S}.${n.name}`]); }
      else edits.push([n.start, n.end, `${S}.${n.name}`]);
    }
    return;
  }
  for (const [c, k] of kids(n)) walk(c, n, k, shadow);
})(fac.body, fac, 'body', new Set());

// apply edits back-to-front (dedupe identical ranges from shorthand key/value)
const seen = new Set();
let out = code;
for (const [s, e, t] of edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])) { const k = `${s}:${e}`; if (seen.has(k)) continue; seen.add(k); out = out.slice(0, s) + t + out.slice(e); }
process.stdout.write(out);
console.error(`${factoryName}: ${edits.length} edits, state=${S}, names=${names.size}`);
