// Completeness scanner: every top-level stmt + every body stmt of big functions must fall inside a plan range.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg/';
const R = (s) => s.split(',').map((x) => x.trim().split('-').map(Number)).map(([a, b]) => [a, b ?? a]);
const PLAN = {
  'src/world/overworld.js': { ranges: R('1-8,10-14,17-21,24-26,136-138,28-134,205-213,140-180,215-419,421-700,182-203,1590-1698,702-724,730-962,964-1054,1056-1072,1074-1111,1113-1119,1121-1135,1137-1175,1557-1569,1177-1382,1384-1471,1473-1555,726-729,1571-1588,1700-1881,1883-1918,1924-2204'), inner: ['buildOverworldContent', 'createOverworld'] },
  'src/world/dungeons.js': { ranges: R('1-8,10-19,21-252,254-263,265-299,301-388,1336-1338,393-462,464-797,799-893,895-939,941-1132,1134-1333'), inner: ['createDungeonScene'] },
  'src/engine/arena.js': { ranges: R('1-6,8-9,13-197,11,199-495,497-675,677-746'), inner: ['createArena'] },
};
const inR = (rs, a, b) => rs.some(([x, y]) => a >= x && b <= y);
const partial = (rs, a, b) => rs.filter(([x, y]) => !(y < a || x > b));
for (const [f, { ranges, inner }] of Object.entries(PLAN)) {
  const code = readFileSync(ROOT + f, 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const out = [];
  const check = (n, label) => {
    const a = n.loc.start.line, b = n.loc.end.line;
    if (!inR(ranges, a, b)) out.push(`${a}-${b}\t${label}\tNOT fully inside one range; overlaps: ${JSON.stringify(partial(ranges, a, b))}`);
  };
  for (const s of ast.body) {
    const d = s.declaration || s;
    const name = d.id?.name || d.declarations?.map((x) => x.id.name).join(',') || d.type;
    if (inner.includes(name)) {
      for (const st of d.body.body) {
        const nm = st.type === 'VariableDeclaration' ? st.kind + ' ' + st.declarations.map((x) => code.slice(x.id.start, x.id.end)).join(',') : st.type === 'FunctionDeclaration' ? 'function ' + st.id.name : st.type + ': ' + code.slice(st.start, st.start + 50).replace(/\s+/g, ' ');
        check(st, `${name} > ${nm}`);
      }
    } else check(s, name);
  }
  console.log(`# ${f} (${code.split('\n').length - 1} lines): ${out.length ? '\n' + out.join('\n') : 'all covered'}`);
}
