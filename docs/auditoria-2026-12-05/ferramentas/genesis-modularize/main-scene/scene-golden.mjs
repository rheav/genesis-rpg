// Golden-master probe for createSceneManager: runs a fixed script and prints JSON snapshots.
// usage: node scene-golden.mjs <path-to-src/world/sceneManager.js>  > out.json ; diff before/after
const smPath = process.argv[2];
const { createSceneManager } = await import(smPath);

let rnd = 12345; // deterministic Math.random for anything random inside scenes
Math.random = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648);

const log = [];
const ctx = {
  monsterManager: {
    monsters: [], worldFx: [],
    syncWithScene: (scene) => log.push(['sync', scene.id]),
    spawnPickup: (k, x, z, v) => log.push(['pickup', k, Math.round(x), Math.round(z), v]),
    spawnGearDrop: (x, z, r) => log.push(['gear', Math.round(x), Math.round(z), r]),
    spawnMimicAmbush: (c) => log.push(['mimic', c.id]),
    spawnDynamicEventEncounters: (e) => log.push(['evtSpawn', e.id]),
  },
  camera: { setWorldSize: (...a) => log.push(['ws', ...a]), follow: () => {}, snap: (x, z) => log.push(['snap', Math.round(x), Math.round(z)]) },
  playSfx: (n) => log.push(['sfx', n]),
  showBanner: (t) => log.push(['banner', t]),
  addShake: () => {},
  onTormentUnlocked: (l) => log.push(['tormentUnlocked', l]),
  onChestOpened: (c) => log.push(['chestOpened', c.id]),
};
ctx.worldFx = ctx.monsterManager.worldFx;
const player = { wx: 0, wz: 0, radius: 10, hp: 100, maxHp: 100, resource: 50, maxResource: 50 };
const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'function' ? undefined : v instanceof Set ? [...v] : v)));
const snap = (label, sm) => {
  const mm = sm.getMinimapData(player, []);
  delete mm.regions; delete mm.colors; delete mm.minimapColors;
  return { label, activeId: sm.activeId, torment: [sm.tormentLevel, sm.unlockedTorment], world: strip(sm.exportWorldState(player)), mm: strip(mm), near: strip(sm.getNearbyInteractable(player.wx, player.wz) && { ...sm.getNearbyInteractable(player.wx, player.wz), ref: undefined }), zone: sm.getZoneName(player.wx, player.wz), fx: ctx.worldFx.map((f) => [f.fx?.options?.seed, Math.round(f.wx), Math.round(f.wz)]), log: log.splice(0) };
};

const out = [];
const sm = createSceneManager();
out.push(snap('init', sm));
sm.reset(ctx, player, { unlockedTorment: 1, tormentLevel: 1 });
out.push(snap('reset', sm));
for (let i = 0; i < 60 * 40; i++) sm.update(1 / 60, player, ctx); // 40 s -> dynamic event spawns (interval 36)
out.push(snap('after40s', sm));
const ev = sm.activeEvent;
if (ev) { player.wx = ev.wx; player.wz = ev.wz; for (let i = 0; i < 10; i++) sm.update(1 / 60, player, ctx); out.push(snap('atEvent', sm)); sm.completeDynamicEvent(ctx, player); out.push(snap('eventDone', sm)); }
for (const cf of sm.overworld.campfires) { player.wx = cf.wx; player.wz = cf.wz; sm.update(1 / 60, player, ctx); sm.interact(player, ctx); }
out.push(snap('campfires', sm));
for (const ent of sm.overworld.dungeonEntrances) {
  sm.enterDungeon(ent.dungeonId, player, ctx);
  out.push(snap('in:' + ent.dungeonId, sm));
  const sc = sm.activeScene;
  for (const ch of sc.chests || []) { player.wx = ch.wx; player.wz = ch.wz; sm.interact(player, ctx); }
  for (const lv of sc.levers || []) { player.wx = lv.wx; player.wz = lv.wz; sm.interact(player, ctx); }
  for (let i = 0; i < 30; i++) sm.update(1 / 60, player, ctx);
  sm.markDungeonCleared(ent.dungeonId, ctx);
  out.push(snap('cleared:' + ent.dungeonId, sm));
  sm.exitDungeon(player, ctx);
  out.push(snap('out:' + ent.dungeonId, sm));
}
sm.setTormentLevel(3, ctx); sm.tormentLevel = 2;
const saved = sm.exportWorldState(player);
sm.enterBossRush(player, ctx); out.push(snap('bossRush', sm));
sm.fastTravel('cf_bastion', player, ctx); out.push(snap('fastTravel', sm));
const sm2 = createSceneManager();
sm2.restoreWorldState(saved, ctx, player); out.push(snap('restored', sm2));
sm2.restoreWorldState({ ...saved, activeId: Object.keys(saved.dungeonStates)[0] || 'overworld' }, ctx, player); out.push(snap('restoredInDungeon', sm2));
console.log(JSON.stringify(out, null, 1));
