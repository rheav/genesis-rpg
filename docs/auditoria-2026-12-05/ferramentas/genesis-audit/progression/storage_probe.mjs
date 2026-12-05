const base = process.argv[2];
const mem = new Map(); let quota = false;
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { if (quota) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, String(v)); },
  removeItem: (k) => mem.delete(k),
};
const st = await import(base + '/src/game/storage.js');
const inv = await import(base + '/src/game/inventory.js');
// 1) realistic save size
const items = Array.from({ length: 16 }, (_, i) => inv.rollLootItem(null, 'knight', 0));
const eq = { weapon: inv.createItemFromTemplate('sunfire_claymore'), helm: inv.createItemFromTemplate('seraph_diadem'), ring: inv.createItemFromTemplate('sovereign_halo'), rune: inv.createItemFromTemplate('astral_heartstone') };
const up = await import(base + '/src/game/upgrades.js');
const upgrades = up.UPGRADE_POOL.filter(u => u.hero === 'all' || u.hero === 'knight').map(u => ({ id: u.id, name: u.name, category: u.category, rarity: u.rarity, badge: u.badge, desc: u.desc, stacks: u.maxStacks }));
const saved = st.saveCampaignRun({ heroId: 'knight', level: 22, xp: 10, xpToNext: 3229, hp: 500, maxHp: 600, resource: 100, maxResource: 100, gold: 5000, equipment: eq, backpack: items, upgrades, masteries: { 5: 'holy-smite', 10: 'storm-dash' }, quests: { index: 4, completedIds: ['a','b','c','d'], allCompleted: true, active: null }, clearedDungeons: ['crypt_courtyard','frozen_catacombs','storm_sanctum'], openedChests: Array.from({length: 30}, (_, i) => 'chest_' + i), unlockedCampfires: ['cf_bastion','cf_2','cf_3'] });
const raw = mem.get('genesis_rpg_run_save_v1');
console.log('campaign save bytes', raw.length, '| upgrades portion bytes', JSON.stringify(saved.upgrades).length, '| equipment+backpack bytes', JSON.stringify([saved.equipment, saved.backpack]).length, '| worldState duplicates clearedDungeons/openedChests:', JSON.stringify(saved.worldState).length);
// 2) corrupt JSON
mem.set('genesis_rpg_run_save_v1', raw.slice(0, raw.length - 7));
console.log('corrupt save -> loadCampaignRun() =', st.loadCampaignRun());
// 3) quota exceeded
mem.set('genesis_rpg_run_save_v1', raw); quota = true;
const r = st.saveCampaignRun({ heroId: 'knight', level: 23, gold: 9999 });
quota = false;
console.log('quota throw -> saveCampaignRun returned', r ? 'a snapshot (looks successful), level ' + r.level : r, '| stored level still', JSON.parse(mem.get('genesis_rpg_run_save_v1')).level);
// 4) xpToNext fallback for a save missing the field
mem.set('genesis_rpg_run_save_v1', JSON.stringify({ heroId: 'mage', level: 15, xp: 0 }));
console.log('save without xpToNext at level 15 -> xpToNext', st.loadCampaignRun().xpToNext, 'vs curve', up.xpRequiredForLevel(15));
// 5) version field never checked
mem.set('genesis_rpg_run_save_v1', JSON.stringify({ version: 99, heroId: 'mage', level: 3 }));
console.log('version 99 save loads as version', st.loadCampaignRun().version);
// 6) stale item stats survive template change
const it = inv.cloneGearItem({ ...inv.createItemFromTemplate('astral_heartstone'), bonuses: { dmgMult: 3.0, cooldownMult: 0.5 } });
console.log('saved item with edited bonuses keeps dmgMult', it.bonuses.dmgMult, '(template', inv.GEAR_POOL.find(g => g.templateId === 'astral_heartstone').bonuses.dmgMult + ')');
