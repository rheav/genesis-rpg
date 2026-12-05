const { createSceneManager } = await import('/Users/rheavictor/Code/apps/genesis-rpg/src/world/sceneManager.js');
const { createMonsterManager } = await import('/Users/rheavictor/Code/apps/genesis-rpg/src/game/monsters.js');
const sm = createSceneManager();
const mm = createMonsterManager();
const banners = [];
let completed = null;
const ctx = { sceneManager: sm, monsterManager: mm, worldFx: mm.worldFx, showBanner: (t)=>banners.push(t), playSfx(){}, onDynamicEventCompleted: (ev)=>{ completed = ev; } };
const player = { wx: 560, wz: 1560, hp: 100, maxHp: 100, radius: 10, takeDamage(){return false;} };
ctx.player = player;
mm.syncWithScene(sm.overworld, ctx, player);
const campMobs = mm.monsters.filter(m=>m.kind!=='dummy').length;
// 1) R-key exploit: kill elite, check cooldown, then R clears cooldowns
const elite = mm.monsters.find(m=>m.spawnId==='ao_2a');
sm.overworld._campCooldowns.set('ao_2a', 42); mm.monsters.splice(mm.monsters.indexOf(elite),1);
const beforeR = mm.monsters.some(m=>m.spawnId==='ao_2a');
sm.overworld._campCooldowns.clear(); mm.syncWithScene(sm.overworld, ctx, player); // == respawnCurrentZone()
const afterR = mm.monsters.some(m=>m.spawnId==='ao_2a');
console.log('camp mobs', campMobs, '| elite ao_2a alive after kill:', beforeR, '| after R:', afterR);
// pickups wiped by R
mm.spawnPickup('gear', 600, 1560, {id:'x'}, ctx); const pk=mm.pickups.length; mm.syncWithScene(sm.overworld, ctx, player);
console.log('pickups before R', pk, 'after R', mm.pickups.length);
// 2) dynamic event auto-complete after sync
const ev = sm.spawnDynamicEvent(ctx);
player.wx = ev.wx; player.wz = ev.wz + 60;
sm.update(1/60, player, ctx); sm.update(1/60, player, ctx);
const evMobs = mm.monsters.filter(m=>m.eventId===ev.id).length;
mm.syncWithScene(sm.overworld, ctx, player); // R or dungeon round-trip
sm.update(1/60, player, ctx);
console.log('event', ev.title, '| event mobs spawned', evMobs, '| completed after sync without kills:', !!completed, '| banners:', banners.filter(b=>/CLEARED|ENGAGED/.test(b)).join(' / '));
// control: call spawnDynamicEventEncounters with spawned=false directly
const ev2 = sm.spawnDynamicEvent(ctx, { force: true });
const spawnedDirect = mm.spawnDynamicEventEncounters({ ...ev2, spawned: false }, ctx, player).length;
console.log('control: direct call with spawned=false spawns', spawnedDirect, 'mobs; event timeLeft', ev2.timeLeft);
// timeout: advance 76s near event without mobs
player.wx = ev2.wx; player.wz = ev2.wz + 60; let t=0; let expired=false;
while (t < 80) { sm.update(0.5, player, ctx); t += 0.5; if (!sm.activeEvent || sm.activeEvent.id !== ev2.id) { expired = true; break; } }
console.log('event expired silently after', t, 's; completed callback fired:', !!completed);
