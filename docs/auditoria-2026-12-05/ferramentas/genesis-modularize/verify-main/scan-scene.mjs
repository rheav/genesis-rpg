import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const kids = (n) => Object.entries(n).filter(([k]) => !['loc','start','end'].includes(k)).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter((c) => c && typeof c.type === 'string').map((c) => [c, k]));
const declared = (p, out) => { if (!p) return; if (p.type === 'Identifier') out.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => declared(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach((e) => declared(e, out)); else if (p.type === 'AssignmentPattern') declared(p.left, out); };
const top = new Map();
for (const st of ast.body) {
  const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
  if (!d) continue;
  if (d.type === 'ImportDeclaration') d.specifiers.forEach((s) => top.set(s.local.name, { scope: 'import', line: d.loc.start.line }));
  if (d.type === 'VariableDeclaration') d.declarations.forEach((x) => { const s = new Set(); declared(x.id, s); s.forEach((n) => top.set(n, { scope: 'module', kind: d.kind, line: d.loc.start.line })); });
  if (d.type === 'FunctionDeclaration') top.set(d.id.name, { scope: 'module', kind: 'function', line: d.loc.start.line });
}
const fac = ast.body.find((s) => s.declaration?.id?.name === 'createSceneManager').declaration;
for (const st of fac.body.body) {
  if (st.type === 'VariableDeclaration') st.declarations.forEach((x) => top.set(x.id.name, { scope: 'closure', kind: st.kind, line: st.loc.start.line, end: st.loc.end.line }));
  if (st.type === 'FunctionDeclaration') top.set(st.id.name, { scope: 'closure', kind: 'function', line: st.loc.start.line, end: st.loc.end.line });
}
function freeRefs(node) {
  const reads = new Set(), writes = new Set();
  (function walk(n, parent, key, shadow) {
    if (/Function/.test(n.type)) { shadow = new Set(shadow); n.params.forEach((p) => declared(p, shadow));
      (function col(m) { for (const [c] of kids(m)) { if (c.type === 'VariableDeclarator') declared(c.id, shadow); if (c.type === 'FunctionDeclaration') shadow.add(c.id.name); if (!/Function/.test(c.type)) col(c); } })(n.body); }
    if (n.type === 'Identifier') {
      if (!top.has(n.name) || shadow.has(n.name)) return;
      if (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) return;
      if (parent?.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) return;
      if (parent?.type === 'FunctionDeclaration' && key === 'id') return;
      if (parent?.type === 'VariableDeclarator' && key === 'id') return;
      if ((parent?.type === 'AssignmentExpression' && key === 'left') || parent?.type === 'UpdateExpression') writes.add(n.name); else reads.add(n.name);
      return;
    }
    for (const [c, k] of kids(n)) walk(c, n, k, shadow);
  })(node, null, null, new Set());
  return { reads: [...reads], writes: [...writes] };
}
const plan = {
  progression: 'setUnlockedTorment updateTormentUnlock setTormentLevel markDungeonCleared',
  chests: 'syncSceneChests triggerMimicChest openTreasureChest',
  travel: 'applyPendingDungeonState getOrCreateDungeon findEntranceForDungeon enterBossRush enterDungeon exitDungeon fastTravel',
  interactions: 'unlockCampfire getActiveCampfireAt interact',
  interactables: 'getNearbyInteractable',
  dynamicEvents: 'spawnDynamicEvent completeDynamicEvent',
  mapData: 'getRegionAt getMinimapData getWorldMapData',
  worldPersistence: 'exportWorldState restoreWorldState reset',
  facade: 'update',
};
const owner = {}; for (const [m, l] of Object.entries(plan)) l.split(' ').forEach((n) => (owner[n] = m));
const STATE = new Set([...top].filter(([n, v]) => v.scope === 'closure' && v.kind !== 'function').map(([n]) => n));
console.log('closure decls:', [...top].filter(([n, v]) => v.scope === 'closure').map(([n, v]) => `${n}@${v.line}${v.kind === 'function' ? '' : '(' + v.kind + ')'}`).join(' '));
for (const st of fac.body.body) {
  if (st.type !== 'FunctionDeclaration') continue;
  const name = st.id.name, m = owner[name] || '??';
  const { reads, writes } = freeRefs(st.body);
  const fns = reads.filter((n) => top.get(n).scope === 'closure' && top.get(n).kind === 'function' && owner[n] !== m).map((n) => `${n}<${owner[n]}>`);
  const mods = reads.filter((n) => top.get(n).scope !== 'closure');
  console.log(`${m.padEnd(16)} ${name.padEnd(24)} W:${writes.filter((n)=>STATE.has(n)).join(',')} | R:${reads.filter((n)=>STATE.has(n)).join(',')} | x-mod fns:${fns.join(',')} | module/imports:${mods.join(',')}`);
}
// update() sub-blocks
const upd = fac.body.body.find((s) => s.id?.name === 'update');
for (const st of upd.body.body) { const r = freeRefs(st); console.log(`  update ${st.loc.start.line}-${st.loc.end.line}: R:${r.reads.join(',')} W:${r.writes.join(',')}`); }
// return object
const ret = fac.body.body.find((s) => s.type === 'ReturnStatement');
const r = freeRefs(ret); console.log('API refs:', r.reads.join(','), 'W:', r.writes.join(','));
