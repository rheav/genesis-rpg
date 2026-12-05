// Layer B prototype: split createMonsterManager (runs on a tree already produced by split.cjs layer A,
// but reads ranges from the ORIGINAL snapshot so line numbers match the plan).
const fs = require('fs'); const pathM = require('path');
const ROOT = process.argv[2];
process.argv[2] = process.env.ORIG_ROOT; // analyse original
const A = require('./split.cjs');
const { L, topRefs, imports } = A;
const SRC_DIR = `${ROOT}/src/game`;
const ID_REWRITE = [[/nextMonsterId\+\+/g, 'takeMonsterId()'], [/nextPickupId\+\+/g, 'takePickupId()'], [/nextDestructibleId\+\+/g, 'takeDestructibleId()']];
const counterFns = { takeMonsterId: /nextMonsterId\+\+/, takePickupId: /nextPickupId\+\+/, takeDestructibleId: /nextDestructibleId\+\+/ };
// where layer-A put every top-level name
const homeA = {
  'monsters/ids.js': ['mSeed'], 'monsters/steering.js': ['YAW_STEP', 'steerMonsterYawToAngle', 'steerMonsterYaw', 'makeAnglePair', 'findChaseTarget', 'stepChaseWithSlide'],
  'monsters/poses.js': ['computeEnemyIdlePose', 'computeEnemyWalkPose'], 'monsters/statuses.js': ['getActiveStatusList', 'updateMonsterStatuses'],
  'monsters/bossPalettes.js': ['BOSS_PALETTES'], 'monsters/factories/critters.js': ['makeDummy', 'makeSkull', 'makeSlime', 'makeGhost'],
  'monsters/factories/humanoids.js': ['makeSkeleton', 'makeCultist', 'makeArcher', 'makeSummoner'], 'monsters/factories/bosses.js': ['makeMimic', 'makeBoss'],
  'monsters/elites.js': ['ELITE_AFFIXES', 'ELITE_TITLES', 'getEnemyActorDesc', 'attachSingleEliteAffix', 'applyEliteAffix', 'applyTormentScaling'],
  'monsters/pickups.js': ['getMaterialPalette', 'resolveMonsterMaterialDrop', 'createPickupEntry'],
  'monsters/ai/attacks.js': ['dealMonsterDamage', 'executeSkeletonCleave', 'executeArcherShot', 'executeSummonerSpell', 'executeSlimeSplat', 'executeCultistSpell'],
  'monsters/ai/bossPatterns.js': ['spawnBossProjectile', 'executeBossPattern'], 'monsters/ai/monsterAI.js': ['updateMonsterAI'],
  'monsters/manager/waveDirector.js': ['BIOME_CYCLE', 'getBiomeForWave', 'chooseClearSpawn'],
};
const home = new Map(); for (const [f, ns] of Object.entries(homeA)) for (const n of ns) home.set(n, f);
const newHome = { pickupMethods: 'monsters/pickups.js', updatePickups: 'monsters/pickups.js', sceneSpawnMethods: 'monsters/manager/sceneSpawns.js', updateWorldHazards: 'monsters/manager/sceneSpawns.js',
  waveMethods: 'monsters/manager/waveDirector.js', updateWaveDirector: 'monsters/manager/waveDirector.js', destructibleMethods: 'monsters/manager/destructibles.js', updateDestructibles: 'monsters/manager/destructibles.js',
  updateProjectiles: 'monsters/manager/projectiles.js', handleMonsterDeath: 'monsters/manager/monsterDeath.js', updateMonsters: 'monsters/manager/monsterTick.js', separateMonsters: 'monsters/manager/monsterTick.js',
  createMonsterManager: 'monsters/manager/createMonsterManager.js' };
function relSpec(fromFile, spec) { const abs = pathM.resolve(SRC_DIR, spec); let r = pathM.relative(pathM.dirname(pathM.join(SRC_DIR, fromFile)), abs); if (!r.startsWith('.')) r = './' + r; return r; }
function importsFor(file, refs, extraNames) {
  const by = new Map(); const ns = [];
  const add = (sp, n) => { if (!by.has(sp)) by.set(sp, []); if (!by.get(sp).includes(n)) by.get(sp).push(n); };
  for (const r of refs) {
    if (['nextMonsterId', 'nextPickupId', 'nextDestructibleId', 'nextFxSeed'].includes(r)) continue;
    if (imports.has(r)) { const im = imports.get(r); const sp = relSpec(file, im.spec); if (im.imported === '*') ns.push(`import * as ${r} from '${sp}';`); else add(sp, r); }
    else if (home.has(r)) { if (home.get(r) !== file) add(relSpec(file, './' + home.get(r)), r); }
    else throw new Error('unknown ref ' + r + ' in ' + file);
  }
  for (const [n, f] of extraNames) if (f !== file) add(relSpec(file, './' + f), n);
  return [...ns, ...[...by].map(([sp, n]) => `import { ${n.sort().join(', ')} } from '${sp}';`)].join('\n');
}
const slice = (a, b, dedent = 0) => L.slice(a - 1, b).map((l) => (dedent && l.startsWith(' '.repeat(dedent)) ? l.slice(dedent) : l)).join('\n');
function counters(text) { const ex = []; for (const [fn, re] of Object.entries(counterFns)) if (re.test(text)) ex.push([fn, 'monsters/ids.js']); for (const [re, rep] of ID_REWRITE) text = text.replace(re, rep); return [text, ex]; }
function refsOf(ranges) { const s = new Set(); for (const [a, b] of ranges) for (const r of topRefs(a, b)) s.add(r); return s; }
// generated pieces: {file, ranges(for refs), text, extra}
const pieces = {};
function addPiece(file, ranges, text, extra = []) { if (!pieces[file]) pieces[file] = { ranges: [], texts: [], extra: [] }; pieces[file].ranges.push(...ranges); pieces[file].texts.push(text); pieces[file].extra.push(...extra); }
const methods = (name, ranges) => `export function ${name}(manager) {\n  return {\n${ranges.map(([a, b]) => slice(a, b)).join('\n\n')}\n  };\n}`;
const fn = (sig, a, b, dedent) => `export function ${sig} {\n${slice(a, b, dedent)}\n}`;

addPiece('monsters/pickups.js', [[1137, 1156], [1842, 1941]], methods('pickupMethods', [[1137, 1156]]) + '\n\n' +
  `export function updatePickups(manager, dt, player, ctx, zScale) {\n${slice(1841, 1941, 4)}\n}`);
addPiece('monsters/manager/sceneSpawns.js', [[1158, 1392], [1749, 1823]], methods('sceneSpawnMethods', [[1158, 1392]]) + '\n\n' + fn('updateWorldHazards(manager, dt, player, ctx, scene, zScale)', 1748, 1823, 4));
addPiece('monsters/manager/waveDirector.js', [[1394, 1428], [1572, 1733], [2543, 2669]], methods('waveMethods', [[1394, 1428], [1572, 1733]]) + '\n\n' + fn('updateWaveDirector(manager, dt, player, ctx, scene, zScale)', 2542, 2669, 4));
addPiece('monsters/manager/destructibles.js', [[1430, 1511], [1836, 1839]], methods('destructibleMethods', [[1430, 1511]]) + '\n\n' + fn('updateDestructibles(manager, dt)', 1835, 1839, 4));
addPiece('monsters/manager/projectiles.js', [[1956, 2117]], fn('updateProjectiles(manager, dt, player, ctx, scene)', 1955, 2117, 4));
addPiece('monsters/manager/monsterDeath.js', [[2186, 2395]], fn('handleMonsterDeath(manager, m, player, ctx, scene, zScale)', 2186, 2395, 8));
addPiece('monsters/manager/monsterTick.js', [[2120, 2185], [2396, 2540]],
  `export function updateMonsters(manager, dt, player, ctx, scene, zScale) {\n${slice(2119, 2185, 4)}\n          handleMonsterDeath(manager, m, player, ctx, scene, zScale);\n${slice(2396, 2516, 4)}\n}\n\n` +
  fn('separateMonsters(manager, zScale)', 2518, 2540, 4), [['handleMonsterDeath', 'monsters/manager/monsterDeath.js']]);
addPiece('monsters/manager/createMonsterManager.js', [[1101, 1135], [1513, 1570], [1735, 1746], [1825, 1833], [1943, 1953]],
`export function createMonsterManager() {
${slice(1101, 1135)}

${slice(1513, 1570)}

${slice(1735, 1746)}

      updateWorldHazards(manager, dt, player, ctx, scene, zScale);

${slice(1825, 1833)}

      updateDestructibles(manager, dt);
      updatePickups(manager, dt, player, ctx, zScale);

${slice(1943, 1953)}

      updateProjectiles(manager, dt, player, ctx, scene);
      updateMonsters(manager, dt, player, ctx, scene, zScale);
      separateMonsters(manager, zScale);
      updateWaveDirector(manager, dt, player, ctx, scene, zScale);
    },
  };

  Object.assign(manager, pickupMethods(manager), sceneSpawnMethods(manager), waveMethods(manager), destructibleMethods(manager));
  return manager;
}`, Object.entries(newHome).filter(([n]) => n !== 'createMonsterManager' && n !== 'handleMonsterDeath'));

for (const [file, p] of Object.entries(pieces)) {
  let [text, ex] = counters(p.texts.join('\n\n'));
  const refs = refsOf(p.ranges);
  const target = pathM.join(SRC_DIR, file);
  let existing = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  let existingBody = existing.replace(/^(import[^;]+;\n)+\n?/, '');
  const existingImports = existing.slice(0, existing.length - existingBody.length);
  // merge: recompute imports for refs of new text + keep old import lines
  const imp = importsFor(file, refs, [...p.extra, ...ex]);
  const by = new Map(); const nsl = new Set();
  for (const ln of (existingImports + '\n' + imp).split('\n').filter(Boolean)) {
    let mm = ln.match(/^import \{ (.+) \} from '(.+)';$/);
    if (mm) { const set = by.get(mm[2]) || new Set(); mm[1].split(', ').forEach((n) => set.add(n)); by.set(mm[2], set); continue; }
    nsl.add(ln);
  }
  const merged = [...nsl, ...[...by].map(([sp, set]) => `import { ${[...set].sort().join(', ')} } from '${sp}';`)].join('\n');
  fs.mkdirSync(pathM.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${merged}\n\n${existingBody ? existingBody.trimEnd() + '\n\n' : ''}${text}\n`);
}
fs.writeFileSync(`${SRC_DIR}/monsters.js`, `// Facade: public API of the monster system. Implementation lives in ./monsters/.
export { createMonsterManager } from './monsters/manager/createMonsterManager.js';
export { getBiomeForWave } from './monsters/manager/waveDirector.js';
export { ELITE_AFFIXES, applyEliteAffix, applyTormentScaling } from './monsters/elites.js';
`);
console.log('layer B done');
