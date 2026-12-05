import { isGroundOverlayProp } from '../sprites.js';

export function buildDrawList(fc, L) {
  const { camera, shakeX, shakeY, inFrustum, drawList, renderedRefs } = fc;
  const { arenaProps, pillars, sceneProps, chests, levers, doors, npcs, shrines, stashChest, bossShrine, activeEvent, destructibles, pickups, portal, player, companion, monsters, projectiles, worldFx } = L;
  // 3. Frustum-culled Y-sort (wz ascending) across all scene objects
  drawList.length = 0;
  renderedRefs.clear();
  let seq = 0;

  for (let i = 0; i < arenaProps.length; i++) {
    const pr = arenaProps[i];
    const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 120, 120, 140)) continue;
    drawList.push({ type: 'prop', wz: pr.sortY ?? pr.wz, zBias: pr.zBias || 0, order: seq++, data: pr });
  }

  for (let i = 0; i < sceneProps.length; i++) {
    const pr = sceneProps[i];
    if (!pr || pr.visible === false || isGroundOverlayProp(pr)) continue;
    renderedRefs.add(pr);
    const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 280, 240, 260)) continue;
    drawList.push({ type: 'sceneProp', wz: pr.sortY ?? pr.wz, zBias: pr.zBias || 0, order: seq++, data: pr });
  }

  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    const pos = camera.worldToScreen(p.wx, p.wz, 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 60, 80, 120)) continue;
    drawList.push({ type: 'pillar', wz: p.sortY ?? p.wz, zBias: p.zBias || 0, order: seq++, data: p });
  }

  for (let i = 0; i < doors.length; i++) {
    const dr = doors[i];
    const pos = camera.worldToScreen(dr.wx, dr.wz, dr.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 120, 120, 140)) continue;
    drawList.push({ type: 'door', wz: dr.sortY ?? dr.wz, zBias: dr.zBias || 0, order: seq++, data: dr });
  }

  for (let i = 0; i < chests.length; i++) {
    const ch = chests[i];
    if (!ch || renderedRefs.has(ch)) continue;
    renderedRefs.add(ch);
    const pos = camera.worldToScreen(ch.wx, ch.wz, ch.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) continue;
    drawList.push({ type: 'chest', wz: ch.sortY ?? ch.wz, zBias: ch.zBias || 0, order: seq++, data: ch });
  }

  for (let i = 0; i < levers.length; i++) {
    const lv = levers[i];
    const pos = camera.worldToScreen(lv.wx, lv.wz, lv.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) continue;
    drawList.push({ type: 'lever', wz: lv.sortY ?? lv.wz, zBias: lv.zBias || 0, order: seq++, data: lv });
  }

  for (let i = 0; i < destructibles.length; i++) {
    const d = destructibles[i];
    const pos = camera.worldToScreen(d.wx, d.wz, 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 48, 48, 64)) continue;
    drawList.push({ type: 'destructible', wz: d.sortY ?? d.wz, zBias: 0, order: seq++, data: d });
  }

  for (let i = 0; i < pickups.length; i++) {
    const pk = pickups[i];
    const pos = camera.worldToScreen(pk.wx, pk.wz, pk.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) continue;
    drawList.push({ type: 'pickup', wz: pk.wz, zBias: 0, order: seq++, data: pk });
  }

  if (stashChest && stashChest.wx !== undefined && !renderedRefs.has(stashChest)) {
    renderedRefs.add(stashChest);
    const pos = camera.worldToScreen(stashChest.wx, stashChest.wz, stashChest.wy || 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) {
      drawList.push({ type: 'stash', wz: stashChest.sortY ?? stashChest.wz, zBias: 0, order: seq++, data: stashChest });
    }
  }

  if (bossShrine && bossShrine.wx !== undefined && !renderedRefs.has(bossShrine)) {
    renderedRefs.add(bossShrine);
    const pos = camera.worldToScreen(bossShrine.wx, bossShrine.wz, bossShrine.wy || 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 90, 90, 120)) {
      drawList.push({ type: 'bossShrine', wz: bossShrine.sortY ?? bossShrine.wz, zBias: 0, order: seq++, data: bossShrine });
    }
  }

  for (let i = 0; i < shrines.length; i++) {
    const sh = shrines[i];
    if (!sh || renderedRefs.has(sh)) continue;
    renderedRefs.add(sh);
    const pos = camera.worldToScreen(sh.wx, sh.wz, sh.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 90, 90, 120)) continue;
    drawList.push({ type: 'bossShrine', wz: sh.sortY ?? sh.wz, zBias: 0, order: seq++, data: sh });
  }

  if (portal) {
    const pos = camera.worldToScreen(portal.wx, portal.wz, portal.wy || 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 120, 120, 140)) {
      drawList.push({ type: 'portal', wz: portal.sortY ?? portal.wz, zBias: 0, order: seq++, data: portal });
    }
  }

  if (activeEvent && !activeEvent.completed && activeEvent.wx !== undefined) {
    const pos = camera.worldToScreen(activeEvent.wx, activeEvent.wz, 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 90, 90, 120)) {
      drawList.push({ type: 'eventBeacon', wz: activeEvent.wz, zBias: 0, order: seq++, data: activeEvent });
    }
  }

  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const pos = camera.worldToScreen(npc.wx, npc.wz, npc.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 80, 80, 110)) continue;
    drawList.push({ type: 'npc', wz: npc.sortY ?? npc.wz, zBias: 0, order: seq++, data: npc });
  }

  for (let i = 0; i < worldFx.length; i++) {
    const wf = worldFx[i];
    const pos = camera.worldToScreen(wf.wx ?? 0, wf.wz ?? 0, wf.wy ?? 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 180, 180, 180)) continue;
    drawList.push({ type: 'worldFx', wz: wf.wz ?? 0, zBias: 0, order: seq++, data: wf });
  }

  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    const pos = camera.worldToScreen(m.wx, m.wz, m.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 96, 96, 120)) continue;
    drawList.push({ type: 'monster', wz: m.wz, zBias: 0, order: seq++, data: m });
  }

  if (player) {
    drawList.push({ type: 'player', wz: player.wz, zBias: 0, order: seq++, data: player });
  }

  if (companion && companion.wx !== undefined) {
    const pos = camera.worldToScreen(companion.wx, companion.wz, companion.wy ?? 16);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) {
      drawList.push({ type: 'companion', wz: companion.wz, zBias: 0, order: seq++, data: companion });
    }
  }

  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
    if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 96, 96, 96)) continue;
    drawList.push({ type: 'projectile', wz: pr.wz, zBias: 0, order: seq++, data: pr });
  }

  drawList.sort((a, b) => a.wz - b.wz || a.zBias - b.zBias || a.order - b.order);
}
