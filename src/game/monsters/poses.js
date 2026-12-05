import { READY, STAND } from '../../../vendor/pixelfx/src/core/index.js';

export function computeEnemyIdlePose(kind, t, face) {
  const b = Math.sin(t * 2.4);
  if (kind === 'skeleton' || kind === 'warden' || kind === 'overlord' || kind === 'mimic') {
    return {
      ...READY,
      face,
      crouch: 3 + b * 0.8,
      lean: 2 + b * 0.5,
      fx: 10,
      fy: -20 + b * 1.0,
      bx: 9,
      by: -22 + b * 0.8,
      ffx: 6,
      ffy: -4,
      fbx: -6,
      fby: -4,
      sa: -0.92 + b * 0.05,
    };
  }
  return {
    ...STAND,
    face,
    crouch: 2 + b * 0.7,
    lean: -0.5 + b * 0.4,
    fx: 8,
    fy: -22 + b * 1.1,
    bx: -3,
    by: -18 - b * 0.8,
    ffx: 4,
    ffy: -4,
    fbx: -4,
    fby: -4,
    sa: -1.3 + b * 0.05,
  };
}

export function computeEnemyWalkPose(kind, t, face) {
  const w = t * 7.8;
  const s = Math.sin(w);
  const c = Math.cos(w);
  const heavy = kind === 'skeleton' || kind === 'warden' || kind === 'overlord' || kind === 'mimic';
  return {
    ...READY,
    face,
    crouch: 3 + Math.abs(s) * 1.6,
    lean: (heavy ? 5 : 3) + Math.abs(c),
    fx: (heavy ? 10 : 8) - s * 3.5,
    fy: -20 + Math.abs(c) * 1.4,
    bx: (heavy ? 7 : -2) + s * 4.5,
    by: -20 + Math.abs(s) * 1.4,
    ffx: s * 5.8,
    ffy: -4 - Math.max(0, c) * 3.2,
    fbx: -s * 5.8,
    fby: -4 - Math.max(0, -c) * 3.2,
    sa: (heavy ? -0.82 : -1.24) + s * 0.14,
  };
}
