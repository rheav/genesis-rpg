// DOM/window side of boot(): viewport size, fullscreen, the handlers of the window listeners and their removal.
// boot() still registers each listener at its original position: listener order decides how Escape is handled.
// hud is read as app.hud when an event fires (it is created after this factory).
export function createPlatform(app) {
  const { S, stageEl, camera, renderer, audio, gamepad } = app;

  function syncViewportSize() {
    const rect = stageEl.getBoundingClientRect();
    const vw = Math.max(1, Math.round(rect.width || window.innerWidth || 1280));
    const vh = Math.max(1, Math.round(rect.height || window.innerHeight || 720));
    const { frameW, frameH } = renderer.resize(vw, vh);
    camera.setFrameSize(frameW, frameH);
    camera.snap(S.player.wx, S.player.wz);
  }

  function toggleFullscreen() {
    audio.unlock();
    try {
      if (!document.fullscreenElement) {
        const target = stageEl.requestFullscreen ? stageEl : document.documentElement;
        target.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore fullscreen rejection in headless/unsupported contexts
    }
  }

  // Responsive viewport resize & fullscreen listeners
  let resizeObserver = null;
  function observeStage() {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncViewportSize());
      resizeObserver.observe(stageEl);
    }
  }
  const onResize = () => syncViewportSize();
  const onFullscreenChange = () => {
    syncViewportSize();
    app.hud.setFullscreenState(Boolean(document.fullscreenElement));
  };
  const onGamepadChange = () => {
    app.hud.setGamepadStatus(gamepad.getStatus());
  };

  // Unlock WebAudio on the first user gesture anywhere in the viewport
  const unlockOnce = () => audio.unlock();

  function dispose() {
    resizeObserver?.disconnect();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    window.removeEventListener('gamepadconnected', onGamepadChange);
    window.removeEventListener('gamepaddisconnected', onGamepadChange);
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  }

  return { syncViewportSize, toggleFullscreen, observeStage, onResize, onFullscreenChange, onGamepadChange, unlockOnce, dispose };
}
