// ESM evaluation order (post-order DFS of static imports from src/main.js) + cycle detection.
// usage: node evalorder.mjs <root>
import { readFileSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const ROOT = resolve(process.argv[2]);
const state = new Map(); // file -> 'visiting' | 'done'
const order = [];
const cycles = [];
const stack = [];
function visit(file) {
  if (state.get(file) === 'done') return;
  if (state.get(file) === 'visiting') { cycles.push([...stack.slice(stack.indexOf(file)), file].map((f) => relative(ROOT, f)).join(' -> ')); return; }
  state.set(file, 'visiting'); stack.push(file);
  const ast = acorn.parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  for (const n of ast.body) {
    if ((n.type === 'ImportDeclaration' || ((n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') && n.source))) visit(resolve(dirname(file), n.source.value));
  }
  stack.pop(); state.set(file, 'done'); order.push(relative(ROOT, file));
}
visit(resolve(ROOT, 'src/main.js'));
console.log(JSON.stringify({ count: order.length, cycles, order }, null, 1));
