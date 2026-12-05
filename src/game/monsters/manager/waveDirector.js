import { clampPosSafe } from '../../skills.js';

export const BIOME_CYCLE = ['courtyard', 'crypt', 'sanctum'];

export function getBiomeForWave(wave = 1) {
  const idx = Math.floor((Math.max(1, Math.floor(wave)) - 1) / 3) % BIOME_CYCLE.length;
  return BIOME_CYCLE[idx];
}

export function chooseClearSpawn(baseWx, baseWz, radius, player, ctx) {
  let pos = clampPosSafe(baseWx, baseWz, radius, ctx);
  if (player) {
    const dx = pos.wx - player.wx;
    const dz = pos.wz - player.wz;
    if (Math.hypot(dx, dz) < 90) {
      const pushDir = pos.wx >= 720 ? -1 : 1;
      pos = clampPosSafe(pos.wx + pushDir * 110, pos.wz, radius, ctx);
    }
  }
  return pos;
}
