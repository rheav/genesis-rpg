// Prototype of the proposed split, applied to a scratch COPY (never the real project).
// usage: node apply.mjs <origRoot> <protoRoot> <uptoStep>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [ORIG, PROTO, UPTO] = process.argv.slice(2);
const upto = Number(UPTO);
const src = {};
const L = (f) => (src[f] ??= readFileSync(join(ORIG, f), 'utf8').split('\n'));
const take = (f, a, b) => L(f).slice(a - 1, b).join('\n');
const exp = (text, names) => names.reduce((t, n) => t.replace(new RegExp(`^(const|let|function) ${n}\\b`, 'm'), `export $1 ${n}`), text);
const write = (rel, text) => { mkdirSync(dirname(join(PROTO, rel)), { recursive: true }); writeFileSync(join(PROTO, rel), text.replace(/\n{3,}/g, '\n\n').trimStart() + (text.endsWith('\n') ? '' : '\n')); };
const keep = (f, ranges) => L(f).filter((_, i) => !ranges.some(([a, b]) => i + 1 >= a && i + 1 <= b)).join('\n');
const PFX = "'../../vendor/pixelfx/src/core/index.js'";
const PFX3 = "'../../../vendor/pixelfx/src/core/index.js'";

const H = 'src/game/heroes.js', O = 'src/engine/organicSprites.js', U = 'src/game/upgrades.js', I = 'src/game/inventory.js';

// ---------- organicSprites (steps 1-2) ----------
if (upto >= 1) {
  write('src/data/visualModels.js', [
    '// Visual model catalogue: hero select (HERO_VISUAL_MODELS) and organic sprite renderer (ORGANIC_*).',
    exp(take(H, 61, 67), ['VALID_VISUAL_MODEL_IDS']), '', take(O, 29, 109), ''].join('\n'));
  write('src/data/organicClassPresets.js', exp(take(O, 111, 392), ['CLASS_PRESETS']) + '\n');
}
if (upto >= 2) {
  write('src/engine/organic/grid.js', [`import { hex } from ${PFX3};`, '', exp(take(O, 14, 27), ['MAT']), '', exp(take(O, 399, 454), ['getWorkGrid', 'toUint32', 'pSet', 'pDisk', 'pLineThick']), ''].join('\n'));
  write('src/engine/organic/props.js', [`import { MAT, pSet, pDisk, pLineThick } from './grid.js';`, '', exp(take(O, 492, 752), ['drawOpenHardcoverBook', 'drawSolidStaffFinial', 'drawSolidSword', 'drawSolidMaul', 'drawSolidScythe', 'drawSolidKiteShield', 'drawSolidBow', 'drawFetishSkull']), ''].join('\n'));
  write('src/engine/organic/headgear.js', [`import { MAT, pSet, pDisk, pLineThick } from './grid.js';`, '', exp(take(O, 754, 963), ['drawHeadgearAndHair']), ''].join('\n'));
  write('src/engine/organic/heroBuilder.js', [
    `import { ORGANIC_MODEL_META } from '../../data/visualModels.js';`,
    `import { CLASS_PRESETS } from '../../data/organicClassPresets.js';`,
    `import { MAT, pSet, pDisk, pLineThick } from './grid.js';`,
    `import { drawOpenHardcoverBook, drawSolidStaffFinial, drawSolidSword, drawSolidMaul, drawSolidScythe, drawSolidKiteShield, drawSolidBow, drawFetishSkull } from './props.js';`,
    `import { drawHeadgearAndHair } from './headgear.js';`, '', exp(take(O, 965, 1304), ['drawOrganicHeroToGrid']), ''].join('\n'));
  write('src/engine/organic/blit.js', [`import { SKINS, hex, mix, clamp } from ${PFX3};`, `import { MAT, toUint32 } from './grid.js';`, '',
    take(O, 11, 12), '', take(O, 394, 397), '', exp(take(O, 1306, 1456), ['blitGridScaled']), ''].join('\n'));
  write(O, [
    `import { createFrame, clearFrame, composite, hex } from ${PFX};`,
    `import { ORGANIC_MODEL_META, ORGANIC_HERO_IDS } from '../data/visualModels.js';`,
    `import { getWorkGrid } from './organic/grid.js';`,
    `import { drawOrganicHeroToGrid } from './organic/heroBuilder.js';`,
    `import { blitGridScaled } from './organic/blit.js';`,
    '',
    `export { ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, ORGANIC_HERO_IDS } from '../data/visualModels.js';`,
    '', take(O, 456, 490), '', take(O, 1458, 1540)].join('\n'));
}
// ---------- upgrades (step 3) ----------
if (upto >= 3) {
  write('src/data/upgradePool.js', take(U, 13, 263) + '\n');
  write('src/data/masteryBranches.js', take(U, 265, 646) + '\n');
  write(U, [take(U, 1, 12),
    `import { UPGRADE_POOL, UPGRADE_BY_ID } from '../data/upgradePool.js';`,
    `import { MASTERY_BRANCHES, MASTERY_BY_ID } from '../data/masteryBranches.js';`,
    '', `export { UPGRADE_POOL, UPGRADE_BY_ID, MASTERY_BRANCHES, MASTERY_BY_ID };`, '', take(U, 648, 1066)].join('\n'));
}
// ---------- inventory data (step 4) + logic (step 5) ----------
if (upto >= 4) {
  write('src/data/items.js', [take(I, 8, 47), '', take(I, 85, 90), ''].join('\n'));
  write('src/data/gearPool.js', [`import { buildTemplate } from '../game/inventory/gearNormalize.js';`, '', exp(take(I, 132, 660), ['TEMPLATE_BY_ID']), ''].join('\n'));
  write('src/data/shopOffers.js', [take(I, 854, 884), '', take(I, 1005, 1053), ''].join('\n'));
  write('src/data/questChain.js', exp(take(I, 1167, 1232), ['VANE_COORDS']) + '\n');
  write('src/data/enchantElements.js', take(I, 1514, 1561) + '\n');
  write('src/game/inventory/gearNormalize.js', [`import { RARITY_META } from '../../data/items.js';`, '', exp(take(I, 96, 130), ['normalizeBonuses', 'normalizeVisuals', 'buildTemplate']), ''].join('\n'));
}
if (upto >= 5) {
  const D = "'../../data/items.js'";
  write('src/game/inventory/materials.js', [`import { VALID_FARM_MATERIAL_IDS, FARM_MATERIALS } from ${D};`, '', take(I, 49, 83), ''].join('\n'));
  write('src/game/inventory/gearItems.js', [
    `import { createFx, PAL } from ${PFX3};`,
    `import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';`,
    `import { GEAR_SLOTS, RARITY_ORDER, RARITY_META, MAX_BACKPACK_SIZE } from ${D};`,
    `import { GEAR_POOL, TEMPLATE_BY_ID } from '../../data/gearPool.js';`,
    `import { normalizeBonuses, normalizeVisuals } from './gearNormalize.js';`, '',
    '// Single shared counters: every FX seed / item uid in the inventory domain comes from here.',
    exp(take(I, 92, 94), ['nextSeed']), '', take(I, 662, 852), ''].join('\n'));
  write('src/game/inventory/shops.js', [
    `import { createFx, PAL } from ${PFX3};`,
    `import * as healMod from '../../../vendor/pixelfx/src/fx/holy/heal.js';`,
    `import * as manaBurstMod from '../../../vendor/pixelfx/src/fx/arcane/mana-burst.js';`,
    `import * as blessingMod from '../../../vendor/pixelfx/src/fx/holy/blessing.js';`,
    `import { FARM_MATERIALS, RARITY_META } from ${D};`,
    `import { BLACKSMITH_OFFERS, ALCHEMIST_OFFERS } from '../../data/shopOffers.js';`,
    `import { createDefaultMaterials } from './materials.js';`,
    `import { nextSeed, rollLootItem, giveItemToPlayer } from './gearItems.js';`, '',
    take(I, 886, 1003), '', take(I, 1055, 1165), ''].join('\n'));
  write('src/game/inventory/quests.js', [
    `import { VANE_COORDS, QUEST_CHAIN } from '../../data/questChain.js';`,
    `import { createItemFromTemplate, giveItemToPlayer } from './gearItems.js';`,
    `import { grantPlayerXp } from '../upgrades.js';`, '', take(I, 1234, 1512), ''].join('\n'));
  write('src/game/inventory/forge.js', [
    `import { createFx, PAL } from ${PFX3};`,
    `import * as blessingMod from '../../../vendor/pixelfx/src/fx/holy/blessing.js';`,
    `import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';`,
    `import { GEAR_SLOTS, RARITY_ORDER, RARITY_META, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST } from ${D};`,
    `import { ENCHANT_ELEMENTS } from '../../data/enchantElements.js';`,
    `import { normalizeBonuses, normalizeVisuals } from './gearNormalize.js';`,
    `import { nextSeed, rollLootItem } from './gearItems.js';`, '', take(I, 1563, 1751), ''].join('\n'));
  write('src/game/inventory/stash.js', [`import { MAX_BACKPACK_SIZE, MAX_STASH_SIZE } from ${D};`, `import { cloneGearItem } from './gearItems.js';`, '', take(I, 1753, 1815)].join('\n'));
  write(I, `// Facade: public inventory API. Data in src/data/*, logic in src/game/inventory/*.
export {
  GEAR_SLOTS, RARITY_ORDER, MAX_BACKPACK_SIZE, MAX_STASH_SIZE, ENCHANT_GOLD_COST, ENCHANT_CORE_COST,
  FUSE_GOLD_COST, VALID_FARM_MATERIAL_IDS, FARM_MATERIALS, RARITY_META,
} from '../data/items.js';
export { GEAR_POOL } from '../data/gearPool.js';
export { BLACKSMITH_OFFERS, ALCHEMIST_OFFERS } from '../data/shopOffers.js';
export { QUEST_CHAIN } from '../data/questChain.js';
export { ENCHANT_ELEMENTS } from '../data/enchantElements.js';
export { createDefaultMaterials, normalizeMaterials, addFarmMaterial } from './inventory/materials.js';
export { cloneGearItem, createItemFromTemplate, rollLootItem, computeGearStats, giveItemToPlayer } from './inventory/gearItems.js';
export {
  getBlacksmithCost, getBlacksmithMaterialCost, getBlacksmithOffers, applyBlacksmithUpgrade,
  upgradeBlacksmithRank, getAlchemistOffers, buyAlchemistOffer,
} from './inventory/shops.js';
export {
  createQuestState, normalizeQuestState, getQuestSnapshot, acceptQuest, advanceQuests, claimQuest,
} from './inventory/quests.js';
export { enchantItem, fuseBackpackItems } from './inventory/forge.js';
export { stashStoreItem, stashTakeItem } from './inventory/stash.js';
`);
}
// ---------- heroes (steps 6-8) ----------
// method (4-space indent inside object literal) -> top-level function with explicit leading params
const toFn = (a, b, name, lead) => {
  const lines = L(H).slice(a - 1, b);
  lines[0] = lines[0].replace(/^    (\w+)\((.*)\) \{$/, (_, m, args) => `export function ${name}(${lead}${args ? ', ' + args : ''}) {`);
  lines[lines.length - 1] = lines[lines.length - 1].replace(/^    \},$/, '}');
  return lines.map((l, i) => (i === 0 || i === lines.length - 1 ? l : l.replace(/^    /, ''))).join('\n');
};
const methods = [
  // [start, end, method, fnName, lead params, file]
  [818, 845, 'syncSkillStats', 'syncPlayerSkillStats', 'player', 'playerStance'],
  [847, 851, 'toggleSprint', 'togglePlayerSprint', 'player', 'playerStance'],
  [853, 861, 'setVisualStyle', 'setPlayerVisualStyle', 'player', 'playerStance'],
  [863, 895, 'toggleWeaponStance', 'togglePlayerWeaponStance', 'player', 'playerStance'],
  [907, 954, 'usePotion', 'usePlayerPotion', 'player, meta', 'playerLoadout'],
  [964, 1006, 'equipItem', 'equipPlayerItem', 'player', 'playerLoadout'],
  [1008, 1021, 'unequipSlot', 'unequipPlayerSlot', 'player', 'playerLoadout'],
  [1023, 1042, 'salvageItem', 'salvagePlayerItem', 'player', 'playerLoadout'],
  [1044, 1087, 'exportRunData', 'exportPlayerRunData', 'player', 'playerSave'],
  [1089, 1165, 'restoreRunData', 'restorePlayerRunData', 'player', 'playerSave'],
  [1554, 1690, 'getHudSnapshot', 'getPlayerHudSnapshot', 'player, id, meta', 'playerHud'],
];
const phaseB = [
  [1185, 1193, 'triggerAction', 'triggerPlayerAction', 'player, st', 'playerUpdate'],
  [1195, 1483, 'update', 'updatePlayer', 'player, id, st', 'playerUpdate'],
  [1485, 1531, 'takeDamage', 'damagePlayer', 'player, st', 'playerUpdate'],
  [1533, 1552, 'revive', 'revivePlayer', 'player', 'playerUpdate'],
];
const ST = ['animClock', 'walkClock', 'stepTimer', 'campfireHealTimer', 'lastInput', 'hurtElapsed'];
const wrapper = (a, method, fn, lead) => {
  const args = L(H)[a - 1].match(/^    \w+\((.*)\) \{$/)[1].split(',').map((s) => s.trim().split('=')[0].trim()).filter(Boolean);
  return `    ${method}(${args.join(', ')}) {\n      return ${fn}(${[lead, ...args].join(', ')});\n    },`;
};
const HDR = {
  playerStance: `import { createFx, PAL } from ${PFX3};
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { getActiveMasteryForSkill } from '../upgrades.js';
import { setPlayerSprint, spawnFloatingText } from '../skills.js';
import { saveHeroVisualStyle } from '../storage.js';
import { VALID_VISUAL_MODEL_IDS } from '../../data/visualModels.js';`,
  playerLoadout: `import { createFx } from ${PFX3};
import * as healMod from '../../../vendor/pixelfx/src/fx/holy/heal.js';
import * as manaBurstMod from '../../../vendor/pixelfx/src/fx/arcane/mana-burst.js';
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { buildActorFromPose, spawnFloatingText } from '../skills.js';
import { GEAR_SLOTS, MAX_BACKPACK_SIZE, RARITY_META, cloneGearItem } from '../inventory.js';`,
  playerSave: `import { xpRequiredForLevel } from '../upgrades.js';
import { MAX_BACKPACK_SIZE, cloneGearItem, getQuestSnapshot, normalizeMaterials, normalizeQuestState } from '../inventory.js';
import { VALID_VISUAL_MODEL_IDS } from '../../data/visualModels.js';`,
  playerHud: `import { MAX_BACKPACK_SIZE, getQuestSnapshot, normalizeMaterials } from '../inventory.js';`,
  playerUpdate: `import { createFx, poseAt, STAND, clamp } from ${PFX3};
import * as hitFlashMod from '../../../vendor/pixelfx/src/fx/impacts/hit-flash.js';
import * as healMod from '../../../vendor/pixelfx/src/fx/holy/heal.js';
import {
  DEFENSE_POSES, HURT_POSE_TRACK, buildActorFromPose, clampPosSafe, normalizeYaw, resolvePlayerDefense,
  setPlayerSprint, snapYaw, spawnFloatingText, startPlayerAction, stopPlayerDefense, turnTowardYaw,
  updatePlayerAction, updatePlayerCompanion,
} from '../skills.js';
import { Z_SCALE } from '../../engine/camera.js';
import { computeIdlePose, computeWalkPose } from './poses.js';`,
};
if (upto >= 6) {
  write('src/data/heroes.js', take(H, 76, 446) + '\n');
  write('src/game/hero/poses.js', [`import { STAND, READY } from ${PFX3};`, '', exp(take(H, 448, 638), ['computeIdlePose', 'computeWalkPose']), ''].join('\n'));
}
if (upto >= 6) {
  const active = upto >= 8 ? [...methods, ...phaseB] : upto >= 7 ? methods : [];
  let body = L(H).slice(639, 1695); // lines 640..1695
  const repl = [...active].sort((x, y) => y[0] - x[0]);
  for (const [a, b, m, fn, lead] of repl) body.splice(a - 640, b - a + 1, wrapper(a, m, fn, lead));
  let cp = body.join('\n');
  if (upto >= 8) cp = cp.replace(/  let animClock = 0;\n  let walkClock = 0;\n  let stepTimer = 0\.08;\n  let campfireHealTimer = 0\.25;\n  let lastInput = null;\n  let hurtElapsed = 0;/,
    '  // Mutable animation/locomotion state shared by update/takeDamage/triggerAction (src/game/hero/playerUpdate.js)\n  const st = { animClock: 0, walkClock: 0, stepTimer: 0.08, campfireHealTimer: 0.25, lastInput: null, hurtElapsed: 0 };');
  const files = {};
  for (const [a, b, m, fn, lead, file] of active) {
    let t = toFn(a, b, fn, lead);
    if (file === 'playerUpdate') t = t.replace(new RegExp(`(?<![.\\w])(${ST.join('|')})\\b`, 'g'), 'st.$1');
    (files[file] ??= []).push(t);
  }
  for (const [f, parts] of Object.entries(files)) write(`src/game/hero/${f}.js`, HDR[f] + '\n\n' + parts.join('\n\n') + '\n');
  const imports = Object.entries(files).map(([f]) => `import { ${active.filter((x) => x[5] === f).map((x) => x[3]).join(', ')} } from './hero/${f}.js';`);
  write(H, [take(H, 1, 60),
    `import { HEROES } from '../data/heroes.js';`,
    `import { HERO_VISUAL_MODELS, VALID_VISUAL_MODEL_IDS } from '../data/visualModels.js';`,
    `import { computeIdlePose, computeWalkPose } from './hero/poses.js';`,
    ...imports, '', 'export { HEROES, HERO_VISUAL_MODELS };', '', take(H, 69, 74), '', cp, ''].join('\n'));
}
console.log('applied up to step', upto);
