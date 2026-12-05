// Inventário: top-level decls + funções internas das factories, com leitura/escrita de variáveis de closure.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const [, , file, ...factories] = process.argv;
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

const SKIP = new Set(['type', 'loc', 'start', 'end', 'range']);
function walk(node, cb, parent = null, key = null) {
  if (!node || typeof node.type !== 'string') return;
  if (cb(node, parent, key) === false) return;
  for (const k of Object.keys(node)) {
    if (SKIP.has(k)) continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && walk(c, cb, node, k));
    else if (v && typeof v.type === 'string') walk(v, cb, node, k);
  }
}
function patternNames(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((pr) => patternNames(pr.type === 'RestElement' ? pr.argument : pr.value, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach((e) => patternNames(e, out));
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out);
  else if (p.type === 'RestElement') patternNames(p.argument, out);
  return out;
}
function declNames(stmt) {
  if (stmt.type === 'ExportNamedDeclaration' && stmt.declaration) return declNames(stmt.declaration);
  if (stmt.type === 'ExportDefaultDeclaration') return ['default'];
  if (stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') return [stmt.id.name];
  if (stmt.type === 'VariableDeclaration') return stmt.declarations.flatMap((d) => patternNames(d.id));
  if (stmt.type === 'ImportDeclaration') return stmt.specifiers.map((s) => s.local.name);
  return [];
}
function isRef(node, parent, key) {
  if (node.type !== 'Identifier') return false;
  if (!parent) return true;
  if (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) return false;
  if ((parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') && key === 'key' && !parent.computed) {
    return parent.shorthand === true; // shorthand {a} reads a
  }
  if (parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement') return false;
  return true;
}
// Locals declared anywhere inside fn (params, var/let/const, nested fn names, catch params)
function localsOf(fn) {
  const s = new Set();
  fn.params.forEach((p) => patternNames(p).forEach((n) => s.add(n)));
  walk(fn.body, (n) => {
    if (n.type === 'VariableDeclarator') patternNames(n.id).forEach((x) => s.add(x));
    if (n.type === 'FunctionDeclaration' && n.id) s.add(n.id.name);
    if ((n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression' || n.type === 'FunctionDeclaration')) n.params.forEach((p) => patternNames(p).forEach((x) => s.add(x)));
    if (n.type === 'CatchClause' && n.param) patternNames(n.param).forEach((x) => s.add(x));
  });
  return s;
}
function usage(node, scopeNames, locals = new Set()) {
  const reads = new Set(), writes = new Set(), mutates = new Set();
  walk(node, (n, p, k) => {
    if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') {
      const tgt = n.type === 'AssignmentExpression' ? n.left : n.argument;
      if (tgt.type === 'Identifier' && scopeNames.has(tgt.name) && !locals.has(tgt.name)) writes.add(tgt.name);
      // obj.x = .. / obj[i] = .. on closure obj
      let t = tgt;
      while (t.type === 'MemberExpression') t = t.object;
      if (t !== tgt && t.type === 'Identifier' && scopeNames.has(t.name) && !locals.has(t.name)) mutates.add(t.name);
      if (tgt.type === 'ObjectPattern' || tgt.type === 'ArrayPattern') patternNames(tgt).forEach((x) => scopeNames.has(x) && !locals.has(x) && writes.add(x));
    }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression') {
      let t = n.callee.object;
      const m = n.callee.property.name;
      if (['push', 'pop', 'splice', 'shift', 'unshift', 'set', 'add', 'delete', 'clear', 'fill', 'sort', 'length'].includes(m)) {
        while (t.type === 'MemberExpression') t = t.object;
        if (t.type === 'Identifier' && scopeNames.has(t.name) && !locals.has(t.name)) mutates.add(t.name);
      }
    }
    if (isRef(n, p, k) && scopeNames.has(n.name) && !locals.has(n.name)) reads.add(n.name);
  });
  return { reads, writes, mutates };
}
const L = (n) => `${n.loc.start.line}-${n.loc.end.line}`;
const lines = (n) => n.loc.end.line - n.loc.start.line + 1;

const top = ast.body;
const topNames = new Set(top.flatMap(declNames));
const importNames = new Set(top.filter((s) => s.type === 'ImportDeclaration').flatMap(declNames));
console.log(`# ${file}  (${code.split('\n').length} linhas, ${top.length} stmts top-level)`);
console.log('\n## Top-level');
for (const s of top) {
  if (s.type === 'ImportDeclaration') { console.log(`${L(s)}\timport ${s.source.value}`); continue; }
  const names = declNames(s);
  const exp = s.type.startsWith('Export') ? 'export ' : '';
  const kind = (s.declaration || s).type.replace('Declaration', '').replace('Variable', (s.declaration || s).kind || 'var');
  const u = usage(s, topNames, new Set(names));
  const deps = [...u.reads].filter((x) => !names.includes(x));
  const imp = deps.filter((d) => importNames.has(d));
  const loc = deps.filter((d) => !importNames.has(d));
  console.log(`${L(s)}\t(${lines(s)})\t${exp}${kind} ${names.join(',')}\t| deps local: ${loc.join(',') || '-'} | imports: ${imp.join(',') || '-'}${u.mutates.size ? ' | MUTATES ' + [...u.mutates].join(',') : ''}${u.writes.size ? ' | WRITES ' + [...u.writes].join(',') : ''}`);
}
// Top-level statements that execute code at import time (not pure decls)
console.log('\n## Código que roda no import (chamadas em inicializadores top-level)');
for (const s of top) {
  const d = s.declaration || s;
  if (d.type === 'VariableDeclaration') {
    for (const dec of d.declarations) {
      let calls = [];
      walk(dec.init, (n) => {
        if (n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression') return false;
        if (n.type === 'CallExpression' || n.type === 'NewExpression') calls.push(code.slice(n.callee.start, n.callee.end));
      });
      if (calls.length) console.log(`${L(dec)}\t${patternNames(dec.id).join(',')}: ${[...new Set(calls)].join(', ')}`);
    }
  } else if (d.type === 'ExpressionStatement' || d.type === 'ForStatement' || d.type === 'IfStatement' || d.type === 'ForOfStatement') {
    console.log(`${L(s)}\tSTATEMENT ${d.type}: ${code.slice(s.start, Math.min(s.end, s.start + 100)).replace(/\n/g, ' ')}`);
  }
}

for (const fname of factories) {
  const fstmt = top.find((s) => declNames(s).includes(fname));
  const fn = fstmt.declaration || fstmt;
  const body = fn.body.body;
  const scope = new Set();
  fn.params.forEach((p) => patternNames(p).forEach((n) => scope.add(n)));
  for (const st of body) declNames(st).forEach((n) => scope.add(n));
  console.log(`\n## Factory ${fname} ${L(fn)} (${lines(fn)} linhas); params: ${fn.params.map((p) => code.slice(p.start, p.end)).join(', ')}`);
  console.log('### Estado de closure (let/const/var no corpo)');
  for (const st of body) {
    if (st.type === 'VariableDeclaration') {
      for (const d of st.declarations) console.log(`${L(d)}\t${st.kind} ${patternNames(d.id).join(',')}${d.init ? ' = ' + code.slice(d.init.start, Math.min(d.init.end, d.init.start + 60)).replace(/\s+/g, ' ') : ''}`);
    }
  }
  console.log('### Funções internas e outros statements');
  const stateNames = new Set(body.filter((s) => s.type === 'VariableDeclaration').flatMap(declNames));
  for (const st of body) {
    if (st.type === 'VariableDeclaration') {
      // const foo = () => {} counts as function
      for (const d of st.declarations) {
        if (d.init && (d.init.type === 'ArrowFunctionExpression' || d.init.type === 'FunctionExpression')) {
          const loc = localsOf(d.init);
          const u = usage(d.init, scope, loc);
          printFn(`${st.kind} ${d.id.name} (arrow)`, d, u, stateNames);
        }
      }
      continue;
    }
    if (st.type === 'FunctionDeclaration') {
      const loc = localsOf(st);
      const u = usage(st, scope, loc);
      printFn(`function ${st.id.name}`, st, u, stateNames);
      continue;
    }
    const u = usage(st, scope);
    console.log(`${L(st)}\t(${lines(st)})\t${st.type}${st.type === 'ReturnStatement' ? '' : ': ' + code.slice(st.start, Math.min(st.end, st.start + 70)).replace(/\s+/g, ' ')}\n\t  uses: ${[...u.reads].join(',')}`);
  }
  // External (module top-level) names used by factory
  const u = usage(fn.body, topNames, scope);
  console.log(`### Nomes top-level usados pela factory: ${[...u.reads].join(', ')}`);
}
function printFn(label, node, u, stateNames) {
  const st = [...u.reads].filter((x) => stateNames.has(x));
  const fns = [...u.reads].filter((x) => !stateNames.has(x));
  console.log(`${L(node)}\t(${lines(node)})\t${label}\n\t  state R: ${st.join(',') || '-'}\n\t  state W(reassign): ${[...u.writes].join(',') || '-'}  MUT: ${[...u.mutates].join(',') || '-'}\n\t  calls inner/params: ${fns.join(',') || '-'}`);
}
