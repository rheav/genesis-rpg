import { clamp } from '../../../vendor/pixelfx/src/core/index.js';

export function resolveCirclePush(x, z, cx, cz, minDist) {
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= minDist * minDist) return null;
  if (d2 < 1e-6) return { x: cx + minDist, z };
  const d = Math.sqrt(d2);
  const k = minDist / d;
  return { x: cx + dx * k, z: cz + dz * k };
}

export function resolveRectPush(x, z, radius, x0, z0, x1, z1) {
  const nearestX = clamp(x, x0, x1);
  const nearestZ = clamp(z, z0, z1);
  const dx = x - nearestX;
  const dz = z - nearestZ;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return null;

  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    const k = radius / d;
    return { x: nearestX + dx * k, z: nearestZ + dz * k };
  }

  // Center is inside rect: push out along shallowest axis
  const left = x - x0;
  const right = x1 - x;
  const top = z - z0;
  const bot = z1 - z;
  const m = Math.min(left, right, top, bot);
  if (m === left) return { x: x0 - radius, z };
  if (m === right) return { x: x1 + radius, z };
  if (m === top) return { x, z: z0 - radius };
  return { x, z: z1 + radius };
}
