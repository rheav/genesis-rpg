import { clampPosSafe, normalizeYaw, snapYaw, turnTowardYaw } from '../skills.js';
import { Z_SCALE } from '../../engine/camera.js';

export const YAW_STEP = (Math.PI * 2) / 24;

export function steerMonsterYawToAngle(m, targetYaw, dt, rate = 12) {
  const fallback = Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0;
  const curRaw =
    Number.isFinite(m._rawYaw) && Math.abs(normalizeYaw(m._rawYaw - fallback)) <= YAW_STEP * 1.25
      ? m._rawYaw
      : fallback;
  const nextRaw = turnTowardYaw(curRaw, targetYaw, rate * dt);
  m._rawYaw = nextRaw;
  m.yaw = snapYaw(nextRaw);
  m.face = Math.cos(m.yaw) >= -0.05 ? 1 : -1;
  return m.yaw;
}

export function steerMonsterYaw(m, aimDx, aimDz, dt, zScale = Z_SCALE, rate = 12) {
  if (Math.hypot(aimDx, aimDz) <= 1e-3) {
    const y = snapYaw(Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0);
    m._rawYaw = y;
    m.yaw = y;
    m.face = Math.cos(y) >= -0.05 ? 1 : -1;
    return y;
  }
  return steerMonsterYawToAngle(m, Math.atan2(aimDz * zScale, aimDx), dt, rate);
}

export function makeAnglePair(vx, vz, zScale = Z_SCALE) {
  const flip = vx < 0;
  const svy = vz * zScale;
  const angle = flip ? -Math.atan2(svy, Math.max(1e-3, -vx)) : Math.atan2(svy, Math.max(1e-3, vx));
  return { flip, angle };
}

export function findChaseTarget(m, player, manager, fallbackWx, fallbackWz) {
  if (manager.mode === 'dungeon' && manager.activeScene?.gateUnlocked) {
    const door = manager.activeScene.doors?.[0];
    if (door && door.open) {
      const gateTop = door.colliderRect ? door.colliderRect.z0 : door.wz - 64;
      const gateBot = door.colliderRect ? door.colliderRect.z1 : door.wz;
      const gateMidZ = (gateTop + gateBot) * 0.5;
      const bossSide = m.wz < gateMidZ ? -1 : 1;
      const playerSide = player.wz < gateMidZ ? -1 : 1;
      if (bossSide !== playerSide) {
        const alignThresh = 22;
        if (Math.abs(m.wx - door.wx) > alignThresh) {
          const safeSideZ =
            bossSide > 0
              ? Math.max(m.wz, gateBot + (m.radius || 13) + 6)
              : Math.min(m.wz, gateTop - (m.radius || 13) - 6);
          return { wx: door.wx, wz: safeSideZ, throughDoor: true };
        }
        const throughZ = playerSide > 0 ? gateBot + 28 : gateTop - 28;
        return { wx: door.wx, wz: throughZ, throughDoor: true };
      }
    }
  }
  return { wx: fallbackWx, wz: fallbackWz, throughDoor: false };
}

export function stepChaseWithSlide(m, targetWx, targetWz, speedX, speedZ, dt, ctx) {
  const startX = m.wx;
  const startZ = m.wz;
  const dx = targetWx - startX;
  const dz = targetWz - startZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= 6) return false;

  const rad = m.radius || 11;
  const vx = (dx / dist) * speedX * dt;
  const vz = (dz / dist) * speedZ * dt;
  const want = Math.hypot(vx, vz);

  const direct = clampPosSafe(startX + vx, startZ + vz, rad, ctx);
  const directMove = Math.hypot(direct.wx - startX, direct.wz - startZ);

  if (directMove >= want * 0.55) {
    m.wx = direct.wx;
    m.wz = direct.wz;
    m._slideDirX = 0;
    m._slideDirZ = 0;
    return true;
  }

  const sideX = m._slideDirX || (dx >= 0 ? 1 : -1);
  const sideZ = m._slideDirZ || (dz >= 0 ? 1 : -1);
  const candidates = [
    { wx: startX + Math.sign(dx || sideX) * speedX * dt, wz: startZ },
    { wx: startX, wz: startZ + Math.sign(dz || sideZ) * speedZ * dt },
    { wx: startX + sideX * speedX * dt, wz: startZ },
    { wx: startX - sideX * speedX * dt, wz: startZ },
    { wx: startX, wz: startZ + sideZ * speedZ * dt },
    { wx: startX, wz: startZ - sideZ * speedZ * dt },
  ];

  let best = direct;
  let bestScore =
    Math.hypot(direct.wx - targetWx, direct.wz - targetWz) + (directMove < want * 0.25 ? 250 : 0);

  for (const cand of candidates) {
    const res = clampPosSafe(cand.wx, cand.wz, rad, ctx);
    const mv = Math.hypot(res.wx - startX, res.wz - startZ);
    if (mv < want * 0.35) continue;
    const rem = Math.hypot(res.wx - targetWx, res.wz - targetWz);
    if (rem < bestScore) {
      bestScore = rem;
      best = res;
      if (Math.abs(res.wx - startX) > Math.abs(res.wz - startZ)) {
        m._slideDirX = res.wx >= startX ? 1 : -1;
      } else {
        m._slideDirZ = res.wz >= startZ ? 1 : -1;
      }
    }
  }

  m.wx = best.wx;
  m.wz = best.wz;
  return Math.hypot(best.wx - startX, best.wz - startZ) > 0.05;
}
