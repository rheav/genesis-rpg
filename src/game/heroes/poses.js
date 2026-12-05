import { STAND, READY } from '../../../vendor/pixelfx/src/core/index.js';

export function computeIdlePose(heroId, t, face, weaponStance = null) {
  const b = Math.sin(t * 2.6);
  if (heroId === 'knight') {
    return {
      ...READY,
      face,
      crouch: 3 + b * 0.8,
      lean: 0.5 + b * 0.4,
      fx: 10,
      fy: -20 + b * 1.1,
      bx: 9,
      by: -21 + b * 0.8,
      ffx: 6,
      ffy: -4,
      fbx: -6,
      fby: -4,
      sa: -0.78 + b * 0.05,
    };
  }
  if (heroId === 'paladin') {
    const isSword = weaponStance === 'sword_shield';
    return {
      ...READY,
      face,
      two: !isSword,
      crouch: (isSword ? 2.8 : 3.2) + b * 0.7,
      lean: (isSword ? 1.2 : 0.8) + b * 0.35,
      fx: 10,
      fy: -21 + b * 1.0,
      bx: isSword ? -2 : 11,
      by: isSword ? -18 - b * 0.7 : -22 + b * 0.9,
      ffx: 6,
      ffy: -4,
      fbx: -6,
      fby: -4,
      sa: (isSword ? -0.85 : -0.64) + b * 0.04,
    };
  }
  if (heroId === 'necromancer') {
    const isScythe = weaponStance !== 'staff';
    return {
      ...READY,
      face,
      two: isScythe,
      crouch: 2.6 + b * 0.8,
      lean: (isScythe ? 1.0 : -0.4) + b * 0.35,
      fx: isScythe ? 10 : 8,
      fy: -21 + b * 1.0,
      bx: isScythe ? 11 : -3,
      by: isScythe ? -22 + b * 0.8 : -19 - b * 0.8,
      ffx: 5,
      ffy: -4,
      fbx: -5,
      fby: -4,
      sa: (isScythe ? -0.7 : -1.25) + b * 0.05,
    };
  }
  if (heroId === 'cleric') {
    const isBow = weaponStance !== 'censer';
    return {
      ...READY,
      face,
      crouch: 2.0 + b * 0.7,
      lean: (isBow ? 1.1 : 0.2) + b * 0.3,
      fx: isBow ? 10 : 8,
      fy: -22 + b * 1.0,
      bx: isBow ? -3 : -4,
      by: isBow ? -20 - b * 0.7 : -18 - b * 0.8,
      ffx: 5,
      ffy: -4,
      fbx: -5,
      fby: -4,
      sa: (isBow ? -0.95 : -1.22) + b * 0.04,
    };
  }
  if (heroId === 'ranger') {
    return {
      ...READY,
      face,
      crouch: 2.2 + b * 0.7,
      lean: 1.4 + b * 0.35,
      fx: 9,
      fy: -21 + b * 1.0,
      bx: -3,
      by: -18 - b * 0.8,
      ffx: 5,
      ffy: -4,
      fbx: -5,
      fby: -4,
      sa: -0.95 + b * 0.05,
    };
  }
  return {
    ...STAND,
    face,
    crouch: 1.5 + b * 0.7,
    lean: -0.5 + b * 0.3,
    fx: 8,
    fy: -22 + b * 1.1,
    bx: -4,
    by: -17 - b * 0.9,
    ffx: 4,
    ffy: -4,
    fbx: -5,
    fby: -4,
    sa: -1.32 + b * 0.04,
  };
}

export function computeWalkPose(heroId, t, face, weaponStance = null) {
  const isPalSword = heroId === 'paladin' && weaponStance === 'sword_shield';
  const isNecroScythe = heroId === 'necromancer' && weaponStance !== 'staff';
  const isClericBow = heroId === 'cleric' && weaponStance !== 'censer';
  const w = t * (heroId === 'ranger' || isPalSword ? 10.6 : 9.5);
  const s = Math.sin(w);
  const c = Math.cos(w);
  const liftN = Math.max(0, c) * 3.6;
  const liftF = Math.max(0, -c) * 3.6;
  return {
    ...READY,
    face,
    two: (heroId === 'paladin' && !isPalSword) || isNecroScythe,
    crouch: 2.5 + Math.abs(s) * 1.8,
    lean:
      (heroId === 'knight'
        ? 4.5
        : heroId === 'paladin'
        ? isPalSword
          ? 4.4
          : 3.8
        : heroId === 'necromancer'
        ? isNecroScythe
          ? 3.8
          : 3.1
        : heroId === 'cleric'
        ? isClericBow
          ? 4.0
          : 3.2
        : heroId === 'ranger'
        ? 5.2
        : 3.2) +
      Math.abs(c) * 1.2,
    fx:
      (heroId === 'knight' || heroId === 'paladin' || isNecroScythe
        ? 9
        : heroId === 'ranger' || isClericBow
        ? 8
        : 7) -
      s * 4.2,
    fy: -20 + Math.abs(c) * 1.5,
    bx:
      (heroId === 'knight'
        ? 6
        : heroId === 'paladin'
        ? isPalSword
          ? 3
          : 8
        : isNecroScythe
        ? 8
        : heroId === 'ranger' || isClericBow
        ? -1
        : -2) +
      s * 5.2,
    by: -19 + Math.abs(s) * 1.5,
    ffx: s * 6.5,
    ffy: -4 - liftN,
    fbx: -s * 6.5,
    fby: -4 - liftF,
    toeF: c < -0.25,
    toeB: c > 0.25,
    sa:
      (heroId === 'knight'
        ? -0.68
        : heroId === 'paladin'
        ? isPalSword
          ? -0.78
          : -0.58
        : heroId === 'necromancer'
        ? isNecroScythe
          ? -0.66
          : -1.18
        : heroId === 'cleric'
        ? isClericBow
          ? -0.92
          : -1.16
        : heroId === 'ranger'
        ? -0.92
        : -1.25) +
      s * 0.14,
  };
}
