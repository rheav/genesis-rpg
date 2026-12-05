// Golden: createSceneManager (src/world/sceneManager.js) through a fixed script: events, campfires, every
// dungeon in and out, boss rush, fast travel, save/restore, then every interact kind, event timeout,
// forced event spots, campfire lookup, world-map data and forced torment. Prints JSON snapshots.
// usage: node scene.mjs [projectRoot]
import { rootArg, imp } from './lib.mjs';
const { createSceneManager } = await imp(rootArg(), 'src/world/sceneManager.js');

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

// --- interact on every kind, with and without the deferred request callbacks main.js passes
const brief = (r) => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v && typeof v === 'object' ? (v.id ?? '[obj]') : v]));
const cb = (name) => (...a) => log.push([name, ...a.map((x) => (x && typeof x === 'object' ? x.id ?? '[obj]' : x))]);
const ctxCb = { ...ctx, onTalkNpc: cb('talkNpc'), openStashModal: cb('openStash'), onEnterDungeon: cb('enteredDungeon'),
  onExitDungeon: cb('exitedDungeon'), onEnterBossRush: cb('enteredBossRush') };
const ctxReq = { ...ctxCb, requestEnterDungeon: cb('reqEnterDungeon'), requestExitDungeon: cb('reqExitDungeon'), requestEnterBossRush: cb('reqBossRush') };
Object.assign(player, { wx: 0, wz: 0, hp: 100, resource: 50 });
const sm3 = createSceneManager();
sm3.reset(ctx, player, { unlockedTorment: 1, tormentLevel: 0 });
const act = (label, at, c = ctxCb) => { player.wx = at.wx; player.wz = at.wz; const r = brief(sm3.interact(player, c)); out.push({ ...snap(label, sm3), res: r }); };
const ow3 = sm3.overworld;
for (const npc of ow3.npcs) act('npc:' + npc.id, npc);
act('stash', ow3.stashChest);
act('shrine:deferred', ow3.bossShrine, ctxReq);
act('shrine', ow3.bossShrine);
sm3.markDungeonCleared('boss_rush', ctx);
act('bossRushExit', sm3.activeScene.exitPortal);
const ent = ow3.dungeonEntrances[0];
act('entrance:deferred', ent, ctxReq);
act('entrance', ent);
act('dungeon:nothing', { wx: -9999, wz: -9999 });
out.push({ label: 'campfireInDungeon', cf: sm3.getActiveCampfireAt(ow3.campfires[0].wx, ow3.campfires[0].wz) });
sm3.markDungeonCleared(ent.dungeonId, ctx);
act('exit:deferred', sm3.activeScene.exitPortal, ctxReq);
act('exit', sm3.activeScene.exitPortal);
out.push({ label: 'campfireAt', cf: [...ow3.campfires, { wx: -5000, wz: -5000 }].map((c) => sm3.getActiveCampfireAt(c.wx + 30, c.wz - 20)?.id ?? null) });
const wm = sm3.getWorldMapData(player, [{ wx: 10, wz: 20, hp: 5, kind: 'skull' }, { wx: 30, wz: 40, hp: 0, kind: 'slime' }, { wx: 50, wz: 60, hp: 9, kind: 'lich', isBoss: true }]);
delete wm.regions; delete wm.colors; delete wm.minimapColors;
out.push({ label: 'worldMap', wm: strip(wm) });
// --- forced torment and forced event spots, then an event that times out with the player far away
const sm4 = createSceneManager();
sm4.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
sm4.setTormentLevel(3, ctx); const unforced = sm4.tormentLevel;
sm4.setTormentLevel(3, ctx, true);
out.push({ label: 'tormentForce', unforced, forced: [sm4.tormentLevel, sm4.unlockedTorment], log: log.splice(0) });
const evAt = brief(sm4.spawnDynamicEvent(ctx, { wx: 1500, wz: 1200 }));
const evKeep = brief(sm4.spawnDynamicEvent(ctx, { wx: 900, wz: 900 })); // active event kept (no force)
const evSpot = brief(sm4.spawnDynamicEvent(ctx, { spot: { id: 'evt_test', kind: 'caravan_ambush', title: 'Test Ambush', wx: 2000, wz: 1000, duration: 2 }, force: true }));
out.push({ ...snap('forcedEvents', sm4), evAt, evKeep, evSpot });
Object.assign(player, { wx: 200, wz: 200, hp: 100 });
for (let i = 0; i < 60 * 3; i++) sm4.update(1 / 60, player, ctx);
out.push({ ...snap('eventTimedOut', sm4), active: brief(sm4.activeEvent) });
console.log(JSON.stringify(out, null, 1));
