const d = await import('./snap/src/world/dungeons.js');
const sc = d.createDungeonScene('crypt_courtyard');
console.log(Object.keys(sc).join(' '));
console.log('size', sc.worldWidth, sc.worldHeight, 'zScale', sc.zScale, 'pillars', (sc.pillarColliders||[]).length);
console.log('vg', sc.vanguardSpawns.map(s=>`${s.kind}@${s.wx},${s.wz} d=${s.spawnDelaySec}`).join(' | '));
console.log('boss', JSON.stringify(sc.bossSpawn));
console.log('spawn', JSON.stringify(sc.spawnPoint||sc.entryPoint));
