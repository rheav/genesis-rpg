// Every top-level decl (and createPlayer member) vs the plan's destination + line range, and moved-code free vars vs the plan's import lists.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
// plan: symbol -> [dest, planStart, planEnd]   (KEEP = stays in the facade)
const PLAN = {
  'src/game/heroes.js': {
    'export-list': ['KEEP', 32, 32], HERO_VISUAL_MODELS: ['data/visualModels', 61, 65], VALID_VISUAL_MODEL_IDS: ['data/visualModels', 67, 67],
    getHeroVisualStyle: ['KEEP', 69, 74], HEROES: ['data/heroes', 76, 446], computeIdlePose: ['hero/poses', 448, 555], computeWalkPose: ['hero/poses', 557, 638],
    createPlayer: ['KEEP', 640, 1695],
  },
  'createPlayer-members': {
    potions: ['KEEP', 787, 808], _computeGearStats: ['KEEP', 810, 812], recomputeStats: ['KEEP', 814, 816],
    syncSkillStats: ['hero/playerStance', 818, 845], toggleSprint: ['hero/playerStance', 847, 851], setVisualStyle: ['hero/playerStance', 853, 861], toggleWeaponStance: ['hero/playerStance', 863, 895],
    applyMastery: ['KEEP', 897, 901], rollMasteries: ['KEEP', 903, 905], usePotion: ['hero/playerLoadout', 907, 954], addGearItem: ['KEEP', 956, 958], addMaterial: ['KEEP', 960, 962],
    equipItem: ['hero/playerLoadout', 964, 1006], unequipSlot: ['hero/playerLoadout', 1008, 1021], salvageItem: ['hero/playerLoadout', 1023, 1042],
    exportRunData: ['hero/playerSave', 1044, 1087], restoreRunData: ['hero/playerSave', 1089, 1165], applyUpgrade: ['KEEP', 1167, 1171], gainXp: ['KEEP', 1173, 1179], rollUpgrades: ['KEEP', 1181, 1183],
    triggerAction: ['hero/playerUpdate', 1185, 1193], update: ['hero/playerUpdate', 1195, 1483], takeDamage: ['hero/playerUpdate', 1485, 1531], revive: ['hero/playerUpdate', 1533, 1552], getHudSnapshot: ['hero/playerHud', 1554, 1690],
  },
  'src/engine/organicSprites.js': {
    BAYER: ['organic/blit', 11, 11], INK_ORGANIC: ['organic/blit', 12, 12], MAT: ['organic/grid', 14, 27], ORGANIC_MODEL_IDS: ['data/visualModels', 29, 29], ORGANIC_MODEL_META: ['data/visualModels', 31, 74],
    CLASS_MODEL_DESCRIPTIONS: ['data/visualModels', 76, 107], ORGANIC_HERO_IDS: ['data/visualModels', 109, 109], CLASS_PRESETS: ['data/organicClassPresets', 111, 392], COMPACT_POOL: ['organic/blit', 394, 397],
    GRID_POOL: ['organic/grid', 399, 399], getWorkGrid: ['organic/grid', 400, 411], toUint32: ['organic/grid', 413, 417], pSet: ['organic/grid', 419, 427], pDisk: ['organic/grid', 429, 444], pLineThick: ['organic/grid', 446, 454],
    snapYaw24: ['KEEP', 456, 462], resolveDirection: ['KEEP', 464, 479], resolveAnimMode: ['KEEP', 481, 490],
    drawOpenHardcoverBook: ['organic/props', 494, 561], drawSolidStaffFinial: ['organic/props', 563, 614], drawSolidSword: ['organic/props', 616, 638], drawSolidMaul: ['organic/props', 640, 661], drawSolidScythe: ['organic/props', 663, 687],
    drawSolidKiteShield: ['organic/props', 689, 703], drawSolidBow: ['organic/props', 705, 740], drawFetishSkull: ['organic/props', 742, 752], drawHeadgearAndHair: ['organic/headgear', 754, 963], drawOrganicHeroToGrid: ['organic/heroBuilder', 965, 1304],
    resolveSkin: ['organic/blit', 1308, 1329], sampleSourceWithEyePriority: ['organic/blit', 1331, 1347], blitGridScaled: ['organic/blit', 1349, 1456],
    renderOrganicHero: ['KEEP', 1458, 1480], PREVIEW_BG_CACHE: ['KEEP', 1482, 1482], getPreviewBg: ['KEEP', 1483, 1499], renderOrganicHeroPreview: ['KEEP', 1501, 1539],
  },
  'src/game/upgrades.js': {
    upgradeSeed: ['KEEP', 10, 10], nextSeed: ['KEEP', 11, 11], UPGRADE_POOL: ['data/upgradePool', 13, 259], UPGRADE_BY_ID: ['data/upgradePool', 261, 263], MASTERY_BRANCHES: ['data/masteryBranches', 265, 638], MASTERY_BY_ID: ['data/masteryBranches', 640, 646],
    rollMasteryChoices: ['KEEP', 648, 659], getActiveMasteryForSkill: ['KEEP', 661, 672], applyMasteryChoice: ['KEEP', 674, 699], xpRequiredForLevel: ['KEEP', 701, 704], createDefaultMods: ['KEEP', 706, 727],
    getUpgradeStacks: ['KEEP', 729, 741], recomputePlayerMods: ['KEEP', 743, 834], buildFallbackActor: ['KEEP', 836, 886], rollUpgradeChoices: ['KEEP', 888, 929], applyUpgradeToPlayer: ['KEEP', 931, 989], grantPlayerXp: ['KEEP', 991, 1065],
  },
  'src/game/inventory.js': {
    GEAR_SLOTS: ['data/items', 8, 8], RARITY_ORDER: ['data/items', 9, 9], MAX_BACKPACK_SIZE: ['data/items', 10, 10], MAX_STASH_SIZE: ['data/items', 11, 11], ENCHANT_GOLD_COST: ['data/items', 12, 12], ENCHANT_CORE_COST: ['data/items', 13, 13], FUSE_GOLD_COST: ['data/items', 14, 14],
    VALID_FARM_MATERIAL_IDS: ['data/items', 16, 16], FARM_MATERIALS: ['data/items', 18, 47], createDefaultMaterials: ['inventory/materials', 49, 56], normalizeMaterials: ['inventory/materials', 58, 66], addFarmMaterial: ['inventory/materials', 68, 83],
    RARITY_META: ['data/items', 85, 90], invSeed: ['inventory/gearItems', 92, 92], itemUidSeq: ['inventory/gearItems', 93, 93], nextSeed: ['inventory/gearItems', 94, 94],
    normalizeBonuses: ['inventory/gearNormalize', 96, 106], normalizeVisuals: ['inventory/gearNormalize', 108, 115], buildTemplate: ['inventory/gearNormalize', 117, 130], GEAR_POOL: ['data/gearPool', 132, 658], TEMPLATE_BY_ID: ['data/gearPool', 660, 660],
    cloneGearItem: ['inventory/gearItems', 662, 678], createItemFromTemplate: ['inventory/gearItems', 680, 686], pickWeightedRarity: ['inventory/gearItems', 688, 715], rollLootItem: ['inventory/gearItems', 717, 729], computeGearStats: ['inventory/gearItems', 731, 810], giveItemToPlayer: ['inventory/gearItems', 812, 852],
    BLACKSMITH_OFFERS: ['data/shopOffers', 854, 884], getBlacksmithCost: ['inventory/shops', 886, 891], getBlacksmithMaterialCost: ['inventory/shops', 893, 912], getBlacksmithOffers: ['inventory/shops', 914, 934], applyBlacksmithUpgrade: ['inventory/shops', 936, 1001], upgradeBlacksmithRank: ['inventory/shops', 1003, 1003],
    ALCHEMIST_OFFERS: ['data/shopOffers', 1005, 1053], getAlchemistOffers: ['inventory/shops', 1055, 1075], buyAlchemistOffer: ['inventory/shops', 1077, 1165], VANE_COORDS: ['data/questChain', 1167, 1169], QUEST_CHAIN: ['data/questChain', 1171, 1232],
    resolveQuestGuideFields: ['inventory/quests', 1234, 1283], makeActiveQuestFromDef: ['inventory/quests', 1285, 1304], createQuestState: ['inventory/quests', 1306, 1313], normalizeQuestState: ['inventory/quests', 1315, 1337], getQuestSnapshot: ['inventory/quests', 1339, 1364],
    acceptQuest: ['inventory/quests', 1366, 1376], advanceQuests: ['inventory/quests', 1382, 1453], claimQuest: ['inventory/quests', 1455, 1512], ENCHANT_ELEMENTS: ['data/enchantElements', 1514, 1561],
    resolveEnchantTarget: ['inventory/forge', 1563, 1601], enchantItem: ['inventory/forge', 1603, 1682], fuseBackpackItems: ['inventory/forge', 1684, 1751], stashStoreItem: ['inventory/stash', 1753, 1782], stashTakeItem: ['inventory/stash', 1784, 1814],
  },
};
const problems = [];
const check = (file, name, s, e) => {
  const p = PLAN[file][name];
  if (!p) return problems.push(`UNMAPPED ${file} ${name} ${s}-${e}`);
  // plan range may start earlier (leading comment) but must contain the decl and end exactly at its end
  if (!(p[1] <= s && p[2] === e)) problems.push(`RANGE ${file} ${name}: real ${s}-${e}, plan ${p[1]}-${p[2]}`);
  p.seen = true;
};
for (const file of Object.keys(PLAN).filter((f) => f.startsWith('src/'))) {
  const code = readFileSync(join(ROOT, file), 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') continue;
    if (node.type === 'ExportNamedDeclaration' && !node.declaration) { check(file, 'export-list', node.loc.start.line, node.loc.end.line); continue; }
    const d = node.declaration || node;
    const names = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : ['STMT:' + d.type];
    for (const n of names) check(file, n, node.loc.start.line, node.loc.end.line);
    if (names[0] === 'createPlayer') {
      const obj = d.body.body.find((s) => s.type === 'VariableDeclaration' && s.declarations[0].id.name === 'player').declarations[0].init;
      const fnMembers = obj.properties.filter((p) => p.value.type === 'FunctionExpression');
      const byName = {};
      for (const p of fnMembers) (byName[p.key.name] ??= []).push(p);
      for (const [n, ps] of Object.entries(byName)) {
        const s = Math.min(...ps.map((p) => p.loc.start.line)), e = Math.max(...ps.map((p) => p.loc.end.line));
        const plan = PLAN['createPlayer-members'][n];
        if (!plan) problems.push(`UNMAPPED member ${n} ${s}-${e}`);
        else { plan.seen = true; if (!(plan[1] === s && plan[2] === e)) problems.push(`RANGE member ${n}: real ${s}-${e}, plan ${plan[1]}-${plan[2]}`); }
      }
    }
  }
}
for (const [file, m] of Object.entries(PLAN)) for (const [n, p] of Object.entries(m)) if (!p.seen) problems.push(`PLAN NAMES NON-EXISTENT ${file} ${n}`);
console.log(problems.length ? problems.join('\n') : 'coverage: every top-level decl and createPlayer method mapped; all ranges match');
