// Inventory: top-level decls + inner functions of a factory closure, with closure vars read/written/mutated.
// usage: node inventory.mjs <file> <factoryName>
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const [file, factoryName] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const L = (n) => `${n.loc.start.line}-${n.loc.end.line}`;
const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'clear', 'add', 'delete', 'set', 'sort', 'length']);

function children(node) {
  const out = [];
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && out.push([c, k, node]));
    else if (v && typeof v.type === 'string') out.push([v, k, node]);
  }
  return out;
}

function declNames(pattern, out) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') out.add(pattern.name);
  else if (pattern.type === 'ObjectPattern') pattern.properties.forEach((p) => declNames(p.type === 'RestElement' ? p.argument : p.value, out));
  else if (pattern.type === 'ArrayPattern') pattern.elements.forEach((e) => declNames(e, out));
  else if (pattern.type === 'AssignmentPattern') declNames(pattern.left, out);
  else if (pattern.type === 'RestElement') declNames(pattern.argument, out);
}

// local names declared anywhere inside fn (params, vars, inner fn names) -- approximate shadowing
function localsOf(fn) {
  const s = new Set();
  fn.params?.forEach((p) => declNames(p, s));
  (function walk(n) {
    for (const [c] of children(n)) {
      if (c.type === 'VariableDeclarator') declNames(c.id, s);
      if (c.type === 'FunctionDeclaration' && c.id) s.add(c.id.name);
      if (/Function/.test(c.type)) c.params.forEach((p) => declNames(p, s));
      if (c.type === 'CatchClause' && c.param) declNames(c.param, s);
      walk(c);
    }
  })(fn.body);
  return s;
}

function analyze(fn, closureNames) {
  const locals = localsOf(fn);
  const reads = new Set(), writes = new Set(), mutates = new Set();
  (function walk(n, parent, key) {
    if (n.type === 'Identifier') {
      const name = n.name;
      if (!closureNames.has(name) || locals.has(name)) return;
      if (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) return;
      if (parent?.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) return;
      if ((parent?.type === 'AssignmentExpression' && key === 'left') || (parent?.type === 'UpdateExpression')) writes.add(name);
      else reads.add(name);
      return;
    }
    if (n.type === 'MemberExpression' && n.object.type === 'Identifier' && closureNames.has(n.object.name) && !locals.has(n.object.name)) {
      const prop = n.property.name;
      if ((parent?.type === 'AssignmentExpression' && key === 'left') || parent?.type === 'UpdateExpression') mutates.add(`${n.object.name}.${prop || '[]'}=`);
      else if (parent?.type === 'CallExpression' && key === 'callee' && MUTATORS.has(prop)) mutates.add(`${n.object.name}.${prop}()`);
    }
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && n.left.object?.type === 'MemberExpression') {
      // a.b.c = ... ; record root
      let o = n.left; while (o.type === 'MemberExpression') o = o.object;
      if (o.type === 'Identifier' && closureNames.has(o.name) && !locals.has(o.name)) mutates.add(`${o.name}.(deep)=`);
    }
    for (const [c, k, p] of children(n)) walk(c, p, k);
  })(fn.body, fn, 'body');
  return { reads: [...reads].sort(), writes: [...writes].sort(), mutates: [...mutates].sort() };
}

console.log(`# ${file}\n## Top-level`);
for (const st of ast.body) {
  let name = st.type;
  if (st.type === 'ImportDeclaration') name = `import ${st.source.value}`;
  else if (st.type === 'FunctionDeclaration') name = `function ${st.id.name}`;
  else if (st.type === 'VariableDeclaration') name = `${st.kind} ${st.declarations.map((d) => d.id.name).join(',')}`;
  else if (st.type === 'ExportNamedDeclaration') name = `export ${st.declaration?.type === 'FunctionDeclaration' ? 'function ' + st.declaration.id.name : st.declaration?.declarations?.map((d) => d.id.name).join(',')}`;
  console.log(`${L(st)}\t${name}`);
}

const factoryStmt = ast.body.find((s) => (s.type === 'FunctionDeclaration' && s.id.name === factoryName) || (s.type === 'ExportNamedDeclaration' && s.declaration?.id?.name === factoryName));
const factory = factoryStmt.type === 'ExportNamedDeclaration' ? factoryStmt.declaration : factoryStmt;
const closureNames = new Set();
for (const st of factory.body.body) {
  if (st.type === 'FunctionDeclaration') closureNames.add(st.id.name);
  if (st.type === 'VariableDeclaration') st.declarations.forEach((d) => declNames(d.id, closureNames));
}
// module-level names also tracked separately
const moduleNames = new Set();
for (const st of ast.body) {
  if (st.type === 'FunctionDeclaration') moduleNames.add(st.id.name);
  if (st.type === 'VariableDeclaration') st.declarations.forEach((d) => declNames(d.id, moduleNames));
  if (st.type === 'ImportDeclaration') st.specifiers.forEach((s) => moduleNames.add(s.local.name));
  if (st.type === 'ExportNamedDeclaration' && st.declaration?.id) moduleNames.add(st.declaration.id.name);
}

console.log(`\n## ${factoryName} body statements (${L(factory)})`);
const units = [];
for (const st of factory.body.body) {
  if (st.type === 'FunctionDeclaration') {
    units.push([`fn ${st.id.name}`, st]);
    console.log(`${L(st)}\tfunction ${st.id.name}`);
  } else if (st.type === 'VariableDeclaration') {
    for (const d of st.declarations) {
      const init = d.init;
      let desc = `${st.kind} ${d.id.name ?? '{…}'}`;
      if (init?.type === 'ObjectExpression') {
        desc += ' = {object}';
        for (const p of init.properties) {
          const fnv = p.value && /Function/.test(p.value.type) ? p.value : p.kind === 'get' || p.kind === 'set' || p.method ? p.value : null;
          if (fnv) units.push([`${d.id.name}.${p.kind !== 'init' ? p.kind + ' ' : ''}${p.key.name}`, fnv]);
        }
      } else if (init?.type === 'CallExpression') {
        desc += ` = ${init.callee.name || init.callee.property?.name || 'call'}(…)`;
        for (const a of init.arguments) if (a.type === 'ObjectExpression') for (const p of a.properties) {
          if (p.value && /Function/.test(p.value.type)) units.push([`${d.id.name}(cb).${p.key.name}`, p.value]);
        }
      } else if (init && /Function/.test(init.type)) {
        units.push([`fn ${d.id.name}`, init]);
      }
      console.log(`${L(st)}\t${desc}`);
    }
  } else {
    console.log(`${L(st)}\t${st.type}${st.expression?.callee ? ' ' + (st.expression.callee.name || st.expression.callee.property?.name || '') : ''}`);
  }
}

console.log(`\n## Inner units: closure vars (R=read W=reassign M=mutate) [module-level refs]`);
for (const [name, fn] of units) {
  const a = analyze(fn, closureNames);
  const m = analyze(fn, moduleNames);
  console.log(`${L(fn)}\t${name}\n\tR: ${a.reads.join(', ')}\n\tW: ${a.writes.join(', ') || '-'}\tM: ${a.mutates.join(', ') || '-'}\n\tmodule: ${m.reads.join(', ') || '-'}`);
}
