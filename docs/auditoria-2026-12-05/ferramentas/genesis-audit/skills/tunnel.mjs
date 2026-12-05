import { he, up, setRandom, makeWorld, stepWorld, makeInput } from './harness.mjs';
const dg = await import(new URL('./snap/src/world/dungeons.js', import.meta.url).href);
const DT = 1 / 60;
for (const id of Object.keys(dg.DUNGEON_DEFS)) {
  let scene; try { scene = dg.createDungeonScene(id); } catch (e) { console.log(id, 'erro', e.message); continue; }
  const door = scene.doors?.find((d) => d.id === 'boss_door'); if (!door) { console.log(id, 'sem boss_door'); continue; }
  const c = door.colliderRect;
  const midX = (c.x0 + c.x1) / 2;
  for (const [h, key, mast, fps] of [['knight', '4', null, 60], ['knight', '4', null, 20], ['knight', '4', 'storm-dash', 20], ['paladin', '5', 'archangel-descent', 60], ['paladin', '5', 'archangel-descent', 20]]) {
    setRandom('nocrit');
    const startZ = c.z1 + 14; // just below (south of) the door
    const player = he.createPlayer(h, midX, startZ);
    if (mast) { player.masteries = { [up.MASTERY_BY_ID[mast].tier]: mast }; player.syncSkillStats(); }
    const world = makeWorld(player, []);
    world.ctx.scene = scene; world.ctx.sceneManager = { clampPos: scene.clampPos, isWallBlocked: scene.isWallBlocked, activeScene: scene };
    const s0 = scene.clampPos(midX, startZ, 10); player.wx = s0.wx; player.wz = s0.wz;
    const aimZ = c.z0 - 90;
    const input = makeInput(midX, aimZ);
    player.resource = 999;
    const z0 = player.wz;
    player.triggerAction(key, world.ctx, input);
    const dt = 1 / fps;
    for (let t = 0; t < 1.2; t += dt) stepWorld(world, player, input, Math.min(0.05, dt), { dot: 0 });
    const crossed = player.wz < c.z0;
    console.log(`${id.padEnd(20)} porta z=[${c.z0},${c.z1}] ${h}/${mast || key} @${fps}fps: z ${z0.toFixed(0)} -> ${player.wz.toFixed(0)} ${crossed ? 'ATRAVESSOU A PORTA FECHADA' : 'bloqueado'}`);
  }
}
