export const FRAME_W = 800;
export const FRAME_H = 450;
export const HORIZON_Y = 124;
export const Z_SCALE = 0.68;
export const MIN_FRAME_W = 640;
export const MAX_FRAME_W = 1120;
export const OPEN_WORLD_WIDTH = 3072;
export const OPEN_WORLD_HEIGHT = 2304;

function clampRange(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Create a 2D/2.5D camera supporting both open-world/dungeon full XY scrolling
 * (`zScale = 1.0, horizonY = 0`) and legacy 2.5D arena projection (`HORIZON_Y = 124, Z_SCALE = 0.68`).
 */
export function createCamera(
  worldWidthOrOpts = OPEN_WORLD_WIDTH,
  initialFrameW = FRAME_W,
  worldHeight,
  initialFrameH = FRAME_H
) {
  let worldW = OPEN_WORLD_WIDTH;
  let worldH = OPEN_WORLD_HEIGHT;
  let frameW = FRAME_W;
  let frameH = FRAME_H;
  let curZScale = 1.0;
  let curHorizonY = 0;

  if (worldWidthOrOpts && typeof worldWidthOrOpts === 'object') {
    const o = worldWidthOrOpts;
    worldW = Math.max(1, Number(o.worldWidth) || OPEN_WORLD_WIDTH);
    worldH = Math.max(1, Number(o.worldHeight) || OPEN_WORLD_HEIGHT);
    frameW = clampRange(Math.round(o.frameW || FRAME_W), MIN_FRAME_W, MAX_FRAME_W);
    frameH = Math.max(1, Math.round(o.frameH || FRAME_H));
    curZScale = o.zScale > 0 ? o.zScale : 1.0;
    curHorizonY = Number.isFinite(o.horizonY) ? o.horizonY : 0;
  } else {
    worldW = Math.max(1, Number(worldWidthOrOpts) || OPEN_WORLD_WIDTH);
    frameW = clampRange(Math.round(initialFrameW || FRAME_W), MIN_FRAME_W, MAX_FRAME_W);
    frameH = Math.max(1, Math.round(initialFrameH || FRAME_H));

    // Legacy 1/2-arg calls like createCamera(1440) keep horizon/z-scale compatibility
    // until setWorldSize(w, h, zScale) switches to a full 2D scrolling map.
    if (worldHeight === undefined && worldW <= 1600) {
      curZScale = Z_SCALE;
      curHorizonY = HORIZON_Y;
      worldH = Math.floor((frameH - curHorizonY) / curZScale);
    } else {
      curZScale = 1.0;
      curHorizonY = 0;
      worldH = Math.max(1, Number(worldHeight) || OPEN_WORLD_HEIGHT);
    }
  }

  const shakes = [];
  let clock = 0;

  function maxX() {
    return Math.max(0, worldW - frameW);
  }

  function maxY() {
    return Math.max(0, worldH * curZScale + curHorizonY - frameH);
  }

  function recomputeShake() {
    let peak = 0;
    for (let i = 0; i < shakes.length; i++) {
      const s = shakes[i];
      const rem = s.amp * Math.max(0, 1 - s.t / s.dur);
      if (rem > peak) peak = rem;
    }
    if (peak > 0.05) {
      const clamped = Math.min(10, peak);
      const f = Math.floor(clock * 60);
      cam.shakeX = Math.round(Math.sin(f * 2.4 + 0.5) * clamped);
      cam.shakeY = Math.round(Math.cos(f * 3.7 + 0.3) * clamped * 0.7);
    } else {
      cam.shakeX = 0;
      cam.shakeY = 0;
    }
  }

  const cam = {
    x: maxX() * 0.5,
    y: maxY() * 0.5,
    shakeX: 0,
    shakeY: 0,

    get frameW() {
      return frameW;
    },
    get frameH() {
      return frameH;
    },
    get worldWidth() {
      return worldW;
    },
    get worldHeight() {
      return worldH;
    },
    get zScale() {
      return curZScale;
    },
    get horizonY() {
      return curHorizonY;
    },

    setFrameWidth(fw) {
      const prevW = frameW;
      const nextW = clampRange(Math.round(fw || FRAME_W), MIN_FRAME_W, MAX_FRAME_W);
      if (nextW === prevW) return frameW;
      const centerX = cam.x + prevW * 0.5;
      frameW = nextW;
      cam.x = clampRange(centerX - frameW * 0.5, 0, maxX());
      return frameW;
    },

    setFrameSize(fw, fh = FRAME_H) {
      const prevH = frameH;
      const centerY = cam.y + prevH * 0.5;
      frameH = Math.max(1, Math.round(fh || FRAME_H));
      cam.setFrameWidth(fw);
      cam.y = clampRange(centerY - frameH * 0.5, 0, maxY());
      return { frameW, frameH };
    },

    setWorldSize(w, h, zScale = 1.0, horizonY = 0) {
      worldW = Math.max(1, Number(w) || OPEN_WORLD_WIDTH);
      worldH = Math.max(1, Number(h) || OPEN_WORLD_HEIGHT);
      curZScale = zScale > 0 ? zScale : 1.0;
      curHorizonY = Number.isFinite(horizonY) ? horizonY : 0;
      cam.x = clampRange(cam.x, 0, maxX());
      cam.y = clampRange(cam.y, 0, maxY());
      return { worldWidth: worldW, worldHeight: worldH, zScale: curZScale, horizonY: curHorizonY };
    },

    follow(wx, wz, dt) {
      const targetX = clampRange(wx - frameW * 0.5, 0, maxX());
      const targetY = clampRange(curHorizonY + wz * curZScale - frameH * 0.5, 0, maxY());
      if (dt === undefined || dt === null) {
        cam.x = targetX;
        cam.y = targetY;
        return;
      }
      const step = Math.min(Math.max(dt, 0), 0.1);
      const alpha = 1 - Math.exp(-9 * step);
      cam.x += (targetX - cam.x) * alpha;
      cam.y += (targetY - cam.y) * alpha;
      if (Math.abs(targetX - cam.x) < 0.05) cam.x = targetX;
      if (Math.abs(targetY - cam.y) < 0.05) cam.y = targetY;
    },

    snap(wx, wz) {
      cam.follow(wx, wz);
    },

    addShake(amp, dur) {
      if (!amp || !dur || amp <= 0 || dur <= 0) return;
      shakes.push({ amp, dur, t: 0 });
      recomputeShake();
    },

    update(dt) {
      if (!dt || dt <= 0) return;
      clock += dt;
      for (let i = shakes.length - 1; i >= 0; i--) {
        const s = shakes[i];
        s.t += dt;
        if (s.t >= s.dur) shakes.splice(i, 1);
      }
      recomputeShake();
    },

    worldToScreen(wx, wz, wy = 0) {
      return {
        sx: Math.round(wx - cam.x),
        sy: Math.round(curHorizonY + wz * curZScale - cam.y - wy),
      };
    },

    screenToWorld(sx, sy) {
      return {
        wx: sx + cam.x,
        wz: (sy - curHorizonY + cam.y) / curZScale,
      };
    },
  };

  return cam;
}
