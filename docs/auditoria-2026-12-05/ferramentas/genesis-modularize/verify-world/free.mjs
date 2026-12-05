// Free variables of a group of statements (by line ranges) vs. what the plan says the new module gets.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg/';
const GLOBALS = new Set('Math Number Object Array Boolean String JSON Set Map Uint8Array Uint32Array Int32Array Float32Array Infinity NaN undefined isFinite parseInt parseFloat console Error Symbol Date'.split(' '));
const SKIP = new Set(['type', 'loc', 'start', 'end']);
function walk(n, cb, p = null, k = null) { if (!n || typeof n.type !== 'string') return; cb(n, p, k); for (const key of Object.keys(n)) { if (SKIP.has(key)) continue; const v = n[key]; if (Array.isArray(v)) v.forEach((c) => c && walk(c, cb, n, key)); else if (v && typeof v.type === 'string') walk(v, cb, n, key); } }
function names(p, out = []) { if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((x) => names(x.type === 'RestElement' ? x.argument : x.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach((e) => names(e, out)); else if (p.type === 'AssignmentPattern') names(p.left, out); else if (p.type === 'RestElement') names(p.argument, out); return out; }
function isRef(n, p, k) { if (n.type !== 'Identifier') return false; if (!p) return true; if (p.type === 'MemberExpression' && k === 'property' && !p.computed) return false; if ((p.type === 'Property' || p.type === 'MethodDefinition') && k === 'key' && !p.computed) return p.shorthand; if (['LabeledStatement', 'BreakStatement', 'ContinueStatement'].includes(p.type)) return false; return true; }
export function free(file, ranges, innerFns = []) {
  const code = readFileSync(ROOT + file, 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  let pool = [];
  for (const s of ast.body) { const d = s.declaration || s; if (innerFns.includes(d.id?.name)) pool.push(...d.body.body); else pool.push(s); }
  const sel = pool.filter((s) => ranges.some(([a, b]) => s.loc.start.line >= a && s.loc.end.line <= b));
  const decl = new Set(), refs = new Set(), writes = new Set();
  for (const s of sel) walk(s, (n, p, k) => {
    if (n.type === 'VariableDeclarator') names(n.id).forEach((x) => decl.add(x));
    if ((n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression') && n.id) decl.add(n.id.name);
    if (/Function/.test(n.type)) n.params.forEach((q) => names(q).forEach((x) => decl.add(x)));
    if (n.type === 'CatchClause' && n.param) names(n.param).forEach((x) => decl.add(x));
    if (n.type === 'ImportDeclaration') n.specifiers.forEach((x) => decl.add(x.local.name));
    if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') writes.add(n.left.name);
    if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') writes.add(n.argument.name);
    if (isRef(n, p, k)) refs.add(n.name);
  });
  const fr = [...refs].filter((x) => !decl.has(x) && !GLOBALS.has(x)).sort();
  const fw = [...writes].filter((x) => !decl.has(x)).sort();
  return { stmts: sel.length, free: fr, writesOuter: fw };
}
const R = (s) => s.split(',').map((x) => x.trim().split('-').map(Number)).map(([a, b]) => [a, b ?? a]);
const OW = 'src/world/overworld.js', DG = 'src/world/dungeons.js', AR = 'src/engine/arena.js';
const groups = [
  ['ow terrain.js', OW, '215-419'], ['ow waterOverlays.js', OW, '421-700'], ['ow tileGrid.js', OW, '182-203,1590-1698'],
  ['ow background.js', OW, '1700-1881'], ['ow regions.js', OW, '28-134,205-213'], ['ow palette.js', OW, '140-180'],
  ['ow content/decor.js', OW, '730-962', ['buildOverworldContent']], ['ow content/campfires.js', OW, '964-1054', ['buildOverworldContent']],
  ['ow landmarks stash+shrine', OW, '1074-1111', ['buildOverworldContent']], ['ow landmarks poison', OW, '1113-1119', ['buildOverworldContent']],
  ['ow landmarks fxProps', OW, '1056-1072,1121-1135', ['buildOverworldContent']], ['ow landmarks entrances', OW, '1137-1175', ['buildOverworldContent']],
  ['ow landmarks portal props', OW, '1557-1569', ['buildOverworldContent']], ['ow chests.js', OW, '1177-1382', ['buildOverworldContent']],
  ['ow npcs.js', OW, '1384-1471', ['buildOverworldContent']], ['ow encounters.js', OW, '1473-1555', ['buildOverworldContent']],
  ['ow facade createOverworld', OW, '1924-2204'],
  ['dg defs.js', DG, '21-252'], ['dg background.js', DG, '301-388,1336-1338'],
  ['dg parse', DG, '427-445', ['createDungeonScene']], ['dg layout populate (loop+isWallAt+counters)', DG, '453-797', ['createDungeonScene']],
  ['dg doors.js', DG, '799-893', ['createDungeonScene']], ['dg ambientFx.js', DG, '895-937', ['createDungeonScene']],
  ['dg runtime clock+update', DG, '943-943,1095-1132', ['createDungeonScene']],
  ['dg facade collision', DG, '956-1068', ['createDungeonScene']],
  ['ar biomes.js', AR, '13-197'], ['ar biomeRender.js', AR, '11-11,199-495'], ['ar biomeProps.js', AR, '497-675'],
];
for (const [label, f, r, inner] of groups) { const res = free(f, R(r), inner); console.log(`${label} [${res.stmts} stmts]\n  free: ${res.free.join(', ')}\n  writes outer: ${res.writesOuter.join(', ') || '-'}`); }
