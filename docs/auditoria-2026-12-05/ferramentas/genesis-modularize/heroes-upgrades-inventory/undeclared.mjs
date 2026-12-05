// Crude free-identifier check: names referenced but declared nowhere in the file and not a known global.
// Catches "forgot to import X" in moved code, which neither node --check nor the build script detect.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis), 'undefined', 'window', 'document', 'performance', 'requestAnimationFrame', 'localStorage', 'navigator', 'Image', 'HTMLCanvasElement', 'ImageData', 'arguments']);
for (const file of process.argv.slice(2)) {
  const ast = acorn.parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  const declared = new Set(), used = new Set();
  const pat = (p) => { if (!p) return; if (p.type === 'Identifier') declared.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => pat(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(pat); else if (p.type === 'AssignmentPattern') pat(p.left); else if (p.type === 'RestElement') pat(p.argument); };
  const walk = (n, parent, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach((c) => walk(c, parent, key));
    switch (n.type) {
      case 'ImportSpecifier': case 'ImportDefaultSpecifier': case 'ImportNamespaceSpecifier': declared.add(n.local.name); return;
      case 'VariableDeclarator': pat(n.id); break;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': if (n.id) declared.add(n.id.name); n.params.forEach(pat); break;
      case 'CatchClause': pat(n.param); break;
      case 'ClassDeclaration': if (n.id) declared.add(n.id.name); break;
      case 'Identifier':
        if (parent && ((parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent.type === 'Property' && key === 'key' && !parent.computed) || (parent.type === 'MethodDefinition' && key === 'key') || parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement' || parent.type === 'ExportSpecifier')) return;
        used.add(n.name); return;
    }
    for (const k of Object.keys(n)) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k], n, k);
  };
  walk(ast.body, null, null);
  const free = [...used].filter((x) => !declared.has(x) && !GLOBALS.has(x));
  console.log(free.length ? `${file}: UNDECLARED ${free.join(', ')}` : `${file}: ok`);
}
