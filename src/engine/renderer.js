import {
  createFrame,
  clearFrame,
} from '../../vendor/pixelfx/src/core/index.js';
import { FRAME_W, FRAME_H, MIN_FRAME_W, MAX_FRAME_W } from './camera.js';
import { compositeOpaque } from './renderer/composite.js';
import { resolveNightFactor, resolveTwilightFactor } from './renderer/environment.js';
import { drawMinimap } from './renderer/minimap.js';
import { drawBackgroundPass, drawGroundOverlays, drawShadowPass, drawGroundMarkers } from './renderer/passes/groundPass.js';
import { buildDrawList } from './renderer/passes/drawList.js';
import { drawSortedItems } from './renderer/passes/drawItems.js';
import { drawAtmosphereAndPrompt, drawFloatingTexts, drawOverlayFx, drawTransitionPass } from './renderer/passes/postPass.js';

function collectSceneLists(state, scene, arena) {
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
  return { arenaProps, pillars, sceneProps, chests, levers, doors, buttons, npcs, shrines, stashChest, bossShrine, poisonPools, activeEvent, destructibles, pickups, portal, player, companion, monsters, projectiles, worldFx, floatingTexts, overlayFx };
}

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

    const fc = { frame, bgSlice, curFrameW, curFrameH, clock, camera, shakeX, shakeY, inFrustum, drawList, renderedRefs };
    drawBackgroundPass(fc, scene, bgSource, viewX, viewY);
    const L = collectSceneLists(state, scene, arena);

    const nightFactor = resolveNightFactor(state, scene);
    const twilightFactor = resolveTwilightFactor(state, scene);
    const weather = state.weather ?? scene?.weather ?? null;

    drawGroundOverlays(fc, state, scene, L);
    drawShadowPass(fc, L);
    drawGroundMarkers(fc, state, L);
    buildDrawList(fc, L);
    drawSortedItems(fc, state, L);
    drawAtmosphereAndPrompt(fc, state, nightFactor, twilightFactor, weather);
    drawFloatingTexts(fc, L.floatingTexts);
    drawOverlayFx(fc, L.overlayFx);
    transFrame = drawTransitionPass(fc, state, transFrame);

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
