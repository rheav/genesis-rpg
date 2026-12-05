import { focusDialog, releaseDialogFocus } from '../../dialog-focus.js';
import { setText, setAttr } from '../../dom-set.js';

// Pause menu: open/close/isOpen and its buttons (close, backdrop, fullscreen, mute, respawn, switch hero).
export function createMenuPanel({ dom, callbacks, listen, hideTitle, hideSelect, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal }) {
  function openMenu(notify = true) {
    hideTitle();
    hideSelect();
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    const wasOpen = Boolean(dom.menuOverlay?.classList.contains('is-open'));
    if (dom.menuOverlay) {
      dom.menuOverlay.classList.add('is-open');
      dom.menuOverlay.setAttribute('aria-hidden', 'false');
      focusDialog(dom.menuOverlay);
    }
    if (notify && !wasOpen) {
      callbacks.onOpenMenu?.(true);
    }
  }

  function closeMenu(notify = true) {
    const wasOpen = Boolean(dom.menuOverlay?.classList.contains('is-open'));
    if (dom.menuOverlay) {
      releaseDialogFocus(dom.menuOverlay);
      dom.menuOverlay.classList.remove('is-open');
      dom.menuOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onOpenMenu?.(false);
      callbacks.onCloseMenu?.();
    }
  }

  function isMenuOpen() {
    return Boolean(dom.menuOverlay?.classList.contains('is-open'));
  }

  if (dom.btnMenu) {
    listen(dom.btnMenu, 'click', () => {
      dom.btnMenu.blur();
      // main decides: a refused open (scene transition, title, select) must not leave the overlay up
      callbacks.onOpenMenu?.(!isMenuOpen());
    });
  }

  if (dom.btnMenuClose) {
    listen(dom.btnMenuClose, 'click', () => {
      dom.btnMenuClose.blur();
      closeMenu(true);
    });
  }

  if (dom.menuOverlay) {
    const swallowMenuPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.menuOverlay, 'pointerdown', swallowMenuPointer);
    listen(dom.menuOverlay, 'mousedown', swallowMenuPointer);
    listen(dom.menuOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.menuOverlay) {
        closeMenu(true);
      }
    });
  }

  listen(dom.btnFullscreen, 'click', () => {
    dom.btnFullscreen.blur();
    callbacks.onToggleFullscreen?.();
  });

  listen(dom.btnMute, 'click', () => {
    dom.btnMute.blur();
    callbacks.onToggleMute?.();
  });

  listen(dom.btnRespawn, 'click', () => {
    dom.btnRespawn.blur();
    closeMenu(true);
    callbacks.onRespawnWave?.();
  });

  listen(dom.btnSwitchHero, 'click', () => {
    dom.btnSwitchHero.blur();
    // Back to play first, so a refused switch (combat, fallen) leaves the game running, not a hidden menu
    closeMenu(true);
    callbacks.onOpenSelect?.();
  });

  return { openMenu, closeMenu, isMenuOpen };
}

// Mute button label/state from the frame snapshot (called by updateState).
export function syncMuteButton(dom, cache, snapshot) {
  if (dom.btnMute && snapshot.muted !== undefined) {
    const muted = Boolean(snapshot.muted);
    if (muted !== cache.muted) {
      cache.muted = muted;
      setText(dom.btnMute, muted ? 'Áudio SFX: MUDO' : 'Áudio SFX: ON');
      dom.btnMute.classList.toggle('is-muted', muted);
      setAttr(dom.btnMute, 'aria-pressed', muted ? 'true' : 'false');
    }
  }
}
