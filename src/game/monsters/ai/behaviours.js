import { clampPosSafe } from '../../skills.js';
import { findChaseTarget, steerMonsterYaw, stepChaseWithSlide } from '../steering.js';

export function aiSkull(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx - m.face * 56, player.wz);
  if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 8) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }
  if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 86 && Math.abs(dz) <= 22) {
    const dir = dx >= 0 ? 1 : -1;
    m.face = dir;
    m.attackState = { phase: 'telegraph', elapsed: 0, duration: 0.82, dir };
    m.telegraph = {
      kind: 'line',
      wx: m.wx,
      wz: m.wz,
      length: 76,
      width: 22,
      dir,
      progress: 0,
    };
  }
  return;
}

export function aiGhost(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx - m.face * 64, player.wz);
  if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 10) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }
  const dist = Math.hypot(dx, dz / zScale);
  if (!chase.throughDoor && m.aiCooldown <= 0 && dist <= 102) {
    const len = Math.hypot(dx, dz) || 1;
    m.attackState = {
      phase: 'telegraph',
      elapsed: 0,
      duration: 0.78,
      dir: dx >= 0 ? 1 : -1,
      dirX: dx / len,
      dirZ: dz / len,
    };
    m.telegraph = {
      kind: 'line',
      wx: m.wx,
      wz: m.wz,
      toWx: player.wx,
      toWz: player.wz,
      width: 18,
      progress: 0,
      color: '#a3b8e2',
    };
  }
  return;
}

export function aiSlime(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
  if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 14) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }
  if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 62 && Math.abs(dz) <= 30) {
    const spot = clampPosSafe(player.wx, player.wz, 10, ctx);
    m.attackState = {
      phase: 'telegraph',
      elapsed: 0,
      duration: 0.84,
      targetWx: spot.wx,
      targetWz: spot.wz,
      radius: 42,
    };
    m.telegraph = {
      kind: 'circle',
      wx: spot.wx,
      wz: spot.wz,
      radius: 42,
      progress: 0,
      color: '#6aae1c',
    };
  }
  return;
}

export function aiSkeletonOrMimic(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx - m.face * 36, player.wz);
  if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 7) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }
  if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 52 && Math.abs(dz) <= 24) {
    const dir = dx >= 0 ? 1 : -1;
    const yawAngle = steerMonsterYaw(m, dx, dz, 1, zScale, 99);
    const coneAngle = Math.atan2(dz, dx);
    m.attackState = {
      phase: 'telegraph',
      elapsed: 0,
      duration: m.kind === 'mimic' ? 0.78 : 0.92,
      dir,
      angle: coneAngle,
      yawAngle,
    };
    m.telegraph = {
      kind: 'cone',
      wx: m.wx,
      wz: m.wz,
      radius: 56,
      halfAngle: 0.68,
      angle: coneAngle,
      progress: 0,
    };
  }
  return;
}

export function aiArcher(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
  if (chase.throughDoor) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
    return;
  }

  const absDx = Math.abs(dx);
  const desiredDist = 178;
  let moveX = 0;
  let moveZ = 0;
  if (absDx < 88) moveX = -m.face;
  else if (absDx > 235) moveX = m.face;
  else if (Math.abs(absDx - desiredDist) > 20) moveX = absDx < desiredDist ? -m.face * 0.5 : m.face * 0.55;
  if (Math.abs(dz) > 26) moveZ = Math.sign(dz) * 0.75;
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 0.1) {
    m.moving = stepChaseWithSlide(
      m,
      m.wx + (moveX / mag) * 42,
      m.wz + (moveZ / mag) * 42,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }

  if (m.aiCooldown <= 0 && absDx <= 300 && Math.abs(dz) <= 125) {
    m.attackState = {
      phase: 'telegraph',
      elapsed: 0,
      duration: 0.82,
      targetWx: player.wx,
      targetWz: player.wz,
    };
    m.telegraph = {
      kind: 'line',
      wx: m.wx,
      wz: m.wz,
      toWx: player.wx,
      toWz: player.wz,
      width: 10,
      progress: 0,
      color: '#a3e635',
    };
  }
  return;
}

export function aiSummoner(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
  if (chase.throughDoor) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
    return;
  }

  const absDx = Math.abs(dx);
  const desiredDist = 165;
  let moveX = 0;
  let moveZ = 0;
  if (absDx < 85) moveX = -m.face;
  else if (absDx > 220) moveX = m.face;
  if (Math.abs(dz) > 26) moveZ = Math.sign(dz) * 0.7;
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 0.1) {
    m.moving = stepChaseWithSlide(
      m,
      m.wx + (moveX / mag) * 38,
      m.wz + (moveZ / mag) * 38,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }

  if (m.aiCooldown <= 0 && absDx <= 290 && Math.abs(dz) <= 115) {
    const aliveMinions = manager.monsters.filter((x) => x && x.hp > 0 && x.summonOwnerId === m.id).length;
    // At most 6 summons per summoner life, so it cannot feed an endless minion farm
    if (aliveMinions < 2 && (m.summonsLeft ?? 6) > 0) {
      const spot = clampPosSafe(m.wx + m.face * 44, m.wz + (Math.random() < 0.5 ? -18 : 18), 12, ctx);
      m.attackState = {
        phase: 'telegraph',
        spell: 'summon',
        elapsed: 0,
        duration: 0.96,
        targetWx: spot.wx,
        targetWz: spot.wz,
      };
      m.telegraph = {
        kind: 'circle',
        wx: spot.wx,
        wz: spot.wz,
        radius: 32,
        progress: 0,
        color: '#c084fc',
      };
    } else {
      m.attackState = {
        phase: 'telegraph',
        spell: 'void-bolt',
        elapsed: 0,
        duration: 0.82,
        targetWx: player.wx,
        targetWz: player.wz,
      };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        toWx: player.wx,
        toWz: player.wz,
        width: 14,
        progress: 0,
        color: '#e879f9',
      };
    }
  }
  return;
}

export function aiCultist(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
  if (chase.throughDoor) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
    return;
  }

  const absDx = Math.abs(dx);
  const desiredDist = 148;
  let moveX = 0;
  let moveZ = 0;
  if (absDx < 80) moveX = -m.face;
  else if (absDx > 195) moveX = m.face;
  else if (Math.abs(absDx - desiredDist) > 18) moveX = absDx < desiredDist ? -m.face * 0.45 : m.face * 0.6;
  if (Math.abs(dz) > 22) moveZ = Math.sign(dz) * 0.8;
  const mag = Math.hypot(moveX, moveZ);
  if (mag > 0.1) {
    m.moving = stepChaseWithSlide(
      m,
      m.wx + (moveX / mag) * 40,
      m.wz + (moveZ / mag) * 40,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }

  if (m.aiCooldown <= 0 && absDx <= 265 && Math.abs(dz) <= 85) {
    m.castToggle = (m.castToggle + 1) % 2;
    if (m.castToggle === 0) {
      const target = clampPosSafe(player.wx, player.wz, 8, ctx);
      m.attackState = {
        phase: 'telegraph',
        spell: 'void-circle',
        elapsed: 0,
        duration: 0.92,
        targetWx: target.wx,
        targetWz: target.wz,
      };
      m.telegraph = {
        kind: 'circle',
        wx: target.wx,
        wz: target.wz,
        radius: 38,
        progress: 0,
      };
    } else {
      m.attackState = {
        phase: 'telegraph',
        spell: 'fire-bolt',
        elapsed: 0,
        duration: 0.8,
        targetWx: player.wx,
        targetWz: player.wz,
      };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        toWx: player.wx,
        toWz: player.wz,
        width: 14,
        progress: 0,
      };
    }
  }
  return;
}

export function aiBoss(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz) {
  const prefDist = m.bossType === 'lich' ? 140 : 48;
  const chase = findChaseTarget(m, player, manager, player.wx - m.face * prefDist, player.wz);
  if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 10) {
    m.moving = stepChaseWithSlide(
      m,
      chase.wx,
      chase.wz,
      m.speed * speedScale,
      m.speed * zMoveRatio * speedScale,
      dt,
      ctx
    );
  }

  const totalDist = Math.hypot(dx, dz / zScale);
  if (!chase.throughDoor && m.aiCooldown <= 0 && totalDist <= 310) {
    m.castToggle = (m.castToggle + 1) % 3;
    const haste = m.enraged ? 0.76 : 1.0;

    if (m.bossType !== 'lich' && m.castToggle === 0 && totalDist <= 105) {
      const angle = Math.atan2(dz, dx);
      const yawAngle = steerMonsterYaw(m, dx, dz, 1, zScale, 99);
      m.attackState = {
        phase: 'telegraph',
        pattern: 'sweeping-cone',
        elapsed: 0,
        duration: 0.92 * haste,
        angle,
        yawAngle,
        radius: 90,
      };
      m.telegraph = {
        kind: 'cone',
        wx: m.wx,
        wz: m.wz,
        radius: 90,
        halfAngle: 0.92,
        angle,
        progress: 0,
        color: m.enraged ? '#ff3a48' : undefined,
      };
    } else if (m.castToggle === 1 && totalDist <= 135) {
      const ringRad = m.bossType === 'overlord' ? 116 : 108;
      m.attackState = {
        phase: 'telegraph',
        pattern: 'expanding-ring',
        elapsed: 0,
        duration: 1.05 * haste,
        radius: ringRad,
      };
      m.telegraph = {
        kind: 'circle',
        wx: m.wx,
        wz: m.wz,
        radius: ringRad,
        progress: 0,
        color: m.bossType === 'lich' ? '#4ad4ff' : m.bossType === 'overlord' ? '#a67cff' : '#ff6830',
      };
    } else if (m.bossType === 'lich' && m.castToggle === 0) {
      const angle = Math.atan2(dz, dx);
      m.attackState = {
        phase: 'telegraph',
        pattern: 'frost-volley',
        elapsed: 0,
        duration: 0.9 * haste,
        angle,
        targetWx: player.wx,
        targetWz: player.wz,
      };
      m.telegraph = {
        kind: 'cone',
        wx: m.wx,
        wz: m.wz,
        radius: 170,
        halfAngle: 0.55,
        angle,
        progress: 0,
        color: '#5ae0ff',
      };
    } else {
      const target = clampPosSafe(player.wx, player.wz, 14, ctx);
      const pattern =
        m.bossType === 'overlord'
          ? 'storm-barrage'
          : m.bossType === 'lich'
            ? 'pillar-barrage'
            : 'meteor-barrage';
      m.attackState = {
        phase: 'telegraph',
        pattern,
        elapsed: 0,
        duration: 0.86 * haste,
        targetWx: target.wx,
        targetWz: target.wz,
      };
      m.telegraph = {
        kind: 'circle',
        wx: target.wx,
        wz: target.wz,
        radius: 56,
        progress: 0,
        color: m.bossType === 'lich' ? '#5ae0ff' : m.bossType === 'overlord' ? '#ffe052' : '#ff6428',
      };
    }
  }
}
