import {
  createFrame,
  clearFrame,
  STAND,
  clamp,
} from '../../vendor/pixelfx/src/core/index.js';
import { FRAME_W, FRAME_H, MIN_FRAME_W, MAX_FRAME_W } from './camera.js';
import { ORGANIC_HERO_IDS } from './organicSprites.js';
import { compositeOpaque } from './renderer/composite.js';
import { ENRAGE_RIM, HP_FILL, HP_HI, NPC_PALETTES, WORLD_VOID_COL } from './renderer/palette.js';
import { addGlow } from './renderer/pixel.js';
import { blitTransitionFrame, drawCompactFloatingText, drawMonsterBars, drawTinyBar, shouldDrawMonsterBar } from './renderer/overlays.js';
import { drawFxEntry, drawFxGroup } from './renderer/fxEntry.js';
import { drawEntityShadow, drawGroundShadow, drawPillarShadow, drawSpriteEntity, isGroundOverlayProp } from './renderer/sprites.js';
import { applyAmbientTint, copyBgSlice, drawTileGridToSlice, drawWeatherOverlay, resolveNightFactor, resolveTwilightFactor } from './renderer/environment.js';
import { drawMinimap } from './renderer/minimap.js';
import { drawAimCursor, drawPoisonPoolGround, drawSprintTrail, drawTelegraph } from './renderer/groundMarks.js';
import { drawEventBeaconColumn, drawEventBeaconGround, drawGroundRing, drawKeyPrompt, drawNpcBadge, drawSpecialPickup } from './renderer/interactables.js';
import { drawBossRushShrine, drawDestructible, drawPillar, drawStashOverlay } from './renderer/worldObjects.js';
import { drawCompanion } from './renderer/companion.js';
import { blitPosed } from './renderer/posedSprite.js';

export function createRenderer(canvas) {
  let latestMinimapGuide = null;
  let curFrameW = FRAME_W;
  let curFrameH = FRAME_H;
  canvas.width = curFrameW;
  canvas.height = curFrameH;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;

  let frame = createFrame(curFrameW, curFrameH, 0, 0);
  let bgSlice = new Uint32Array(curFrameW * curFrameH);
  let imageData = ctx.createImageData(curFrameW, curFrameH);
  let transFrame = null;
  const drawList = [];
  const renderedRefs = new Set();

  function inFrustum(sx, sy, padX = 280, padTop = 240, padBottom = 260) {
    return sx >= -padX && sx <= curFrameW + padX && sy >= -padTop && sy <= curFrameH + padBottom;
  }

  function resize(viewW, viewH) {
    const vw = Math.max(1, Number(viewW) || FRAME_W);
    const vh = Math.max(1, Number(viewH) || FRAME_H);
    const nextW = Math.max(
      MIN_FRAME_W,
      Math.min(MAX_FRAME_W, Math.round(FRAME_H * (vw / vh)) & ~1)
    );
    if (nextW !== curFrameW) {
      curFrameW = nextW;
      canvas.width = curFrameW;
      canvas.height = curFrameH;
      if (ctx) ctx.imageSmoothingEnabled = false;
      frame = createFrame(curFrameW, curFrameH, 0, 0);
      bgSlice = new Uint32Array(curFrameW * curFrameH);
      imageData = ctx.createImageData(curFrameW, curFrameH);
    }
    return { frameW: curFrameW, frameH: curFrameH };
  }

  function renderGroundArray(arr, camera, shakeX, shakeY, clock) {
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

  function render(state = {}, camera, arena, opts = {}) {
    const clock = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    clearFrame(frame);
    frame.ox = 0;
    frame.oy = 0;
    const minimapGuide = opts?.minimapGuide ?? state.minimapGuide ?? null;
    latestMinimapGuide = minimapGuide;

    const camX = Math.round(camera.x || 0);
    const camY = Math.round(camera.y || 0);
    const shakeX = Math.round(camera.shakeX || 0);
    const shakeY = Math.round(camera.shakeY || 0);
    const viewX = camX - shakeX;
    const viewY = camY - shakeY;

    const scene = state.scene || (arena && typeof arena.fillBackground === 'function' ? arena : null);
    const bgSource = state.scene || arena;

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

    const arenaProps = arena && arena !== scene ? arena.props || [] : [];
    const pillars = (scene?.pillars && !scene.fillBackground ? scene.pillars : arena?.pillars) || [];
    const sceneProps = scene?.props || [];
    const chests = state.chests || scene?.chests || [];
    const levers = state.levers || scene?.levers || [];
    const doors = state.doors || scene?.doors || [];
    const buttons = state.buttons || scene?.buttons || [];
    const npcs = state.npcs || scene?.npcs || [];
    const shrines = state.shrines || scene?.shrines || [];
    const stashChest = state.stash || scene?.stash || null;
    const bossShrine = state.bossShrine || scene?.bossShrine || null;
    const poisonPools = state.poisonPools || scene?.poisonPools || [];
    const activeEvent = state.activeEvent || scene?.activeEvent || null;
    const destructibles = state.destructibles || [];
    const pickups = state.pickups || [];
    const portal = state.portal && state.portal.active !== false ? state.portal : null;
    const player = state.player || null;
    const companion = player?.companion || state.companion || null;
    const monsters = state.monsters || [];
    const projectiles = state.projectiles || [];
    const worldFx = state.worldFx || [];
    const floatingTexts = state.floatingTexts || [];
    const overlayFx = state.overlayFx || [];

    const nightFactor = resolveNightFactor(state, scene);
    const twilightFactor = resolveTwilightFactor(state, scene);
    const weather = state.weather ?? scene?.weather ?? null;

    // 0.5. Flat terrain overlays (water foam, rocks, bridges, dungeon spikes/stairs/decals/buttons, poison pools)
    renderGroundArray(scene?.waterDecor, camera, shakeX, shakeY, clock);
    renderGroundArray(scene?.terrainOverlays, camera, shakeX, shakeY, clock);
    renderGroundArray(scene?.decals, camera, shakeX, shakeY, clock);
    renderGroundArray(state.terrainOverlays, camera, shakeX, shakeY, clock);
    renderGroundArray(state.traps, camera, shakeX, shakeY, clock);
    renderGroundArray(buttons, camera, shakeX, shakeY, clock);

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

    // 4. Render sorted items: fx back -> sprite/body/pillar/target/destructible -> fx front -> HP/Posture bars
    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i];
      const d = item.data;

      if (item.type === 'prop') {
        drawFxEntry(frame, d, d.wx, d.wz, d.wy || 0, camera, shakeX, shakeY, 'back');
        drawFxEntry(frame, d, d.wx, d.wz, d.wy || 0, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'sceneProp') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const isStash = d.kind === 'stash' || d.id === 'bh_stash';
        const isShrine = d.kind === 'boss_shrine' || d.id === 'sc_boss_rush' || d.id === 'bh_boss_shrine' || d.id === 'boss_shrine';
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (d.fxList) drawFxGroup(frame, d.fxList, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (isStash) {
          drawSpriteEntity(frame, d, sx, sy, clock, 'dungeon_chest_treasure');
          drawStashOverlay(frame, d, sx, sy, clock);
        } else if (isShrine) {
          if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
          drawBossRushShrine(frame, d, sx, sy, clock);
        } else if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
        }
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        if (d.fxList) drawFxGroup(frame, d.fxList, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'pillar') {
        const pos = camera.worldToScreen(d.wx, d.wz, 0);
        if (d.spriteId) {
          drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
        } else {
          drawPillar(frame, d, pos.sx + shakeX, pos.sy + shakeY);
        }
      } else if (item.type === 'door') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock, 'dungeon_door_closed');
        if (d.fx) {
          drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      } else if (item.type === 'chest' || item.type === 'stash') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const isStash = item.type === 'stash' || d.kind === 'stash' || d.id === 'bh_stash';
        const defId = isStash
          ? 'dungeon_chest_treasure'
          : d.mimic
            ? 'dungeon_chest_mimic'
            : d.empty
              ? 'dungeon_chest_empty'
              : 'dungeon_chest_treasure';
        drawSpriteEntity(frame, d, sx, sy, clock, defId);
        if (isStash) drawStashOverlay(frame, d, sx, sy, clock);
        if (d.fx) {
          drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      } else if (item.type === 'bossShrine') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
        drawBossRushShrine(frame, d, sx, sy, clock);
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'lever') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock, 'dungeon_lever');
      } else if (item.type === 'destructible') {
        const pos = camera.worldToScreen(d.wx, d.wz, 0);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
          if (d.hp > 0 && d.maxHp > 0 && d.hp < d.maxHp) {
            drawTinyBar(frame, sx, sy - 25, d.hp, d.maxHp, HP_FILL, HP_HI);
          }
        } else {
          drawDestructible(frame, d, sx, sy, clock);
        }
      } else if (item.type === 'pickup') {
        const wy = d.wy || 0;
        const bob = (d.spriteId || d.kind === 'gear' || d.kind === 'core') && wy <= 0.5
          ? Math.round(Math.sin(clock * 5 + (d.wx || 0) * 0.2) * 1.5)
          : 0;
        const pos = camera.worldToScreen(d.wx ?? 0, d.wz ?? 0, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY + bob;
        const hasBase = Boolean(d.fx || d.spriteId);
        if (d.fx) drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'back');
        if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
        if (d.kind === 'gear' || d.kind === 'core') drawSpecialPickup(frame, d, sx, sy, clock, hasBase);
        if (d.fx) drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'portal' || item.type === 'worldFx') {
        const wy = d.wy ?? 0;
        const pos = camera.worldToScreen(d.wx ?? 0, d.wz ?? 0, wy);
        drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'back');
        if (d.spriteId) drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
        drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'eventBeacon') {
        const pos = camera.worldToScreen(d.wx, d.wz, 0);
        drawEventBeaconColumn(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
      } else if (item.type === 'companion') {
        const hover = Math.sin(clock * 4.5 + (d.wx || 0) * 0.05) * 2.5;
        const wy = (d.wy ?? 16) + hover;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const fxList = d.fxList || [];
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }
        drawCompanion(frame, d, player, sx, sy, clock);
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      } else if (item.type === 'npc') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const role =
          d.role ||
          (d.id?.includes('blacksmith') ? 'blacksmith' : d.id?.includes('alchemist') ? 'alchemist' : 'commander');
        const attach = d.attachment || `npc_${role}`;
        const pal = d.paletteMap || NPC_PALETTES[role] || NPC_PALETTES.commander;
        const npcPose = d.pose || { ...STAND, dy: Math.sin(clock * 2.4 + (d.wx || 0) * 0.05) * 0.6 };

        blitPosed(frame, npcPose, sx, sy, {
          face: d.face ?? 1,
          yaw: d.yaw,
          paletteMap: pal,
          attachment: attach,
          clock,
        });

        const near = state.nearbyInteractable;
        const isNearNpc = Boolean(
          near && (near === d || near.ref === d || (near.npcId && near.npcId === d.id))
        );
        drawNpcBadge(frame, d, sx, sy, clock, isNearNpc);
      } else if (item.type === 'player') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const fxList = d.fxList || [];

        if (d.sprinting) {
          drawSprintTrail(frame, d, camera, shakeX, shakeY, clock);
        }

        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }

        if (Array.isArray(d.ghosts) && d.ghosts.length > 0) {
          for (let gIdx = 0; gIdx < d.ghosts.length; gIdx++) {
            const g = d.ghosts[gIdx];
            if (!g?.pose) continue;
            let gsx = sx;
            let gsy = sy;
            if (g.wx !== undefined) {
              const gPos = camera.worldToScreen(g.wx, g.wz ?? d.wz, g.wy ?? wy);
              gsx = gPos.sx + shakeX;
              gsy = gPos.sy + shakeY;
            }
            blitPosed(frame, g.pose, gsx, gsy, {
              heroId: d.id || d.attachment,
              attachment: d.attachment,
              visualStyle: g.visualStyle ?? d.visualStyle,
              animMode: g.animMode ?? d.animMode ?? 'attack',
              weaponStance: g.weaponStance ?? d.weaponStance,
              face: g.face ?? d.face,
              yaw: g.yaw ?? d.yaw,
              ghost: true,
              ghostAlpha: g.alpha ?? 0.45,
              ghostColor: g.tint ?? g.color,
              clock,
            });
          }
        }

        if (d.pose || ORGANIC_HERO_IDS.has(d.id || d.attachment)) {
          blitPosed(frame, d.pose, sx, sy, {
            heroId: d.id || d.attachment,
            visualStyle: d.visualStyle,
            animMode: d.animMode,
            rarity: d.rarity,
            face: d.face,
            yaw: d.yaw,
            paletteMap: d.paletteMap,
            skin: d.skin,
            skinAlpha: d.skinAlpha,
            alpha: d.alpha,
            attachment: d.attachment,
            weaponStance: d.weaponStance,
            defending: d.defending,
            gearVisuals: d.gearVisuals,
            clock,
          });
        } else if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
        }

        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'monster') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const fxList = d.fxList || [];

        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }

        if (d.targetObj) {
          d.targetObj.draw(frame.color, frame.w, frame.h, sx, sy, (d.face ?? 1) < 0);
        } else if (d.pose) {
          blitPosed(frame, d.pose, sx, sy, {
            face: d.face,
            yaw: d.yaw,
            paletteMap: d.paletteMap,
            skin: d.skin,
            skinAlpha: d.skinAlpha,
            alpha: d.alpha,
            attachment: d.weaponType,
            weaponStance: d.weaponStance,
            defending: d.defending,
            enraged: Boolean(d.enraged),
            clock,
          });
        } else if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
          if (d.enraged) addGlow(frame, sx, sy - 20, 22, ENRAGE_RIM, 0.35 + 0.15 * Math.sin(clock * 9));
        } else if (d.enraged) {
          addGlow(frame, sx, sy - 22, 24, ENRAGE_RIM, 0.35 + 0.15 * Math.sin(clock * 9));
        }

        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');

        if (d.targetObj) {
          d.targetObj.drawStraw(frame.color, frame.w, frame.h, sx, sy, (d.face ?? 1) < 0);
        }

        if (shouldDrawMonsterBar(d, player)) {
          drawMonsterBars(frame, sx, sy, d, clock);
        }
      } else if (item.type === 'projectile') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const fxList = d.fxList || [];
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }
        if (d.spriteId) drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      }
    }

    // 4.2. Day/Night atmospheric lighting + Biome weather particles (no opaque sky rects!)
    applyAmbientTint(bgSlice, frame, nightFactor, twilightFactor);
    drawWeatherOverlay(frame, weather, nightFactor, clock);

    // 4.5. Crisp [E] prompt badge above nearby interactable
    if (state.nearbyInteractable && state.nearbyInteractable.wx !== undefined) {
      drawKeyPrompt(frame, state.nearbyInteractable, camera, shakeX, shakeY, clock);
    }

    // 5. Floating combat text on top of everything
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      if (!ft) continue;
      if (ft.text != null) {
        drawCompactFloatingText(frame, ft, camera, shakeX, shakeY);
      } else {
        drawFxEntry(frame, ft, ft.wx ?? 0, ft.wz ?? 0, ft.wy ?? 0, camera, shakeX, shakeY, undefined);
      }
    }

    // 6. Screen-space overlay FX (e.g. level-up / combo banners)
    for (let i = 0; i < overlayFx.length; i++) {
      const ov = overlayFx[i];
      const fx = ov?.fx ?? ov;
      if (!fx || typeof fx.draw !== 'function') continue;
      frame.ox = -Math.round(ov.sx ?? ov.x ?? 0);
      frame.oy = -Math.round(ov.sy ?? ov.y ?? 0);
      fx.draw(frame);
      frame.ox = 0;
      frame.oy = 0;
    }

    // 7. Full-screen PixelFX transition (upscaling 320x180 transitions/* cleanly to curFrameW x FRAME_H)
    if (state.transitionFx) {
      const tFx = state.transitionFx.fx ?? state.transitionFx;
      if (tFx && typeof tFx.draw === 'function') {
        const tw = tFx.meta?.size?.[0];
        const th = tFx.meta?.size?.[1];
        if (tw && th && (tw !== curFrameW || th !== curFrameH)) {
          if (!transFrame || transFrame.w !== tw || transFrame.h !== th) {
            transFrame = createFrame(tw, th, 0, 0);
          } else {
            clearFrame(transFrame);
            transFrame.ox = 0;
            transFrame.oy = 0;
          }
          tFx.draw(transFrame);
          blitTransitionFrame(frame, transFrame);
        } else {
          frame.ox = 0;
          frame.oy = 0;
          tFx.draw(frame);
        }
      }
    }

    const lightK = 0.45 + nightFactor * 0.2;
    compositeOpaque(frame, imageData.data, bgSlice, lightK);
    ctx.putImageData(imageData, 0, 0);

    const mmCanvas = opts?.minimapCanvas ?? state.minimapCanvas ?? null;
    const mmData = opts?.minimapData ?? state.minimapData ?? null;
    if (mmCanvas && mmData) {
      drawMinimap(mmCanvas, mmData, { ...opts, minimapGuide });
    }
  }

  return {
    get frameW() {
      return curFrameW;
    },
    get frameH() {
      return curFrameH;
    },
    resize,
    render,
    drawMinimap(targetCanvas, minimapData, drawOpts = {}) {
      const guide = drawOpts?.minimapGuide !== undefined ? drawOpts.minimapGuide : latestMinimapGuide;
      drawMinimap(targetCanvas, minimapData, { ...drawOpts, minimapGuide: guide });
    },
  };
}

export { drawMinimap } from './renderer/minimap.js';
export { blitPosed } from './renderer/posedSprite.js';
