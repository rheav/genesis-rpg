function separateCircle(entityA, entityB, shareA, shareB, radA, radB, zScale) {
  const zWeight = zScale < 0.9 ? 1.4 : 1.0;
  const dx = entityA.wx - entityB.wx;
  const rawDz = entityA.wz - entityB.wz;
  const scaledDz = rawDz * zWeight;
  const minDist = radA + radB + 1;
  const d2 = dx * dx + scaledDz * scaledDz;
  if (d2 >= minDist * minDist) return false;

  let nx;
  let nz;
  let dist;
  if (d2 < 1e-4) {
    nx = entityA.wx >= entityB.wx ? 1 : -1;
    nz = 0;
    dist = 0;
  } else {
    dist = Math.sqrt(d2);
    nx = dx / dist;
    nz = scaledDz / dist;
  }

  const overlap = minDist - dist;
  if (shareA > 0) {
    entityA.wx += nx * overlap * shareA;
    entityA.wz += (nz * overlap * shareA) / zWeight;
  }
  if (shareB > 0) {
    entityB.wx -= nx * overlap * shareB;
    entityB.wz -= (nz * overlap * shareB) / zWeight;
  }
  return true;
}

export function separatePlayerFromWorld(player, camera, monsterManager, sceneManager) {
  if (!player || player.hp <= 0) return;
  if ((player.wy || 0) > 16 || player.blinkHideTimer > 0) return;
  if (player.action?.id === 'dash-strike') return;

  const zScale = camera.zScale || 1.0;
  const pRadius = player.radius || 10;
  const monsters = monsterManager.monsters;

  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    if (!m || m.hp <= 0) continue;
    const dummyPinned = m.kind === 'dummy';
    const moved = separateCircle(
      player,
      m,
      dummyPinned ? 1.0 : 0.6,
      dummyPinned ? 0.0 : 0.4,
      pRadius,
      m.radius || 10,
      zScale
    );
    if (moved) {
      if (!dummyPinned) {
        const mc = sceneManager.clampPos(m.wx, m.wz, m.radius || 10);
        m.wx = mc.wx;
        m.wz = mc.wz;
      }
      const pc = sceneManager.clampPos(player.wx, player.wz, pRadius);
      player.wx = pc.wx;
      player.wz = pc.wz;
    }
  }

  const destructibles = monsterManager.destructibles || [];
  for (let i = 0; i < destructibles.length; i++) {
    const d = destructibles[i];
    if (!d || d.hp <= 0) continue;
    if (separateCircle(player, d, 1.0, 0.0, pRadius, d.radius || 11, zScale)) {
      const pc = sceneManager.clampPos(player.wx, player.wz, pRadius);
      player.wx = pc.wx;
      player.wz = pc.wz;
    }
  }
}
