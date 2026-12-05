import { createFrame, clearFrame } from '../../../../vendor/pixelfx/src/core/index.js';
import { blitTransitionFrame, drawCompactFloatingText } from '../overlays.js';
import { drawFxEntry } from '../fxEntry.js';
import { applyAmbientTint, drawWeatherOverlay } from '../environment.js';
import { drawKeyPrompt } from '../interactables.js';

export function drawAtmosphereAndPrompt(fc, state, nightFactor, twilightFactor, weather) {
  const { frame, bgSlice, clock, camera, shakeX, shakeY } = fc;
  // 4.2. Day/Night atmospheric lighting + Biome weather particles (no opaque sky rects!)
  applyAmbientTint(bgSlice, frame, nightFactor, twilightFactor);
  drawWeatherOverlay(frame, weather, nightFactor, clock);

  // 4.5. Crisp [E] prompt badge above nearby interactable
  if (state.nearbyInteractable && state.nearbyInteractable.wx !== undefined) {
    drawKeyPrompt(frame, state.nearbyInteractable, camera, shakeX, shakeY, clock);
  }
}

export function drawFloatingTexts(fc, floatingTexts) {
  const { frame, camera, shakeX, shakeY } = fc;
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
}

export function drawOverlayFx(fc, overlayFx) {
  const { frame } = fc;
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
}

export function drawTransitionPass(fc, state, transFrame) {
  const { frame, curFrameW, curFrameH } = fc;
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
  return transFrame;
}
