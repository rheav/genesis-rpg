// list direct body statements of an inner function of createHUD
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const [file, fname] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const hud = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
const fn = hud.body.body.find((s) => s.type === 'FunctionDeclaration' && s.id.name === fname);
for (const st of fn.body.body) {
  console.log(`${st.loc.start.line}-${st.loc.end.line}`.padEnd(10), code.slice(st.start, Math.min(st.end, st.start + 90)).replace(/\s+/g, ' '));
}
