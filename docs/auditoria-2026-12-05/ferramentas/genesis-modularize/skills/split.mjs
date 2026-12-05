// Dry-run codemod: splits <proj>/src/game/skills.js into src/game/skills/** by moving whole
// top-level declarations (verbatim) and, in phase "full", extracting updatePlayerAction branches
// and the blink/guard blocks of startPlayerAction. Scratch-only tool to validate the plan.
// Usage: node split.mjs <projDir> core|full
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const eslintScope = require('eslint-scope');

const [proj, phase] = process.argv.slice(2);
const FILE = join(proj, 'src/game/skills.js');
const code = readFileSync(FILE, 'utf8');
const L = code.split('\n'); // L[i-1] = line i
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const modScope = sm.scopes.find((s) => s.type === 'module');
const refs = [];
for (const s of sm.scopes) for (const r of s.references) if (r.resolved && r.resolved.scope === modScope) refs.push({ name: r.identifier.name, line: r.identifier.loc.start.line });

// ---- imports of the original file
const importOf = new Map(); // local -> {source, imported|null(namespace)}
for (const st of ast.body) if (st.type === 'ImportDeclaration') for (const sp of st.specifiers) importOf.set(sp.local.name, { source: st.source.value, imported: sp.type === 'ImportNamespaceSpecifier' ? null : sp.imported.name });

// ---- top-level declarations
const decl = new Map(); // name -> {start,end,exported,node}
for (const st of ast.body) {
  const n = st.declaration || st;
  const exported = st.type === 'ExportNamedDeclaration' && !!st.declaration;
  let names = [];
  if (n.type === 'FunctionDeclaration') names = [n.id.name];
  else if (n.type === 'VariableDeclaration') names = n.declarations.map((d) => d.id.name);
  else continue;
  let start = st.loc.start.line;
  while (start > 1 && /^\s*(\/\/|\/\*\*|\*|\*\/)/.test(L[start - 2])) start--; // attach leading comments
  for (const nm of names) decl.set(nm, { start, end: st.loc.end.line, exported, node: n, st });
}
const originalExports = [...decl].filter(([, d]) => d.exported).map(([n]) => n);

// ---- target layout
const CORE = {
  'palettes.js': ['STEEL_HEX', 'VOID_PAL', 'PLAGUE_PAL', 'createPaletteMap', 'PALETTE_MAPS'],
  'world.js': ['nextSeed', 'seed', 'getCombatWorld', 'emitSfx', 'getZScale', 'YAW_STEPS', 'YAW_STEP', 'normalizeYaw', 'snapYaw', 'turnTowardYaw', 'syncPlayerYawFromAim', 'getWorldBounds', 'clampPosSafe', 'advanceAlongWorld', 'spawnWorldFx', 'resolveFloatingTextColor', 'spawnFloatingText'],
  'actors.js': ['buildActorFromPose', 'buildBoxActor', 'getActorDescForMonster', 'cleanPose', 'DEFENSE_POSES', 'HURT_POSE_TRACK'],
  'aim.js': ['makeProjectileAngle', 'getPlayerAimVector', 'findBestAimPoint', 'resolveTargetedPoint', 'resolveActionAngle'],
  'status.js': ['SILENT_STATUS_FX', 'setMonsterStatusSkin', 'applyStatusToMonster', 'clearMonsterStatus'],
  'damage.js': ['triggerChainArc', 'spawnScorchedPool', 'hitDestructiblesInBox', 'applyDamageToMonster', 'hitMonstersInBox'],
  'projectiles.js': ['spawnMageProjectile'],
  'defense.js': ['addTimedPlayerFx', 'spawnParryRadiantBurst', 'reflectProjectile', 'triggerPaladinParryBonus', 'tryParryProjectiles', 'stopPlayerDefense', 'resolvePlayerDefense', 'resolveIncomingProjectileOnPlayer'],
  'mobility.js': ['setPlayerSprint'],
  'companion.js': ['createPlayerCompanion', 'updatePlayerCompanion'],
};
const HEROES = {
  'heroes/knight.js': { starts: ['startKnightSlash', 'startKnightBladeCombo', 'startKnightDashStrike', 'startKnightGroundPound'], acts: ['sword-slash', 'blade-combo', 'dash-strike', 'ground-pound'] },
  'heroes/knightMasteries.js': { starts: ['startKnightHolySmite', 'startKnightSeismicTremor', 'startKnightStormDash', 'startKnightBloodCleave'], acts: ['holy-smite', 'seismic-tremor', 'storm-dash', 'blood-cleave'] },
  'heroes/mage.js': { starts: ['startMageBolt', 'startMageFireball', 'startMageFrostNova', 'startMageLightningCall'], acts: ['arcane-bolt', 'fireball', 'frost-nova', 'lightning-call'] },
  'heroes/mageMasteries.js': { starts: ['startMageFireTornado', 'startMageMeteorCall', 'startMageBlizzardVortex', 'startMageShatterLance'], acts: ['fire-tornado', 'meteor-call', 'blizzard-vortex', 'shatter-lance'] },
  'heroes/ranger.js': { starts: ['startRangerQuickShot', 'startRangerDaggerFlurry', 'startRangerArrowVolley', 'startRangerStarfall'], acts: ['quick-shot', 'dagger-flurry', 'arrow-volley', 'starfall-barrage'] },
  'heroes/rangerMasteries.js': { starts: ['startRangerVenomRain', 'startRangerPiercingNova', 'startRangerShadowReap', 'startRangerFrostFangs'], acts: ['venom-rain', 'piercing-nova', 'shadow-reap', 'frost-fangs'] },
  'heroes/paladinEffects.js': { starts: ['spawnConsecrationZone', 'spawnBlessedHammers'], acts: [] },
  'heroes/paladin.js': { starts: ['startPaladinStrike', 'startPaladinBlessedHammers', 'startPaladinConsecration', 'startPaladinHeavensWrath', 'startPaladinCathedralJudgment', 'startPaladinArchangelDescent'], acts: ['paladin-sunblade', 'paladin-hammer-cleave', 'paladin-hammers', 'paladin-consecration', 'paladin-heavens-wrath', 'cathedral-judgment', 'archangel-descent'] },
  'heroes/necromancer.js': { starts: ['startNecroSkullBolt', 'startNecroHexSigil', 'startNecroOrbitSkulls', 'startNecroPlagueMiasma', 'startNecroSoulHarvest', 'startNecroVoidBlackHole'], acts: ['skull-bolt', 'hex-sigil', 'orbiting-death-skulls', 'plague-miasma', 'soul-harvest', 'void-black-hole'] },
  'heroes/cleric.js': { starts: ['startClericRadiantBolt', 'startClericSolarPiercer', 'startClericSanctuaryWell', 'startClericJudgementOfDawn', 'startClericChoirResurrection', 'startClericHaloStorm'], acts: ['radiant-bolt', 'solar-piercer', 'sanctuary-well', 'judgement-of-dawn', 'choir-of-resurrection', 'cathedral-halo-storm'] },
};

// piece = { name, text, refLines: [[a,b],...], extraRefs: [], exported }
const modules = new Map(); // path -> pieces[]
const home = new Map(); // symbol -> module path
const add = (path, piece) => { if (!modules.has(path)) modules.set(path, []); modules.get(path).push(piece); home.set(piece.name, path); };
const sliceLines = (a, b) => L.slice(a - 1, b).join('\n');
const exportify = (text, name) => text.replace(new RegExp(`^(\\s*)(function|const|let) ${name}\\b`, 'm'), '$1export $2 ' + name);

function declPiece(name) {
  const d = decl.get(name);
  let text = sliceLines(d.start, d.end);
  if (!d.exported && name !== 'nextSeed') text = exportify(text, name);
  return { name, text, refLines: [[d.start, d.end]], extra: [] };
}
for (const [path, names] of Object.entries(CORE)) for (const n of names) add(path, declPiece(n));

const pascal = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const dedent2 = (t) => t.split('\n').map((l) => l.replace(/^ {2}/, '')).join('\n');
let remainingNames = [...decl.keys()].filter((n) => !home.has(n));

if (phase === 'full') {
  // hero start functions
  for (const [path, h] of Object.entries(HEROES)) for (const n of h.starts) add(path, declPiece(n));
  // updatePlayerAction branches
  const upa = decl.get('updatePlayerAction').node;
  const actHome = new Map();
  for (const [path, h] of Object.entries(HEROES)) for (const a of h.acts) actHome.set(a, path);
  const replacements = []; // [startChar, endChar, newText]
  for (const st of upa.body.body) {
    if (st.type !== 'IfStatement') continue;
    const test = code.slice(...st.test.range);
    const ids = [...test.matchAll(/act\.id === '([^']+)'/g)].map((m) => m[1]);
    if (!ids.length) continue;
    const fnName = 'update' + pascal(ids[0]);
    const path = actHome.get(ids[0]);
    if (!path) throw new Error('no home for ' + ids[0]);
    const a = st.loc.start.line, b = st.loc.end.line;
    let c = a; while (/^\s*\/\//.test(L[c - 2])) c--; // leading // comments
    const comment = c < a ? dedent2(sliceLines(c, a - 1)) + '\n' : '';
    const inner = sliceLines(a + 1, b - 1); // body lines between `if (...) {` and `}`
    if (!/\{\s*$/.test(L[a - 1]) || L[b - 1].trim() !== '}') throw new Error('unexpected branch shape at ' + a);
    add(path, { name: fnName, text: `${comment}export function ${fnName}(player, dt, ctx, act) {\n${dedent2(inner)}\n}`, refLines: [[a, b]], extra: [] });
    replacements.push([c, b, `  if (${test}) return ${fnName}(player, dt, ctx, act);`, fnName]);
  }
  const d = decl.get('updatePlayerAction');
  const out = [];
  let line = d.start; const reps = replacements.sort((x, y) => x[0] - y[0]);
  for (const [a, b, t] of reps) { out.push(sliceLines(line, a - 1)); out.push(t); line = b + 1; }
  out.push(sliceLines(line, d.end));
  add('actions.js', { name: 'updatePlayerAction', text: out.join('\n').replace(/\n{3,}/g, '\n\n'), refLines: [[d.start, 3366], [5842, d.end]], extra: replacements.map((r) => r[3]) });

  // startPlayerAction: extract blink (1833-1965) and guard (1967-2028)
  const sp = decl.get('startPlayerAction');
  const blinkA = 1833, blinkB = 1965, guardA = 1967, guardB = 2028;
  if (!/^\s{4}if \($/.test(L[blinkA - 1]) || !/Enter Guard/.test(L[guardA - 1])) throw new Error('startPlayerAction shape changed');
  add('mobility.js', { name: 'tryStartBlink', text: `// Blink / Shadow Evasion / Wraith Step / Angelic Glide (mage, ranger, necromancer, cleric). True when it moved.\nexport function tryStartBlink(player, input, ctx) {\n${dedent2(sliceLines(blinkA, blinkB))}\n  return false;\n}`, refLines: [[blinkA, blinkB]], extra: [] });
  add('defense.js', { name: 'enterGuardStance', text: `export function enterGuardStance(player, ctx) {\n${dedent2(sliceLines(guardA, guardB))}\n}`, refLines: [[guardA, guardB]], extra: [] });
  const spText = [sliceLines(sp.start, blinkA - 1), '    if (tryStartBlink(player, input, ctx)) return true;', '', '    return enterGuardStance(player, ctx);', sliceLines(guardB + 1, sp.end)].join('\n');
  add('actions.js', { name: 'startPlayerAction', text: spText, refLines: [[sp.start, blinkA - 1], [guardB + 1, sp.end]], extra: ['tryStartBlink', 'enterGuardStance'] });
  remainingNames = [...decl.keys()].filter((n) => !home.has(n));
  if (remainingNames.length) throw new Error('unassigned: ' + remainingNames.join(','));
}

// ---- emit modules with computed imports
const SKILLS_DIR = join(proj, 'src/game/skills');
const ORIG_DIR = join(proj, 'src/game');
function relSpec(fromFile, toAbs) { let r = relative(dirname(fromFile), toAbs); if (!r.startsWith('.')) r = './' + r; return r; }
const report = [];
for (const [path, pieces] of modules) {
  const abs = join(SKILLS_DIR, path);
  const own = new Set(pieces.map((p) => p.name));
  for (const p of pieces) if (decl.get(p.name)?.node.type === 'VariableDeclaration') decl.get(p.name).node.declarations.forEach((x) => own.add(x.id.name));
  const need = new Set();
  for (const p of pieces) {
    for (const r of refs) if (p.refLines.some(([a, b]) => r.line >= a && r.line <= b)) need.add(r.name);
    p.extra.forEach((n) => need.add(n));
  }
  const bySource = new Map(); // spec -> {named:Set, ns: name}
  const push = (spec, entry) => { if (!bySource.has(spec)) bySource.set(spec, { named: new Set(), ns: [] }); entry.ns ? bySource.get(spec).ns.push(entry.ns) : bySource.get(spec).named.add(entry.named); };
  for (const n of need) {
    if (own.has(n)) continue;
    if (importOf.has(n)) {
      const im = importOf.get(n);
      const spec = relSpec(abs, resolve(ORIG_DIR, im.source));
      im.imported === null ? push(spec, { ns: n }) : push(spec, { named: im.imported === n ? n : `${im.imported} as ${n}` });
    } else if (home.has(n)) {
      push(relSpec(abs, join(SKILLS_DIR, home.get(n))), { named: n });
    } else if (decl.has(n)) {
      push(relSpec(abs, FILE), { named: n }); // still in skills.js (phase core) -> would be a cycle
      report.push(`CYCLE-RISK ${path} imports ${n} from skills.js`);
    } else throw new Error('unknown ' + n);
  }
  const lines = [];
  const specs = [...bySource.keys()].sort((a, b) => (a.includes('vendor') === b.includes('vendor') ? 0 : a.includes('vendor') ? -1 : 1));
  for (const spec of specs) {
    const e = bySource.get(spec);
    for (const ns of e.ns.sort()) lines.push(`import * as ${ns} from '${spec}';`);
    if (e.named.size) lines.push(`import { ${[...e.named].sort().join(', ')} } from '${spec}';`);
  }
  const text = lines.join('\n') + '\n\n' + pieces.map((p) => p.text).join('\n\n') + '\n';
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  report.push(`${String(text.split('\n').length).padStart(5)}  src/game/skills/${path}`);
}

// ---- rewrite skills.js
const facade = [];
if (phase === 'full') {
  facade.push('// Facade: the skill system lives in ./skills/. Keep this export list identical for heroes.js / monsters.js.');
  const byMod = new Map();
  for (const n of originalExports) { const m = home.get(n); if (!byMod.has(m)) byMod.set(m, []); byMod.get(m).push(n); }
  for (const [m, ns] of byMod) facade.push(`export { ${ns.join(', ')} } from './skills/${m}';`);
  facade.push(`export { STAND, READY } from '../../vendor/pixelfx/src/core/index.js';`);
  writeFileSync(FILE, facade.join('\n') + '\n');
} else {
  // phase core: drop moved decl lines, add imports from new modules, re-export moved public names
  const moved = [...home.keys()];
  const kill = new Set();
  for (const n of moved) { const d = decl.get(n); for (let i = d.start; i <= d.end; i++) kill.add(i); }
  // which moved names are still referenced by what stays
  const stillNeeded = new Set(refs.filter((r) => !kill.has(r.line)).map((r) => r.name).filter((n) => home.has(n)));
  const imp = new Map();
  for (const n of stillNeeded) { const m = home.get(n); if (!imp.has(m)) imp.set(m, []); imp.get(m).push(n); }
  const reexp = new Map();
  for (const n of originalExports.filter((n) => home.has(n))) { const m = home.get(n); if (!reexp.has(m)) reexp.set(m, []); reexp.get(m).push(n); }
  // drop now-unused original imports
  const keptRefs = new Set(refs.filter((r) => !kill.has(r.line)).map((r) => r.name));
  const body = [];
  for (let i = 1; i <= L.length; i++) {
    if (kill.has(i)) continue;
    body.push(L[i - 1]);
  }
  let text = body.join('\n').replace(/\n{3,}/g, '\n\n');
  // remove unused vendor imports (namespace and named)
  text = text.replace(/^import \* as (\w+) from '[^']+';\n/gm, (m, n) => (keptRefs.has(n) ? m : ''));
  const header = [...imp].map(([m, ns]) => `import { ${ns.sort().join(', ')} } from './skills/${m}';`).join('\n');
  const footer = [...reexp].map(([m, ns]) => `export { ${ns.join(', ')} } from './skills/${m}';`).join('\n');
  text = text.replace(/(import \{ WORLD_BOUNDS \} from '\.\.\/engine\/arena\.js';\n)/, `$1${header}\n`) + '\n' + footer + '\n';
  writeFileSync(FILE, text);
  report.push(`${String(text.split('\n').length).padStart(5)}  src/game/skills.js (after core move)`);
}
console.log(report.join('\n'));
