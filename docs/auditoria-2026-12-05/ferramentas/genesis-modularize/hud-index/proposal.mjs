// Validate proposed module assignment for hud.js top-level decls: imports, cycles, sizes, dead code.
import { readFileSync } from 'node:fs';
const j = JSON.parse(readFileSync(new URL('./inventory.json', import.meta.url)));

const PLAN = {
  'hud/heroCatalog.js': ['DEFAULT_HEROES'],
  'hud/heroMeta.js': ['ORGANIC_MODEL_IDS', 'VALID_VISUAL_STYLES', 'DEFAULT_MODEL_META', 'DEFAULT_CLASS_MODEL_DESCRIPTIONS', 'normalizeVisualStyleId', 'SLOT_KEYS', 'normalizeStatsList', 'structuredCloneSafe', 'normalizeHeroMeta', 'normalizeHeroesCollection', 'buildFiveSlots', 'resolveModelListAndDescriptions'],
  'hud/portraits.js': ['HERO_PORTRAITS', 'NPC_PORTRAITS'],
  'hud/bindsConfig.js': ['DEFAULT_MOUSE_BINDS', 'MOUSE_BUTTON_ROWS', 'VALID_BIND_VALUES', 'FALLBACK_GAMEPAD_BINDS', 'FALLBACK_GAMEPAD_BUTTON_LABELS', 'XBOX_CHIP_LABELS', 'XBOX_ACTION_ROWS', 'XBOX_ACTION_KEY_SET', 'normalizeMouseBinds'],
  'hud/format.js': ['escapeHtml', 'clamp', 'formatHpInt', 'formatDuration', 'shortResourceTag', 'normalizeClearedCount', 'TORMENT_NAMES'],
  'hud/selectMarkup.js': ['renderHeroCardMarkup', 'renderModelCardsMarkup', 'drawOrganicPreviewOnCanvas'],
  'hud/hudMarkup.js': ['COMPASS_ARROWS', 'computeQuestCompassArrow', 'renderUpgradeCardsMarkup', 'renderStatusTagsHtml', 'parseInteractPrompt', 'renderMapRegionsHtml', 'renderFastTravelHtml', 'resolveDayPhaseFromSnapshot'],
  'hud/itemMarkup.js': ['FALLBACK_FARM_MATERIALS', 'resolveFarmMaterialsList', 'extractOfferMaterialCosts', 'checkOfferMaterialsAffordable', 'renderMaterialsPillsHtml', 'formatOfferMaterialCostHtml', 'EQUIP_SLOTS', 'SALVAGE_DEFAULTS', 'STAT_LABELS', 'PERCENT_STAT_KEYS', 'normalizeItemRarity', 'normalizeItemSlot', 'resolveAuraSlug', 'renderAuraBadgeHtml', 'extractItemStatsMap', 'formatStatValue', 'formatItemStatsHtml', 'resolveSalvageGold', 'renderInvStatsBarHtml', 'renderEquippedSlotsHtml', 'renderBackpackGridHtml', 'renderStashGridHtml'],
  'hud/npcMarkup.js': ['DEFAULT_BLACKSMITH_OFFERS', 'DEFAULT_ALCHEMIST_OFFERS', 'formatQuestReward', 'resolveNpcRole', 'ENCHANT_ELEMENTS', 'NEXT_FUSE_RARITY', 'collectEnchantCandidates', 'collectFuseBackpack', 'renderBlacksmithPanelHtml', 'renderNpcContentHtml'],
  'hud.js': ['createHUD'],
};
const owner = {};
for (const [f, names] of Object.entries(PLAN)) for (const n of names) { if (owner[n]) throw new Error('dup ' + n); owner[n] = f; }
const byName = {};
for (const t of j.top) for (const n of t.names) byName[n] = t;
const missing = Object.keys(byName).filter((n) => !owner[n]);
if (missing.length) console.log('UNASSIGNED:', missing.join(','));
const unknown = Object.keys(owner).filter((n) => !byName[n]);
if (unknown.length) console.log('UNKNOWN (renamed/removed?):', unknown.join(','));

// usage counts (dead code)
const used = {};
for (const t of j.top) for (const r of t.moduleRefs) used[r] = (used[r] || 0) + 1;
console.log('NOT REFERENCED by any other top-level decl:', Object.keys(byName).filter((n) => !used[n] && n !== 'createHUD').join(',') || '(none)');

const imports = {};
const lines = {};
for (const [f, names] of Object.entries(PLAN)) {
  imports[f] = {};
  lines[f] = 0;
  const seen = new Set();
  for (const n of names) {
    const t = byName[n]; if (!t) continue;
    if (!seen.has(t)) { lines[f] += t.n + 1; seen.add(t); }
    for (const r of t.moduleRefs) { const o = owner[r]; if (o && o !== f) (imports[f][o] ||= new Set()).add(r); }
  }
}
for (const [f, m] of Object.entries(imports)) {
  console.log(`\n${f}  (~${lines[f]} linhas)`);
  for (const [o, s] of Object.entries(m)) console.log(`   import { ${[...s].join(', ')} } from '${o}'`);
}
// cycle detection
const graph = Object.fromEntries(Object.entries(imports).map(([f, m]) => [f, Object.keys(m)]));
const state = {}; const cycles = [];
function dfs(f, path) { state[f] = 1; for (const g of graph[f] || []) { if (state[g] === 1) cycles.push([...path, f, g].join(' -> ')); else if (!state[g]) dfs(g, [...path, f]); } state[f] = 2; }
for (const f of Object.keys(graph)) if (!state[f]) dfs(f, []);
console.log('\nCYCLES:', cycles.length ? cycles : 'none');
