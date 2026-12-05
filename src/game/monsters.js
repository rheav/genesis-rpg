import { getZScale } from './skills.js';
import { sceneSpawnMethods, updateWorldHazards } from './monsters/manager/sceneSpawns.js';
import { pickupMethods, updatePickups } from './monsters/pickups.js';
import { destructibleMethods, updateDestructibles } from './monsters/manager/destructibles.js';
import { updateWaveDirector, waveMethods } from './monsters/manager/waveDirector.js';
import { updateProjectiles } from './monsters/manager/projectiles.js';
import { separateMonsters, updateMonsters } from './monsters/manager/monsterTick.js';

export function createMonsterManager() {
  const manager = {
    monsters: [],
    projectiles: [],
    destructibles: [],
    pickups: [],
    worldFx: [],
    floatingTexts: [],
    timedEvents: [],
    portal: null,
    activeScene: null,
    mode: 'arena',
    biome: 'courtyard',
    wave: 1,
    kills: 0,
    lastTargetId: null,
    lastTargetTimer: 0,
    waveClearTimer: 0,
    waveClearedNotified: false,
    poisonPoolTimer: 0.3,
    bossRushWave: 0,
    bossRushElapsed: 0,
    bossRushDone: false,

    getTorment(ctx = null) {
      return Math.max(
        0,
        Math.min(3, Math.floor(ctx?.sceneManager?.tormentLevel ?? ctx?.tormentLevel ?? 0))
      );
    },

    markTarget(m) {
      if (!m) return;
      manager.lastTargetId = m.id;
      manager.lastTargetTimer = 5.0;
    },

    getBossEnemy() {
      const boss = manager.monsters.find((m) => m.isBoss && m.hp > 0) || null;
      if (!boss) return null;
      if (manager.mode === 'dungeon' && manager.activeScene && !manager.activeScene.gateUnlocked) {
        if (!boss.aggroed && boss.lastHitAge > 10) return null;
      }
      return boss;
    },

    getBossSnapshot() {
      const b = manager.getBossEnemy();
      if (!b) return null;
      return {
        id: b.id,
        name: b.name,
        title: b.title,
        hp: Math.max(0, Math.round(b.hp)),
        maxHp: b.maxHp,
        posture: Math.round(b.posture || 0),
        maxPosture: b.maxPosture || 0,
        enraged: Boolean(b.enraged),
        staggered: (b.staggeredTimer || 0) > 0,
        statuses: b.statuses,
      };
    },

    getTargetEnemy(player = null) {
      if (manager.lastTargetId && manager.lastTargetTimer > 0) {
        const t = manager.monsters.find((m) => m.id === manager.lastTargetId && m.hp > 0);
        if (t) return t;
      }
      const boss = manager.getBossEnemy();
      if (boss) return boss;
      // overworld: idle full-HP monsters are scenery, not targets (keeps the target frame off while exploring)
      const engaged = (m) => manager.mode !== 'overworld' || m.aggroed || m.hp < m.maxHp;
      if (player) {
        let nearest = null;
        let bestD = 360;
        for (const m of manager.monsters) {
          if (!m || m.hp <= 0 || m.kind === 'dummy' || !engaged(m)) continue;
          const d = Math.hypot(m.wx - player.wx, m.wz - player.wz);
          if (d < bestD) {
            bestD = d;
            nearest = m;
          }
        }
        if (nearest) return nearest;
      }
      const hostile = manager.monsters.find((m) => m.kind !== 'dummy' && m.hp > 0 && engaged(m));
      if (manager.mode === 'overworld') {
        const dummy = manager.monsters.find((m) => m.kind === 'dummy');
        if (dummy && player && Math.hypot(dummy.wx - player.wx, dummy.wz - player.wz) <= 240) {
          return dummy;
        }
        return hostile && Math.hypot(hostile.wx - (player?.wx ?? hostile.wx), hostile.wz - (player?.wz ?? hostile.wz)) <= 420
          ? hostile
          : null;
      }
      return hostile || manager.monsters[0] || null;
    },

    update(dt, player, ctx) {
      if (!dt || dt <= 0) return;

      const zScale = getZScale(ctx);
      const scene = ctx?.sceneManager?.activeScene || manager.activeScene;
      if (scene && manager.mode !== 'arena') {
        manager.activeScene = scene;
      }

      if (manager.lastTargetTimer > 0) {
        manager.lastTargetTimer = Math.max(0, manager.lastTargetTimer - dt);
      }

      updateWorldHazards(manager, dt, player, ctx, scene, zScale);

      // Advance timed world events
      for (let i = manager.timedEvents.length - 1; i >= 0; i--) {
        const ev = manager.timedEvents[i];
        ev.timer -= dt;
        if (ev.timer <= 0) {
          manager.timedEvents.splice(i, 1);
          ev.fn(ctx);
        }
      }

      updateDestructibles(manager, dt);
      updatePickups(manager, dt, player, ctx, zScale);

      // Advance worldFx & floatingTexts
      for (let i = manager.worldFx.length - 1; i >= 0; i--) {
        const item = manager.worldFx[i];
        item.fx.update(dt);
        if (item.fx.done?.()) manager.worldFx.splice(i, 1);
      }
      for (let i = manager.floatingTexts.length - 1; i >= 0; i--) {
        const item = manager.floatingTexts[i];
        item.fx.update(dt);
        if (item.fx.done?.()) manager.floatingTexts.splice(i, 1);
      }

      // Advance projectiles
      updateProjectiles(manager, dt, player, ctx, scene);

      // Advance each monster
      updateMonsters(manager, dt, player, ctx, scene, zScale);

      // Soft monster-monster separation
      separateMonsters(manager, zScale);

      updateWaveDirector(manager, dt, player, ctx, scene, zScale);
    },
  };

  Object.assign(manager, pickupMethods(manager), sceneSpawnMethods(manager), waveMethods(manager), destructibleMethods(manager));
  return manager;
}
export { getBiomeForWave } from './monsters/manager/waveDirector.js';
export { ELITE_AFFIXES, applyEliteAffix, applyTormentScaling } from './monsters/elites.js';
