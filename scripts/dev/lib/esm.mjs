// Static ESM facts for the dev checks: files, imports, exports. Parses with acorn, runs nothing.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

export function listFiles(dir, exts = ['.js', '.mjs']) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(full, exts));
    else if (exts.some((x) => e.name.endsWith(x))) out.push(full);
  }
  return out.sort();
}

export const rel = (abs) => abs.slice(ROOT.length + 1).split(sep).join('/');

// imports: [{ spec, names: ['a', 'default'], dynamic, line }]   (namespace / side-effect imports have names [])
// exports: own export names; stars: specs of `export * from`
export function parseModule(code, label = '<code>') {
  let ast;
  try {
    ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  } catch (err) {
    throw new Error(`${label}: parse error: ${err.message}`);
  }
  const imports = [];
  const exports = new Set();
  const stars = [];
  const key = (n) => n.name ?? n.value; // Identifier or string literal (`export { x as "y" }`)
  const declNames = (d) => {
    if (d.id) return [d.id.name];
    const names = [];
    const visit = (p) => {
      if (!p) return;
      if (p.type === 'Identifier') names.push(p.name);
      else if (p.type === 'ObjectPattern') p.properties.forEach((q) => visit(q.value ?? q.argument));
      else if (p.type === 'ArrayPattern') p.elements.forEach(visit);
      else if (p.type === 'RestElement') visit(p.argument);
      else if (p.type === 'AssignmentPattern') visit(p.left);
    };
    (d.declarations || []).forEach((v) => visit(v.id));
    return names;
  };
  for (const n of ast.body) {
    const line = n.loc.start.line;
    if (n.type === 'ImportDeclaration') {
      const names = n.specifiers
        .filter((s) => s.type !== 'ImportNamespaceSpecifier')
        .map((s) => (s.type === 'ImportDefaultSpecifier' ? 'default' : key(s.imported)));
      imports.push({ spec: n.source.value, names, dynamic: false, line });
    } else if (n.type === 'ExportNamedDeclaration') {
      if (n.declaration) declNames(n.declaration).forEach((x) => exports.add(x));
      n.specifiers.forEach((s) => exports.add(key(s.exported)));
      if (n.source) imports.push({ spec: n.source.value, names: n.specifiers.map((s) => key(s.local)), dynamic: false, line });
    } else if (n.type === 'ExportDefaultDeclaration') {
      exports.add('default');
    } else if (n.type === 'ExportAllDeclaration') {
      if (n.exported) exports.add(key(n.exported));
      else stars.push(n.source.value);
      imports.push({ spec: n.source.value, names: [], dynamic: false, line });
    }
  }
  // import('literal') anywhere in the file
  const walk = (node) => {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'ImportExpression' && node.source.type === 'Literal') {
      imports.push({ spec: node.source.value, names: [], dynamic: true, line: node.loc.start.line });
    }
    for (const k in node) {
      const v = node[k];
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object' && k !== 'loc') walk(v);
    }
  };
  walk(ast);
  return { imports, exports, stars };
}

const cache = new Map();
export function readModule(abs) {
  if (!cache.has(abs)) cache.set(abs, parseModule(readFileSync(abs, 'utf8'), rel(abs)));
  return cache.get(abs);
}

// All export names of a module, following `export * from` (which never re-exports `default`).
// `load(path)` returns the parsed module for a resolved path; paths are plain strings so the same code reads a git tag.
export function allExports(path, load, seen = new Set()) {
  if (seen.has(path)) return new Set();
  seen.add(path);
  const mod = load(path);
  const names = new Set(mod.exports);
  for (const spec of mod.stars) {
    for (const x of allExports(resolveSpec(path, spec), load, seen)) if (x !== 'default') names.add(x);
  }
  return names;
}

export const isRelative = (spec) => spec.startsWith('./') || spec.startsWith('../');
export const resolveSpec = (fromPath, spec) => resolve(dirname(fromPath), spec);
