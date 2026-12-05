const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const R = '/Users/rheavictor/Code/apps/genesis-rpg/src/';
const { createPlayer } = await import(R + 'game/heroes.js');
const S = await import(R + 'game/storage.js');
const p = createPlayer('knight', { wx: 600, wz: 300 });
// simulate a future content patch adding a 4th forge offer / 5th material / 17th bag slot, before storage.js is updated
p.blacksmithRanks.vigor = 3; p.materials.void_dust = 9;
const snap = p.exportRunData();
console.log('exportRunData keeps new rank?', 'vigor' in snap.blacksmithRanks, '| keeps new material?', 'void_dust' in snap.materials);
const saved = S.saveCampaignRun({ ...snap, blacksmithRanks: { ...p.blacksmithRanks }, materials: { ...p.materials } });
console.log('after saveCampaignRun: rank kept?', 'vigor' in saved.blacksmithRanks, '| material kept?', 'void_dust' in saved.materials);
// what the stored JSON looks like
const raw = JSON.parse(mem.get('genesis_rpg_run_save_v1'));
console.log('stored version field:', raw.version, '| top-level keys:', Object.keys(raw).length, '| duplicated keys (zoneName/regionName, clearedDungeons x2, playerPos x2, torment x2):', ['zoneName','regionName','worldState'].every(k => k in raw));
