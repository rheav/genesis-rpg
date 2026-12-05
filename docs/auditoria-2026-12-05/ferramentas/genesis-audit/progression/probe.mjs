const base = process.argv[2];
const inv = await import(base + '/src/game/inventory.js');
const up = await import(base + '/src/game/upgrades.js');
console.log('GEAR_POOL', inv.GEAR_POOL.length, 'UPGRADES', up.UPGRADE_POOL.length);
