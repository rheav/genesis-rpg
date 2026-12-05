const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const R = '/Users/rheavictor/Code/apps/genesis-rpg/src/';
const { createPlayer } = await import(R + 'game/heroes.js');
const S = await import(R + 'game/storage.js');
const I = await import(R + 'game/inventory.js');
const U = await import(R + 'game/upgrades.js');
let diffs = 0;
for (const hero of ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric']) {
  const p = createPlayer(hero, { wx: 600, wz: 300 });
  p.gold = 777; p.crystalCores = 3; p.level = 7; p.xp = 12; p.xpToNext = U.xpRequiredForLevel(7);
  for (let i = 0; i < 20; i++) I.giveItemToPlayer(p, I.rollLootItem(null, hero, 2), {});
  const pool = p.rollUpgrades(3); if (pool[0]) p.applyUpgrade(pool[0], {});
  const m5 = p.rollMasteries(5); if (m5[0]) p.applyMastery(m5[0], {});
  p.blacksmithRanks.temper = 4; p.materials.bone_shard = 5;
  if (hero === 'paladin') p.toggleWeaponStance({});
  p.recomputeStats();
  const before = p.exportRunData();
  const t0 = performance.now();
  S.saveCampaignRun({ ...before, worldState: { activeId: 'overworld', playerPos: { wx: before.wx, wz: before.wz } } });
  const t1 = performance.now();
  const loaded = S.loadCampaignRun();
  const q = createPlayer(hero, { wx: 0, wz: 0 });
  q.restoreRunData(loaded);
  const after = q.exportRunData();
  const a = JSON.stringify({ ...before, wx: 0, wz: 0 }), b = JSON.stringify({ ...after, wx: 0, wz: 0 });
  const bytes = mem.get('genesis_rpg_run_save_v1').length;
  if (a !== b) {
    diffs++;
    for (const k of Object.keys(before)) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) console.log(hero, 'DIFF', k, JSON.stringify(before[k]).slice(0, 160), '=>', JSON.stringify(after[k]).slice(0, 160));
  }
  console.log(hero.padEnd(12), 'save bytes', bytes, 'saveCampaignRun ms', (t1 - t0).toFixed(2), 'backpack', before.backpack.length, 'roundtrip', a === b ? 'OK' : 'MISMATCH');
}
// save version handling
mem.set('genesis_rpg_run_save_v1', JSON.stringify({ version: 99, heroId: 'knight', level: 50, someFutureField: 1 }));
console.log('future version save accepted as:', S.loadCampaignRun()?.version, 'level', S.loadCampaignRun()?.level);
mem.set('genesis_rpg_run_save_v1', '{"heroId":"knight",'); console.log('truncated JSON ->', S.loadCampaignRun(), '| raw still in storage:', mem.has('genesis_rpg_run_save_v1'));
mem.set('genesis_rpg_run_save_v1', JSON.stringify({ heroId: 'druid', level: 30 })); console.log('unknown hero ->', S.loadCampaignRun());
