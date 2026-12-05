import { createFx, poseAt, STAND, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as smallExplosionMod from '../../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as cursedMod from '../../../../vendor/pixelfx/src/fx/status/cursed.js';
import {
  HURT_POSE_TRACK,
  buildActorFromPose,
  clampPosSafe,
  emitSfx,
  snapYaw,
  spawnFloatingText,
  spawnWorldFx,
} from '../../skills.js';
import { mSeed } from '../ids.js';
import { updateMonsterStatuses } from '../statuses.js';
import { computeEnemyIdlePose, computeEnemyWalkPose } from '../poses.js';
import { updateMonsterAI } from '../ai/monsterAI.js';
import { handleMonsterDeath } from './monsterDeath.js';

export function updateMonsters(manager, dt, player, ctx, scene, zScale) {
  for (let i = manager.monsters.length - 1; i >= 0; i--) {
    const m = manager.monsters[i];
    m.animClock = (m.animClock || 0) + dt;
    if (m.lastHitAge !== undefined) m.lastHitAge += dt;
    if (m.hurtTimer > 0) m.hurtTimer = Math.max(0, m.hurtTimer - dt);
    if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - dt);
    if (m.skinTimer > 0) m.skinTimer = Math.max(0, m.skinTimer - dt);
    if (m.aiCooldown > 0) m.aiCooldown = Math.max(0, m.aiCooldown - dt);

    // Posture stagger & recovery
    if (m.staggeredTimer > 0) {
      m.staggeredTimer = Math.max(0, m.staggeredTimer - dt);
      m.telegraph = null;
      m.attackState = null;
      if (m.staggeredTimer === 0) {
        m.posture = 0;
      }
    } else if (m.maxPosture > 0 && m.posture > 0) {
      m.postureDecayDelay = Math.max(0, (m.postureDecayDelay || 0) - dt);
      if (m.postureDecayDelay <= 0) {
        m.posture = Math.max(0, m.posture - 8 * dt);
      }
    }

    // Boss Phase 2 Enrage at < 50% HP
    if (m.isBoss && !m.enraged && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
      m.enraged = true;
      m.speed = Math.round(m.speed * 1.24);
      m.aiCooldown = Math.min(m.aiCooldown, 0.3);
      spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, {
        size: 0.9,
        palette: PAL.blood,
      });
      if (!m.fxList.some((e) => e.tag === 'boss-enraged-cursed')) {
        const bossActor = buildActorFromPose(m.pose || computeEnemyIdlePose(m.kind, 0, m.face), m.paletteMap);
        const curseFx = createFx(cursedMod, {
          x: 0,
          y: 0,
          actor: bossActor,
          palette: ['#12050a', '#2b0914', '#4d1120', '#7a192c', '#b82538', '#ef4646', '#ff9888', '#ffffff'],
          seed: mSeed(),
        });
        m.fxList.push({ fx: curseFx, tag: 'boss-enraged-cursed' });
      }
      spawnFloatingText(ctx, m.wx, m.wz, 36, 'ENRAGED!', true, PAL.blood);
      emitSfx(ctx, 'bossIntro', m.wx, 0);
      ctx?.addShake?.(4.2, 0.3);
      ctx?.showBanner?.(`${m.name.toUpperCase()} ENRAGED!`, 1400);
    }

    if ((m.graspingSlowTimer || 0) > 0) {
      m.graspingSlowTimer = Math.max(0, m.graspingSlowTimer - dt);
    }

    // Update statuses
    updateMonsterStatuses(m, dt, player && ctx?.player !== player ? { ...ctx, player } : ctx);

    // Update attached FX
    for (let k = m.fxList.length - 1; k >= 0; k--) {
      const entry = m.fxList[k];
      entry.fx.update(dt);
      if (entry.fx.done?.()) m.fxList.splice(k, 1);
    }

    // Death handling + Pickup Loot Drops + World/Dungeon Progression
    if (m.kind !== 'dummy' && m.hp <= 0) {
      handleMonsterDeath(manager, m, player, ctx, scene, zScale);
      manager.monsters.splice(i, 1);
      continue;
    }

    // Training Dummy update
    if (m.kind === 'dummy') {
      m.targetObj?.step(dt);
      m.outOfCombatTimer += dt;
      if (m.outOfCombatTimer >= 4.0 && m.hp < m.maxHp) {
        m.hp = Math.min(m.maxHp, m.hp + 45 * dt);
        if (m.hp >= m.maxHp) {
          m.showHpBar = false;
        }
      }
      const activeSkin = m.statusesMap?.frozen
        ? 'ice'
        : m.statusesMap?.burning
          ? 'char'
          : m.skinTimer > 0 && m.skin
            ? m.skin
            : null;
      m.skin = activeSkin;
      m.skinAlpha = activeSkin ? 0.65 : 0;
      if (m.targetObj) {
        m.targetObj.skin = activeSkin;
      }
      continue;
    }

    // Status control check
    const frozenSolid = Boolean(m.statusesMap?.frozen && m.statusesMap.frozen.solidTimer > 0);
    const chilledSlow = Boolean(m.statusesMap?.frozen && m.statusesMap.frozen.solidTimer <= 0);
    const stunned = Boolean(m.statusesMap?.stunned) || m.staggeredTimer > 0;

    if (frozenSolid || stunned) {
      m.telegraph = null;
      m.attackState = null;
    }

    // Knockback velocity integration
    if (Math.abs(m.vx) > 0.5 || Math.abs(m.vz) > 0.5) {
      m.wx += m.vx * dt;
      m.wz += m.vz * dt;
      const decay = Math.exp(-9 * dt);
      m.vx *= decay;
      m.vz *= decay;
    } else {
      m.vx = 0;
      m.vz = 0;
    }

    // AI & movement when not CC'd or hurt
    if (!frozenSolid && !stunned && m.hurtTimer <= 0) {
      let speedScale = chilledSlow ? 0.45 : 1.0;
      if (m.statusesMap?.cursed) speedScale *= 0.7;
      if ((m.graspingSlowTimer || 0) > 0) speedScale *= 0.6;
      updateMonsterAI(m, dt, speedScale, player, ctx, manager, zScale);
    }

    // Clamp inside active scene/arena
    const clamped = clampPosSafe(m.wx, m.wz, m.radius, ctx);
    m.wx = clamped.wx;
    m.wz = clamped.wz;

    // Visual skin / alpha
    if (frozenSolid) {
      m.alpha = m.statusesMap.frozen.solidTimer > 0.25 ? 0 : 1;
      m.skin = 'ice';
      m.skinAlpha = 0.7;
    } else {
      m.alpha = 1;
      if (m.flashTimer > 0) {
        m.skin = 'flash';
        m.skinAlpha = 0.85;
      } else if (m.staggeredTimer > 0) {
        m.skin = Math.floor(m.animClock * 12) % 2 === 0 ? 'ice' : null;
        m.skinAlpha = 0.55;
      } else if (chilledSlow) {
        m.skin = 'ice';
        m.skinAlpha = 0.45;
      } else if (m.skinTimer > 0 && m.skin) {
        m.skinAlpha = 0.55;
      } else {
        m.skin = null;
        m.skinAlpha = 0;
      }
    }

    // Update humanoid poses & critter sprites
    if (
      m.kind === 'skeleton' ||
      m.kind === 'cultist' ||
      m.kind === 'archer' ||
      m.kind === 'summoner' ||
      m.kind === 'mimic' ||
      m.isBoss
    ) {
      const mYaw = snapYaw(Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0);
      m.yaw = mYaw;
      if (frozenSolid) {
        m.pose = { ...computeEnemyIdlePose(m.kind, 0, 1), crouch: 2, face: 1, yaw: mYaw };
      } else if (stunned) {
        const daze = Math.sin(m.animClock * 5) * 3;
        m.pose = { ...STAND, face: 1, yaw: mYaw, lean: daze, hx: daze * 0.4, crouch: 4, sa: -1.1 };
      } else if (m.hurtTimer > 0) {
        const hp = poseAt(HURT_POSE_TRACK, Math.min(0.35, 0.24 - m.hurtTimer));
        m.pose = { ...hp, weapon: undefined, x: 0, y: 0, face: 1, yaw: mYaw };
      } else if (m.attackState?.pose) {
        m.pose = { ...m.attackState.pose, face: 1, yaw: mYaw };
      } else if (m.moving) {
        m.walkClock = (m.walkClock || 0) + dt * (chilledSlow ? 0.5 : 1);
        m.pose = { ...computeEnemyWalkPose(m.kind, m.walkClock, 1), face: 1, yaw: mYaw };
      } else {
        m.pose = { ...computeEnemyIdlePose(m.kind, m.animClock, 1), face: 1, yaw: mYaw };
      }
    } else if (m.kind === 'skull' && m.bodyFx) {
      m.bodyFx.options.flip = m.face < 0;
    } else if (m.kind === 'ghost' && m.ghostPhasing) {
      m.alpha = 0.42;
    }
  }
}

export function separateMonsters(manager, zScale) {
  for (let i = 0; i < manager.monsters.length; i++) {
    const a = manager.monsters[i];
    if (a.kind === 'dummy') continue;
    for (let j = i + 1; j < manager.monsters.length; j++) {
      const b = manager.monsters[j];
      if (b.kind === 'dummy') continue;
      const dx = b.wx - a.wx;
      const dz = (b.wz - a.wz) * (zScale >= 0.9 ? 1.0 : 1.4);
      const minDist = (a.radius || 10) + (b.radius || 10) + 4;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0 && d2 < minDist * minDist) {
        const d = Math.sqrt(d2);
        const push = (minDist - d) * 0.5;
        const nx = dx / d;
        const nz = (b.wz - a.wz) / d;
        a.wx -= nx * push;
        a.wz -= nz * push * 0.5;
        b.wx += nx * push;
        b.wz += nz * push * 0.5;
      }
    }
  }
}
