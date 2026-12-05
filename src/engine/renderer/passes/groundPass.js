import { clamp } from '../../../../vendor/pixelfx/src/core/index.js';
import { WORLD_VOID_COL } from '../palette.js';
import { drawFxEntry } from '../fxEntry.js';
import { drawEntityShadow, drawGroundShadow, drawPillarShadow, drawSpriteEntity, isGroundOverlayProp } from '../sprites.js';
import { copyBgSlice, drawTileGridToSlice } from '../environment.js';
import { drawAimCursor, drawPoisonPoolGround, drawTelegraph } from '../groundMarks.js';
import { drawEventBeaconGround, drawGroundRing } from '../interactables.js';

export function renderGroundArray(fc, arr, camera, shakeX, shakeY, clock) {
  const { frame, inFrustum } = fc;
  if (!arr || arr.length === 0) return;
  for (let i = 0; i < arr.length; i++) {
    const ov = arr[i];
    if (!ov || ov.visible === false) continue;
    const pos = camera.worldToScreen(ov.wx ?? 0, ov.wz ?? 0, ov.wy || 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 200, 180, 180)) continue;
    if (ov.spriteId) drawSpriteEntity(frame, ov, sx, sy, clock, null, true);
    if (ov.fx) {
      drawFxEntry(frame, ov, ov.wx ?? 0, ov.wz ?? 0, ov.wy || 0, camera, shakeX, shakeY, 'back');
      drawFxEntry(frame, ov, ov.wx ?? 0, ov.wz ?? 0, ov.wy || 0, camera, shakeX, shakeY, 'front');
    }
  }
}

export function drawBackgroundPass(fc, scene, bgSource, viewX, viewY) {
  const { bgSlice, curFrameW, curFrameH, clock } = fc;
  // 0. Background / Terrain Pass
  if (scene && typeof scene.fillBackground === 'function') {
    scene.fillBackground(bgSlice, viewX, viewY, curFrameW, curFrameH, clock);
  } else if (bgSource?.bgBuffer) {
    copyBgSlice(bgSlice, bgSource, viewX, viewY, curFrameW, curFrameH);
  } else if (scene && (scene.tileGrid || scene.tiles)) {
    drawTileGridToSlice(bgSlice, scene, viewX, viewY, curFrameW, curFrameH);
  } else {
    bgSlice.fill(WORLD_VOID_COL);
  }
}

export function drawGroundOverlays(fc, state, scene, L) {
  const { frame, clock, camera, shakeX, shakeY, inFrustum } = fc;
  const { sceneProps, buttons, poisonPools } = L;
  // 0.5. Flat terrain overlays (water foam, rocks, bridges, dungeon spikes/stairs/decals/buttons, poison pools)
  renderGroundArray(fc, scene?.waterDecor, camera, shakeX, shakeY, clock);
  renderGroundArray(fc, scene?.terrainOverlays, camera, shakeX, shakeY, clock);
  renderGroundArray(fc, scene?.decals, camera, shakeX, shakeY, clock);
  renderGroundArray(fc, state.terrainOverlays, camera, shakeX, shakeY, clock);
  renderGroundArray(fc, state.traps, camera, shakeX, shakeY, clock);
  renderGroundArray(fc, buttons, camera, shakeX, shakeY, clock);

  for (let i = 0; i < poisonPools.length; i++) {
    drawPoisonPoolGround(frame, poisonPools[i], camera, shakeX, shakeY, clock);
  }

  // Also render any scene.props marked as flat ground tiles before shadows/actors
  for (let i = 0; i < sceneProps.length; i++) {
    const pr = sceneProps[i];
    if (!pr || pr.visible === false || !isGroundOverlayProp(pr)) continue;
    const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 200, 180, 180)) continue;
    if (pr.spriteId) drawSpriteEntity(frame, pr, sx, sy, clock, null, true);
    if (pr.fx) {
      drawFxEntry(frame, pr, pr.wx, pr.wz, pr.wy || 0, camera, shakeX, shakeY, 'back');
      drawFxEntry(frame, pr, pr.wx, pr.wz, pr.wy || 0, camera, shakeX, shakeY, 'front');
    }
  }
}

export function drawShadowPass(fc, L) {
  const { frame, camera, shakeX, shakeY, inFrustum, renderedRefs } = fc;
  const { arenaProps, pillars, sceneProps, chests, levers, npcs, shrines, stashChest, bossShrine, destructibles, pickups, portal, player, companion, monsters, projectiles } = L;
  // 1. 2.5D ground shadows (wy = 0)
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    const pos = camera.worldToScreen(p.wx, p.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 60, 80, 100)) continue;
    drawPillarShadow(frame, p, sx, sy);
  }

  for (let i = 0; i < arenaProps.length; i++) {
    const pr = arenaProps[i];
    const pos = camera.worldToScreen(pr.wx, pr.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 80, 80, 80)) continue;
    drawGroundShadow(frame, sx, sy, pr.shadowRx ?? 12, pr.shadowRy ?? 4, 110);
  }

  renderedRefs.clear();
  for (let i = 0; i < sceneProps.length; i++) {
    const pr = sceneProps[i];
    if (!pr || pr.visible === false || isGroundOverlayProp(pr)) continue;
    renderedRefs.add(pr);
    const pos = camera.worldToScreen(pr.wx, pr.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 280, 240, 260)) continue;
    drawEntityShadow(frame, pr, sx, sy, 12, 4, 105);
  }

  for (let i = 0; i < chests.length; i++) {
    const ch = chests[i];
    if (!ch || renderedRefs.has(ch)) continue;
    renderedRefs.add(ch);
    const pos = camera.worldToScreen(ch.wx, ch.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 60, 60, 60)) continue;
    drawEntityShadow(frame, ch, sx, sy, 11, 4, 110);
  }

  for (let i = 0; i < levers.length; i++) {
    const lv = levers[i];
    const pos = camera.worldToScreen(lv.wx, lv.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 50, 50, 50)) continue;
    drawEntityShadow(frame, lv, sx, sy, 8, 3, 100);
  }

  for (let i = 0; i < destructibles.length; i++) {
    const d = destructibles[i];
    const pos = camera.worldToScreen(d.wx, d.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 48, 48, 48)) continue;
    drawGroundShadow(frame, sx, sy, d.radius || 10, 4, 120);
  }

  for (let i = 0; i < pickups.length; i++) {
    const pk = pickups[i];
    const pos = camera.worldToScreen(pk.wx, pk.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 48, 48, 48)) continue;
    const scale = clamp(1 - (pk.wy || 0) / 80, 0.5, 1);
    drawGroundShadow(frame, sx, sy, 7 * scale, 3 * scale, 95);
  }

  if (portal) {
    const pos = camera.worldToScreen(portal.wx, portal.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (inFrustum(sx, sy, 90, 90, 90)) {
      drawGroundShadow(frame, sx, sy, 20, 6, 110);
    }
  }

  if (stashChest && stashChest.wx !== undefined && !renderedRefs.has(stashChest)) {
    renderedRefs.add(stashChest);
    const pos = camera.worldToScreen(stashChest.wx, stashChest.wz, 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) {
      drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 12, 4, 115);
    }
  }

  if (bossShrine && bossShrine.wx !== undefined && !renderedRefs.has(bossShrine)) {
    renderedRefs.add(bossShrine);
    const pos = camera.worldToScreen(bossShrine.wx, bossShrine.wz, 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 80, 80, 80)) {
      drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 14, 5, 120);
    }
  }

  for (let i = 0; i < shrines.length; i++) {
    const sh = shrines[i];
    if (!sh || renderedRefs.has(sh)) continue;
    renderedRefs.add(sh);
    const pos = camera.worldToScreen(sh.wx, sh.wz, 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 80, 80, 80)) {
      drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 14, 5, 120);
    }
  }

  if (player) {
    const pos = camera.worldToScreen(player.wx, player.wz, 0);
    const scale = clamp(1 - (player.wy || 0) / 120, 0.45, 1);
    drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 10 * scale, 4 * scale, Math.round(125 * scale));
  }

  if (companion && companion.wx !== undefined) {
    const pos = camera.worldToScreen(companion.wx, companion.wz, 0);
    if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 50, 50, 50)) {
      drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 6, 2.5, 85);
    }
  }

  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    const pos = camera.worldToScreen(m.wx, m.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 70, 70, 90)) continue;
    const scale = clamp(1 - (m.wy || 0) / 120, 0.45, 1);
    const rx = m.targetObj ? 11 : m.kind === 'skull' ? 8 : 10;
    const ry = m.targetObj ? 4 : m.kind === 'skull' ? 3 : 4;
    drawGroundShadow(frame, sx, sy, rx * scale, ry * scale, Math.round(115 * scale));
  }

  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const pos = camera.worldToScreen(npc.wx, npc.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 70, 70, 90)) continue;
    drawGroundShadow(frame, sx, sy, 10, 4, 120);
  }

  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    const pos = camera.worldToScreen(pr.wx, pr.wz, 0);
    const sx = pos.sx + shakeX;
    const sy = pos.sy + shakeY;
    if (!inFrustum(sx, sy, 70, 70, 70)) continue;
    const scale = clamp(1 - (pr.wy || 0) / 120, 0.4, 1);
    const rx = (pr.shadowRadius ?? Math.max(4, (pr.radius ?? 6) * 0.85)) * scale;
    const ry = Math.max(2, rx * 0.42);
    drawGroundShadow(frame, sx, sy, rx, ry, Math.round(95 * scale));
  }
}

export function drawGroundMarkers(fc, state, L) {
  const { frame, clock, camera, shakeX, shakeY } = fc;
  const { activeEvent, player, monsters } = L;
  // 1.5. Active World Event beacon & Nearby interactable pulsing ground ring
  if (activeEvent && !activeEvent.completed) {
    drawEventBeaconGround(frame, activeEvent, camera, shakeX, shakeY, clock);
  }

  if (state.nearbyInteractable && state.nearbyInteractable.wx !== undefined) {
    drawGroundRing(frame, state.nearbyInteractable, camera, shakeX, shakeY, clock);
  }

  // 2. Ground attack telegraphs & Aim reticle (before actors)
  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    if (m.telegraph) drawTelegraph(frame, m.telegraph, m, camera, shakeX, shakeY);
  }

  if (state.aimCursor) {
    drawAimCursor(frame, state.aimCursor, player, camera, shakeX, shakeY, clock);
  }
}
