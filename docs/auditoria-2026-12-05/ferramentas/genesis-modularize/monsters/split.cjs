// Prototype of the move-only split, applied to a COPY (proj/). Never run against the real project.
const ts = require('/Users/rheavictor/Code/study/remotion-hooks/node_modules/typescript');
const fs = require('fs'); const pathM = require('path');
const ROOT = process.argv[2]; const LAYER = process.argv[3] || 'A';
const SRC = `${ROOT}/src/game/monsters.js`;
const text = fs.readFileSync(SRC, 'utf8'); const L = text.split('\n');
const program = ts.createProgram([SRC], { allowJs: true, noEmit: true, noResolve: true, target: ts.ScriptTarget.ES2022 });
const checker = program.getTypeChecker(); const sf = program.getSourceFile(SRC);
const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;

// --- top-level symbol table
const decl = new Map();   // name -> {s,e,node,exported}
const imports = new Map(); // local -> {spec, imported|'*'}
const symName = new Map();
for (const st of sf.statements) {
  if (ts.isImportDeclaration(st)) {
    const spec = st.moduleSpecifier.text; const nb = st.importClause.namedBindings;
    if (ts.isNamespaceImport(nb)) { imports.set(nb.name.text, { spec, imported: '*' }); symName.set(checker.getSymbolAtLocation(nb.name), nb.name.text); }
    else for (const el of nb.elements) { imports.set(el.name.text, { spec, imported: (el.propertyName || el.name).text }); symName.set(checker.getSymbolAtLocation(el.name), el.name.text); }
    continue;
  }
  const exported = (st.modifiers || []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  const names = ts.isFunctionDeclaration(st) ? [st.name] : st.declarationList.declarations.map((d) => d.name);
  for (const n of names) { decl.set(n.text, { s: line(st.getStart(sf)), e: line(st.end), node: st, exported }); symName.set(checker.getSymbolAtLocation(n), n.text); }
}
function topRefs(startLine, endLine) {
  const out = new Set();
  const v = (n) => {
    if (ts.isIdentifier(n) && line(n.getStart(sf)) >= startLine && line(n.getStart(sf)) <= endLine) {
      const p = n.parent;
      if (!(ts.isPropertyAccessExpression(p) && p.name === n) && !(ts.isPropertyAssignment(p) && p.name === n) && !(ts.isMethodDeclaration(p) && p.name === n)) {
        const sym = checker.getSymbolAtLocation(n) || (ts.isShorthandPropertyAssignment(p) ? checker.getShorthandAssignmentValueSymbol(p) : undefined);
        if (sym && symName.has(sym)) out.add(symName.get(sym));
      }
    }
    ts.forEachChild(n, v);
  };
  v(sf); return out;
}
module.exports = { ts, sf, checker, line, decl, imports, L, topRefs, symName, text };
if (require.main !== module) return;

// --- module plan (layer A): top-level declarations only
const plan = {
  'monsters/ids.js': ['nextMonsterId', 'nextDestructibleId', 'nextPickupId', 'nextFxSeed', 'mSeed'],
  'monsters/steering.js': ['YAW_STEP', 'steerMonsterYawToAngle', 'steerMonsterYaw', 'makeAnglePair', 'findChaseTarget', 'stepChaseWithSlide'],
  'monsters/poses.js': ['computeEnemyIdlePose', 'computeEnemyWalkPose'],
  'monsters/statuses.js': ['getActiveStatusList', 'updateMonsterStatuses'],
  'monsters/bossPalettes.js': ['BOSS_PALETTES'],
  'monsters/factories/critters.js': ['makeDummy', 'makeSkull', 'makeSlime', 'makeGhost'],
  'monsters/factories/humanoids.js': ['makeSkeleton', 'makeCultist', 'makeArcher', 'makeSummoner'],
  'monsters/factories/bosses.js': ['makeMimic', 'makeBoss'],
  'monsters/elites.js': ['ELITE_AFFIXES', 'ELITE_TITLES', 'getEnemyActorDesc', 'attachSingleEliteAffix', 'applyEliteAffix', 'applyTormentScaling'],
  'monsters/pickups.js': ['getMaterialPalette', 'resolveMonsterMaterialDrop', 'createPickupEntry'],
  'monsters/ai/attacks.js': ['dealMonsterDamage', 'executeSkeletonCleave', 'executeArcherShot', 'executeSummonerSpell', 'executeSlimeSplat', 'executeCultistSpell'],
  'monsters/ai/bossPatterns.js': ['spawnBossProjectile', 'executeBossPattern'],
  'monsters/ai/monsterAI.js': ['updateMonsterAI'],
  'monsters/manager/waveDirector.js': ['BIOME_CYCLE', 'getBiomeForWave', 'chooseClearSpawn'],
};
const home = new Map(); for (const [f, names] of Object.entries(plan)) for (const n of names) home.set(n, f);
for (const n of decl.keys()) if (!home.has(n) && n !== 'createMonsterManager') throw new Error('unplanned top-level: ' + n);

const ID_REWRITE = [[/nextMonsterId\+\+/g, 'takeMonsterId()'], [/nextPickupId\+\+/g, 'takePickupId()'], [/nextDestructibleId\+\+/g, 'takeDestructibleId()']];
const counterUse = { takeMonsterId: /nextMonsterId\+\+/, takePickupId: /nextPickupId\+\+/, takeDestructibleId: /nextDestructibleId\+\+/ };
const SRC_DIR = `${ROOT}/src/game`;
function relSpec(fromFile, spec) { // spec relative to src/game/monsters.js -> relative to fromFile
  const abs = pathM.resolve(SRC_DIR, spec); let r = pathM.relative(pathM.dirname(pathM.join(SRC_DIR, fromFile)), abs); if (!r.startsWith('.')) r = './' + r; return r;
}
function buildImports(file, refs, extraLocal = {}) {
  const bySpec = new Map(); const ns = [];
  const add = (spec, entry) => { if (!bySpec.has(spec)) bySpec.set(spec, []); if (!bySpec.get(spec).includes(entry)) bySpec.get(spec).push(entry); };
  for (const r of refs) {
    if (imports.has(r)) { const im = imports.get(r); const sp = relSpec(file, im.spec); if (im.imported === '*') ns.push(`import * as ${r} from '${sp}';`); else add(sp, im.imported === r ? r : `${im.imported} as ${r}`); }
    else if (home.has(r) && home.get(r) !== file) add(relSpec(file, './' + home.get(r)), r);
  }
  for (const [n, f] of Object.entries(extraLocal)) if (f !== file) add(relSpec(file, './' + f), n);
  const named = [...bySpec].map(([sp, names]) => `import { ${names.sort().join(', ')} } from '${sp}';`);
  return [...ns, ...named].join('\n');
}
const needsExport = new Set();
const fileRefs = {};
for (const [file, names] of Object.entries(plan)) {
  const refs = new Set(); for (const n of names) { const d = decl.get(n); for (const r of topRefs(d.s, d.e)) refs.add(r); }
  for (const n of names) refs.delete(n); fileRefs[file] = refs;
  for (const r of refs) if (home.has(r)) needsExport.add(r);
}
const mgr = decl.get('createMonsterManager'); const mgrRefs = topRefs(mgr.s, mgr.e); for (const r of mgrRefs) if (home.has(r)) needsExport.add(r);

const written = [];
for (const [file, names] of Object.entries(plan)) {
  if (file === 'monsters/ids.js') continue;
  const sorted = names.map((n) => decl.get(n)).filter((d, i, a) => a.findIndex((x) => x.s === d.s) === i).sort((a, b) => a.s - b.s);
  let body = sorted.map((d) => { let t = L.slice(d.s - 1, d.e).join('\n'); const nm = ts.isFunctionDeclaration(d.node) ? d.node.name.text : d.node.declarationList.declarations[0].name.text; if (!d.exported && needsExport.has(nm)) t = 'export ' + t; return t; }).join('\n\n');
  const extra = {}; for (const [fn, re] of Object.entries(counterUse)) if (re.test(body)) extra[fn] = 'monsters/ids.js';
  for (const [re, rep] of ID_REWRITE) body = body.replace(re, rep);
  const refs = new Set(fileRefs[file]); for (const c of ['nextMonsterId', 'nextPickupId', 'nextDestructibleId']) refs.delete(c);
  const out = `${buildImports(file, refs, extra)}\n\n${body}\n`;
  fs.mkdirSync(pathM.dirname(pathM.join(SRC_DIR, file)), { recursive: true }); fs.writeFileSync(pathM.join(SRC_DIR, file), out); written.push(file);
}
fs.writeFileSync(pathM.join(SRC_DIR, 'monsters/ids.js'), `// Module-level counters shared by every monster factory (ES imports are read-only, so writers go through these functions).
let nextMonsterId = 1;
let nextDestructibleId = 1;
let nextPickupId = 1;
let nextFxSeed = 300;
export const mSeed = () => (nextFxSeed = (nextFxSeed + 13) % 99991);
export const takeMonsterId = () => nextMonsterId++;
export const takeDestructibleId = () => nextDestructibleId++;
export const takePickupId = () => nextPickupId++;
`);
// facade: createMonsterManager stays (layer A), imports from new modules
let mgrText = L.slice(mgr.s - 1, mgr.e).join('\n'); const extra = {};
for (const [fn, re] of Object.entries(counterUse)) if (re.test(mgrText)) extra[fn] = 'monsters/ids.js';
for (const [re, rep] of ID_REWRITE) mgrText = mgrText.replace(re, rep);
const mrefs = new Set(mgrRefs); for (const c of ['nextMonsterId', 'nextPickupId', 'nextDestructibleId']) mrefs.delete(c);
const facade = `${buildImports('monsters.js', mrefs, extra)}\n\nexport { getBiomeForWave } from './monsters/manager/waveDirector.js';\nexport { ELITE_AFFIXES, applyEliteAffix, applyTormentScaling } from './monsters/elites.js';\n\n${mgrText}\n`;
fs.writeFileSync(SRC, facade);
console.log('written', written.length + 1, 'modules; facade lines', facade.split('\n').length);
