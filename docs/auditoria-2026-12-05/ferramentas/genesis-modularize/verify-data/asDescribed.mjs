// Build the intermediate states the PLAN describes for step 1 and step 4 (the prototype skipped the facade edits there).
// usage: node asDescribed.mjs <origRoot> <treeAfterProtoStep> <1|4>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [ORIG, T, STEP] = process.argv.slice(2);
const lines = (f) => readFileSync(join(ORIG, f), 'utf8').split('\n');
const drop = (arr, ranges) => arr.filter((_, i) => !ranges.some(([a, b]) => i + 1 >= a && i + 1 <= b));

if (STEP === '1') {
  // heroes.js: drop 61-67, import from data, re-export HERO_VISUAL_MODELS
  const h = drop(lines('src/game/heroes.js'), [[61, 67]]);
  h.splice(60, 0, "import { HERO_VISUAL_MODELS, VALID_VISUAL_MODEL_IDS } from '../data/visualModels.js';", 'export { HERO_VISUAL_MODELS };');
  writeFileSync(join(T, 'src/game/heroes.js'), h.join('\n'));
  // organicSprites.js: drop 29-109 and 111-392; plan text only says "importa e faz export {...} from"
  const o = drop(lines('src/engine/organicSprites.js'), [[29, 109], [111, 392]]);
  o.splice(13, 0,
    "import { ORGANIC_MODEL_META, ORGANIC_HERO_IDS } from '../data/visualModels.js';",
    process.env.NO_PRESETS ? '' : "import { CLASS_PRESETS } from '../data/organicClassPresets.js';",
    "export { ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, ORGANIC_HERO_IDS } from '../data/visualModels.js';");
  writeFileSync(join(T, 'src/engine/organicSprites.js'), o.join('\n'));
}
if (STEP === '4') {
  const i = drop(lines('src/game/inventory.js'), [[8, 47], [85, 90], [96, 130], [132, 660], [854, 884], [1005, 1053], [1167, 1232], [1514, 1561]]);
  i.splice(6, 0,
    "import { GEAR_SLOTS, RARITY_ORDER, MAX_BACKPACK_SIZE, MAX_STASH_SIZE, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST, VALID_FARM_MATERIAL_IDS, FARM_MATERIALS, RARITY_META } from '../data/items.js';",
    "import { GEAR_POOL, TEMPLATE_BY_ID } from '../data/gearPool.js';",
    "import { BLACKSMITH_OFFERS, ALCHEMIST_OFFERS } from '../data/shopOffers.js';",
    "import { VANE_COORDS, QUEST_CHAIN } from '../data/questChain.js';",
    "import { ENCHANT_ELEMENTS } from '../data/enchantElements.js';",
    "import { normalizeBonuses, normalizeVisuals } from './inventory/gearNormalize.js';",
    'export { GEAR_SLOTS, RARITY_ORDER, MAX_BACKPACK_SIZE, MAX_STASH_SIZE, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST, VALID_FARM_MATERIAL_IDS, FARM_MATERIALS, RARITY_META, GEAR_POOL, BLACKSMITH_OFFERS, ALCHEMIST_OFFERS, QUEST_CHAIN, ENCHANT_ELEMENTS };');
  writeFileSync(join(T, 'src/game/inventory.js'), i.join('\n'));
}
console.log('as-described step', STEP, 'applied to', T);
