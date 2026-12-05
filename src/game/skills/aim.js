import { Z_SCALE } from '../../engine/camera.js';
import { clampPosSafe, getCombatWorld, getZScale, snapYaw, syncPlayerYawFromAim } from './world.js';

export function makeProjectileAngle(vx, vz, zScale = Z_SCALE) {
  const flip = vx < 0;
  const svy = vz * zScale;
  const angle = flip ? -Math.atan2(svy, Math.max(1e-3, -vx)) : Math.atan2(svy, Math.max(1e-3, vx));
  return { flip, angle };
}

export function getPlayerAimVector(player, input, ctx = null) {
  const zs = getZScale(ctx);
  const aim = input?.getAimWorld?.();
  const aimActive =
    aim &&
    Number.isFinite(aim.wx) &&
    Number.isFinite(aim.wz) &&
    (input?.isAimActive ? input.isAimActive() : true);
  if (aimActive) {
    const dx = aim.wx - player.wx;
    const dz = aim.wz - player.wz;
    const dist = Math.hypot(dx, dz);
    if (dist > 6) {
      const dirX = dx / dist;
      const dirZ = dz / dist;
      return {
        dirX,
        dirZ,
        angle: Math.atan2(dirZ * zs, dirX),
        wx: aim.wx,
        wz: aim.wz,
        face: Math.abs(dirX) > 0.08 ? (dirX >= 0 ? 1 : -1) : player.face || 1,
        hasExplicitAim: true,
      };
    }
  }
  const move = input?.getMoveVector?.();
  if (move && Math.hypot(move.moveX, move.moveZ) > 0.1) {
    const mLen = Math.hypot(move.moveX, move.moveZ);
    const dirX = move.moveX / mLen;
    const dirZ = move.moveZ / mLen;
    return {
      dirX,
      dirZ,
      angle: Math.atan2(dirZ * zs, dirX),
      wx: player.wx + dirX * 135,
      wz: player.wz + dirZ * 135,
      face: Math.abs(dirX) > 0.08 ? (dirX >= 0 ? 1 : -1) : player.face || 1,
      hasExplicitAim: false,
    };
  }
  if (Number.isFinite(player.aimDirX) && Number.isFinite(player.aimDirZ)) {
    const d = Math.hypot(player.aimDirX, player.aimDirZ);
    if (d > 0.1) {
      const dirX = player.aimDirX / d;
      const dirZ = player.aimDirZ / d;
      return {
        dirX,
        dirZ,
        angle: Math.atan2(dirZ * zs, dirX),
        wx: player.wx + dirX * 135,
        wz: player.wz + dirZ * 135,
        face: Math.abs(dirX) > 0.08 ? (dirX >= 0 ? 1 : -1) : player.face || 1,
        hasExplicitAim: false,
      };
    }
  }
  const f = (player.face ?? 1) < 0 ? -1 : 1;
  return {
    dirX: f,
    dirZ: 0,
    angle: f < 0 ? Math.PI : 0,
    wx: player.wx + f * 135,
    wz: player.wz,
    face: f,
    hasExplicitAim: false,
  };
}

export function findBestAimPoint(player, input, ctx, maxDist = 280) {
  const vec = getPlayerAimVector(player, input, ctx);
  if (vec.hasExplicitAim) {
    return vec;
  }
  // If player has non-horizontal directional input (WASD aim), honor that direction cleanly
  if (Math.abs(vec.dirZ) > 0.15) {
    return vec;
  }
  const zs = getZScale(ctx);
  const { monsters } = getCombatWorld(ctx);
  let best = null;
  let bestScore = Infinity;
  for (const m of monsters) {
    if (!m || m.hp <= 0) continue;
    const dx = m.wx - player.wx;
    const dz = m.wz - player.wz;
    if (dx * vec.dirX + dz * vec.dirZ < -12) continue;
    const dist = Math.hypot(dx, (dz / zs) * 1.15);
    if (dist <= maxDist && dist < bestScore) {
      bestScore = dist;
      best = m;
    }
  }
  if (best) {
    const dx = best.wx - player.wx;
    const dz = best.wz - player.wz;
    const d = Math.hypot(dx, dz) || 1;
    return {
      dirX: dx / d,
      dirZ: dz / d,
      angle: Math.atan2((dz / d) * zs, dx / d),
      wx: best.wx,
      wz: best.wz,
      face: Math.abs(dx) > 4 ? (dx >= 0 ? 1 : -1) : vec.face,
      hasExplicitAim: false,
    };
  }
  return vec;
}

export function resolveTargetedPoint(player, input, ctx, fallbackDistX = 120, fallbackDistZ = 95, clampRad = 24) {
  const aim = findBestAimPoint(player, input, ctx, 340);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * fallbackDistX,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * fallbackDistZ,
    clampRad,
    ctx
  );
  const zs = getZScale(ctx);
  const tdx = clamped.wx - player.wx;
  const tdz = clamped.wz - player.wz;
  const yawAngle = Math.hypot(tdx, tdz) > 6 ? Math.atan2(tdz * zs, tdx) : aim.angle;
  return { aim, clamped, angle: syncPlayerYawFromAim(player, yawAngle) };
}

export function resolveActionAngle(act, player, ctx = null) {
  if (Number.isFinite(act?.angle)) return snapYaw(act.angle);
  if (Number.isFinite(act?.aim?.angle)) return snapYaw(act.aim.angle);
  if (Number.isFinite(act?.dirX) && Number.isFinite(act?.dirZ)) {
    return snapYaw(Math.atan2(act.dirZ * getZScale(ctx), act.dirX));
  }
  return snapYaw(Number.isFinite(player?.yaw) ? player.yaw : (player?.face < 0 ? Math.PI : 0));
}
