// Headless fuzz smoke: run real game logic (no renderer/DOM) per hero x scene, catch exceptions, track array growth.
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const R = '/Users/rheavictor/Code/apps/genesis-rpg/src/';
const { createPlayer } = await import(R + 'game/heroes.js');
const { createMonsterManager } = await import(R + 'game/monsters.js');
const { createSceneManager } = await import(R + 'world/sceneManager.js');
const { createCamera } = await import(R + 'engine/camera.js');
let seed = Number(process.argv[2] || 1);
Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const errors = new Map();
const scenes = ['overworld', 'crypt_courtyard', 'frozen_catacombs', 'storm_sanctum', 'boss_rush'];
const SECS = Number(process.argv[3] || 45);
const results = [];
for (const hero of ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric']) for (const sc of scenes) {
  const sm = createSceneManager();
  const ow = sm.overworld;
  const camera = createCamera(ow.worldWidth, 800, ow.worldHeight, 450);
  const mm = createMonsterManager();
  let player = createPlayer(hero, { wx: ow.spawnPoint.wx, wz: ow.spawnPoint.wz });
  const ctx = {
    sceneManager: sm, get scene() { return sm.activeScene; }, get arena() { return sm.activeScene; }, camera, monsterManager: mm, mgr: mm, player,
    monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups, worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
    addHitstop() {}, addShake(a, d) { camera.addShake(a, d); }, rumble() {}, playSfx() {}, showBanner() {},
    requestEnterDungeon() {}, requestEnterBossRush() {}, requestExitDungeon() {},
    onMasteryDraft(l, choices) { if (choices?.[0]) player.applyMastery(choices[0], ctx); },
    onLevelUpDraft() { const c = player.rollUpgrades(3); if (c[0]) player.applyUpgrade(c[0], ctx); },
    onDungeonCleared() {}, onBossRushCleared() {}, onWaveCleared() {}, onChestOpened() {}, onDynamicEventCompleted() {}, onTormentUnlocked() {},
    onTalkNpc() {}, openNpcModal() {}, openStashModal() {}, onOpenStash() {},
  };
  let maxArr = { worldFx: 0, floatingTexts: 0, projectiles: 0, playerFx: 0, monsters: 0 };
  let phase = 'reset', frames = 0, tLogic = 0, worst = 0;
  try {
    sm.reset(ctx, player, { unlockedTorment: 3, tormentLevel: 2 });
    phase = 'enter';
    if (sc === 'boss_rush') sm.enterBossRush(player, ctx); else if (sc !== 'overworld') sm.enterDungeon(sc, player, ctx);
    player.level = 9; player.gainXp(5000, ctx);
    const dt = 1 / 60; let aim = { wx: player.wx + 50, wz: player.wz };
    const input = { getMoveVector: () => mv, consumeActions: () => [], isDefendHeld: () => false, isAimActive: () => true, getAimWorld: () => aim };
    let mv = { moveX: 0, moveZ: 0 };
    phase = 'loop';
    for (frames = 0; frames < SECS * 60; frames++) {
      const tgt = mm.getTargetEnemy(player) || mm.monsters.find((m) => m.hp > 0 && m.kind !== 'dummy');
      if (tgt) { const dx = tgt.wx - player.wx, dz = tgt.wz - player.wz, d = Math.hypot(dx, dz) || 1; mv = { moveX: d > 40 ? dx / d : 0, moveZ: d > 40 ? dz / d : 0 }; aim = { wx: tgt.wx, wz: tgt.wz }; }
      else mv = { moveX: Math.random() * 2 - 1, moveZ: Math.random() * 2 - 1 };
      if (frames % 7 === 0) player.triggerAction(String(1 + Math.floor(Math.random() * 5)), ctx, input);
      if (player.hp <= 0) { player.revive(); }
      const t0 = performance.now();
      sm.update(dt, player, ctx); player.update(dt, input, ctx); mm.update(dt, player, ctx); camera.follow(player.wx, player.wz, dt); camera.update(dt);
      const el = performance.now() - t0; tLogic += el; if (frames > 60) worst = Math.max(worst, el);
      maxArr.worldFx = Math.max(maxArr.worldFx, mm.worldFx.length); maxArr.floatingTexts = Math.max(maxArr.floatingTexts, mm.floatingTexts.length);
      maxArr.projectiles = Math.max(maxArr.projectiles, mm.projectiles.length); maxArr.playerFx = Math.max(maxArr.playerFx, player.fxList.length); maxArr.monsters = Math.max(maxArr.monsters, mm.monsters.length);
    }
    results.push(`${hero.padEnd(11)} ${sc.padEnd(17)} OK  avg ${(tLogic / frames).toFixed(3)}ms worst ${worst.toFixed(2)}ms kills ${mm.kills} lvl ${player.level} max ${JSON.stringify(maxArr)}`);
  } catch (e) {
    const key = (e.stack || String(e)).split('\n').slice(0, 3).join(' | ').replace(/\/Users\/rheavictor\/Code\/apps\/genesis-rpg\//g, '');
    errors.set(key, (errors.get(key) || []).concat(`${hero}/${sc}@${phase}#${frames}`));
    results.push(`${hero.padEnd(11)} ${sc.padEnd(17)} THROW at ${phase} frame ${frames}`);
  }
}
console.log(results.join('\n'));
console.log('\nDISTINCT EXCEPTIONS:', errors.size);
for (const [k, v] of errors) console.log('-', k, '\n   in:', v.join(', '));
