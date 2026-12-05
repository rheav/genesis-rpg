import { computeCollectionSig, renderStashGridHtml } from '../itemMarkup.js';

// Stash modal: bag/vault state, render with diff (cache.stashSig), open/close, store and take buttons.
export function createStashPanel({ dom, cache, callbacks, listen, shared, hideTitle, hideSelect, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal }) {
  let lastStashState = null;
  let activeStashBag = [];
  let activeStashVault = [];

  function renderStashContents(stashState, force = true) {
    const state = stashState && typeof stashState === 'object' ? stashState : {};
    lastStashState = state;
    const sig = computeCollectionSig({
      gold: state.gold,
      cores: state.crystalCores ?? state.cores,
      backpack: state.backpack ?? state.bag,
      stash: state.stash ?? state.vault ?? state.items,
    });
    if (!force && sig === cache.stashSig) return false;
    cache.stashSig = sig;
    const bagCap = Math.max(16, Number(state.bagCapacity ?? state.backpackCapacity) || 16);
    const vaultCap = Math.max(24, Number(state.stashCapacity ?? state.vaultCapacity) || 24);
    const rawBag = Array.isArray(state.backpack)
      ? state.backpack
      : Array.isArray(state.bag)
        ? state.bag
        : Array.isArray(shared.lastInvState?.backpack)
          ? shared.lastInvState.backpack
          : [];
    const rawVault = Array.isArray(state.stash)
      ? state.stash
      : Array.isArray(state.vault)
        ? state.vault
        : Array.isArray(state.items)
          ? state.items
          : [];
    activeStashBag = rawBag.slice(0, bagCap);
    activeStashVault = rawVault.slice(0, vaultCap);

    const bagCount = activeStashBag.filter(Boolean).length;
    const vaultCount = activeStashVault.filter(Boolean).length;

    if (dom.stashGoldValue && state.gold != null) {
      dom.stashGoldValue.textContent = String(Math.max(0, Math.round(Number(state.gold) || 0)));
    }
    if (dom.stashCoresValue && (state.crystalCores != null || state.cores != null)) {
      dom.stashCoresValue.textContent = String(
        Math.max(0, Math.round(Number(state.crystalCores ?? state.cores) || 0))
      );
    }
    if (dom.stashBagCount) {
      dom.stashBagCount.textContent = `${bagCount} / ${bagCap}`;
    }
    if (dom.stashVaultCount) {
      dom.stashVaultCount.textContent = `${vaultCount} / ${vaultCap}`;
    }
    if (dom.stashBagGrid) {
      dom.stashBagGrid.innerHTML = renderStashGridHtml(activeStashBag, 'store', vaultCount >= vaultCap, bagCap);
    }
    if (dom.stashVaultGrid) {
      dom.stashVaultGrid.innerHTML = renderStashGridHtml(activeStashVault, 'take', bagCount >= bagCap, vaultCap);
    }
  }

  function openStashModal(stashState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);

    renderStashContents(stashState || lastStashState || {});
    if (dom.stashOverlay) {
      dom.stashOverlay.classList.add('is-open');
      dom.stashOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeStashModal(notify = false) {
    const wasOpen = Boolean(dom.stashOverlay?.classList.contains('is-open'));
    if (dom.stashOverlay) {
      dom.stashOverlay.classList.remove('is-open');
      dom.stashOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onCloseStash?.();
    }
  }

  if (dom.btnStashClose) {
    listen(dom.btnStashClose, 'click', () => {
      dom.btnStashClose.blur();
      closeStashModal(true);
    });
  }

  if (dom.stashOverlay) {
    const swallowStashPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.stashOverlay, 'pointerdown', swallowStashPointer);
    listen(dom.stashOverlay, 'mousedown', swallowStashPointer);
    listen(dom.stashOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.stashOverlay) {
        closeStashModal(true);
        return;
      }
      const actionBtn = e.target.closest?.('[data-stash-action]');
      if (!actionBtn || actionBtn.disabled) return;
      actionBtn.blur();
      const idx = Number(actionBtn.dataset.itemIndex);
      if (!Number.isInteger(idx) || idx < 0) return;
      const mode = actionBtn.dataset.stashAction;
      let nextState = null;
      if (mode === 'store') {
        nextState = callbacks.onStashStore?.(idx, activeStashBag[idx]);
      } else if (mode === 'take') {
        nextState = callbacks.onStashTake?.(idx, activeStashVault[idx]);
      }
      if (nextState && typeof nextState === 'object' && (nextState.stash || nextState.vault || nextState.backpack || nextState.bag)) {
        openStashModal(nextState);
      }
    });
  }

  return { renderStashContents, openStashModal, closeStashModal };
}
