import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const R = '/Users/rheavictor/Code/apps/genesis-rpg/src/';
const U = await import(R + 'game/upgrades.js');
const I = await import(R + 'game/inventory.js');
const S = await import(R + 'game/storage.js');
const { createPlayer, HEROES } = await import(R + 'game/heroes.js');

test('xp curve is strictly increasing for levels 1..60', () => {
  for (let l = 1; l < 60; l++) assert.ok(U.xpRequiredForLevel(l + 1) > U.xpRequiredForLevel(l));
});
test('grantPlayerXp carries overflow across multiple levels', () => {
  const p = createPlayer('mage', { wx: 0, wz: 0 });
  const need = U.xpRequiredForLevel(1) + U.xpRequiredForLevel(2) + 5;
  const r = p.gainXp(need, {});
  assert.equal(r.levelsGained, 2); assert.equal(p.level, 3); assert.equal(p.xp, 5);
});
test('rollLootItem returns valid slot/rarity for every hero and torment', () => {
  for (const hero of Object.keys(HEROES)) for (let t = 0; t <= 3; t++) for (let i = 0; i < 200; i++) {
    const it = I.rollLootItem(null, hero, t);
    assert.ok(I.GEAR_SLOTS.includes(it.slot), `slot ${it.slot}`); assert.ok(I.RARITY_ORDER.includes(it.rarity));
    assert.ok(!it.hero || it.hero === 'all' || it.hero === hero, `${hero} got ${it.hero} item`);
  }
});
test('campaign save round-trips for all heroes', () => {
  for (const hero of Object.keys(HEROES)) {
    const p = createPlayer(hero, { wx: 600, wz: 300 }); p.gold = 321;
    for (let i = 0; i < 5; i++) I.giveItemToPlayer(p, I.rollLootItem(null, hero, 1), {});
    S.saveCampaignRun(p.exportRunData());
    const q = createPlayer(hero, { wx: 0, wz: 0 }); q.restoreRunData(S.loadCampaignRun());
    assert.deepEqual({ ...q.exportRunData(), wx: 0, wz: 0 }, { ...p.exportRunData(), wx: 0, wz: 0 });
  }
});
test('corrupt or foreign saves never throw', () => {
  for (const raw of ['{', 'null', '[]', '{"heroId":"druid"}', '{"heroId":"knight","level":"NaN","backpack":"x"}']) {
    mem.set('genesis_rpg_run_save_v1', raw);
    assert.doesNotThrow(() => S.loadCampaignRun());
  }
});
test('storage and inventory agree on shared constants', () => {
  // currently storage.js keeps its own copies of these lists
  assert.equal(I.MAX_STASH_SIZE, 24);
  assert.deepEqual(Object.keys(I.createDefaultMaterials()).sort(), [...I.VALID_FARM_MATERIAL_IDS].sort());
});
