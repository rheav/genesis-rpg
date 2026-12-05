// Find return/break/continue/labels at render()'s own level (not nested functions), and writes to closure vars.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
import * as walk from '/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/deps/node_modules/acorn-walk/dist/walk.mjs';
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const cr = ast.body.find((s) => s.declaration?.id?.name === 'createRenderer').declaration;
const render = cr.body.body.find((s) => s.type === 'FunctionDeclaration' && s.id.name === 'render');
const closureVars = ['latestMinimapGuide','curFrameW','curFrameH','frame','bgSlice','imageData','transFrame','ctx'];
function scan(node, depth) {
  walk.recursive(node.body, null, {
    FunctionDeclaration() {}, FunctionExpression() {}, ArrowFunctionExpression(n, s, c) { /* nested: skip */ },
    ReturnStatement(n) { console.log('RETURN at render-level line', n.loc.start.line); },
    LabeledStatement(n, s, c) { console.log('LABEL', n.label.name, n.loc.start.line); c(n.body, s); },
    AssignmentExpression(n, s, c) { if (n.left.type === 'Identifier' && closureVars.includes(n.left.name)) console.log('ASSIGN closure', n.left.name, n.loc.start.line); c(n.right, s); },
    UpdateExpression(n) { if (n.argument.type === 'Identifier' && closureVars.includes(n.argument.name)) console.log('UPDATE closure', n.argument.name, n.loc.start.line); },
  });
}
scan(render);
// top-level let in render body reassigned later?
const lets = render.body.body.filter((s) => s.type === 'VariableDeclaration' && s.kind === 'let');
for (const l of lets) console.log('render-level let', l.declarations.map((d) => d.id.name).join(','), l.loc.start.line);
// nested functions/arrow declared at render level
walk.ancestor(render.body, { ArrowFunctionExpression(n) { console.log('arrow fn in render', n.loc.start.line); }, FunctionExpression(n) { console.log('fn expr in render', n.loc.start.line); }, FunctionDeclaration(n) { console.log('fn decl in render', n.id.name, n.loc.start.line); } });
