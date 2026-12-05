import { computeCollectionSig, resolveFarmMaterialsList, renderMaterialsPillsHtml, normalizeItemRarity, renderInvStatsBarHtml, renderEquippedSlotsHtml, renderBackpackGridHtml } from '../itemMarkup.js';

// Inventory modal: backpack state, render with diff (cache.invSig), materials, open/close and the backpack buttons.
export function createInventoryPanel({ dom, cache, callbacks, listen, shared, getInventoryMod, hideTitle, hideSelect, closeMenu, closeMouseConfig, closeWorldMap, closeNpcModal, closeStashModal }) {
  let activeBagItems = [];

  function renderInventoryContents(invState, force = true) {
    const state = invState && typeof invState === 'object' ? invState : {};
    shared.lastInvState = state;
    const heldMats = state.materials || shared.latestMaterials;
    if (state.materials && typeof state.materials === 'object') {
      shared.latestMaterials = { ...shared.latestMaterials, ...state.materials };
    }
    const sig = computeCollectionSig({
      gold: state.gold,
      stats: state.stats,
      materials: heldMats,
      equipped: state.equipped,
      backpack: state.backpack ?? state.bag ?? state.items,
    });
    if (!force && sig === cache.invSig) return false;
    cache.invSig = sig;
    const equipped = state.equipped && typeof state.equipped === 'object' ? state.equipped : {};
    const backpack = Array.isArray(state.backpack)
      ? state.backpack
      : Array.isArray(state.bag)
        ? state.bag
        : Array.isArray(state.items)
          ? state.items
          : [];
    const capacity = Math.max(16, Number(state.capacity ?? state.maxBagSlots) || 16);
    activeBagItems = backpack.slice(0, capacity);

    if (dom.invStatsBar) {
      dom.invStatsBar.innerHTML = renderInvStatsBarHtml(state);
    }
    if (dom.invMaterialsBar) {
      const matList = resolveFarmMaterialsList(getInventoryMod());
      dom.invMaterialsBar.innerHTML = renderMaterialsPillsHtml(heldMats, matList, 'MATERIAIS');
    }
    if (dom.invEquippedSlots) {
      dom.invEquippedSlots.innerHTML = renderEquippedSlotsHtml(equipped);
    }
    if (dom.invBagCount) {
      dom.invBagCount.textContent = `${activeBagItems.filter(Boolean).length} / ${capacity}`;
    }
    if (dom.invBackpackGrid) {
      dom.invBackpackGrid.innerHTML = renderBackpackGridHtml(activeBagItems, equipped, capacity);
    }
  }

  function openInventory(invState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeNpcModal(false);
    closeStashModal(false);

    renderInventoryContents(invState || shared.lastInvState || {});
    if (dom.inventoryOverlay) {
      dom.inventoryOverlay.classList.add('is-open');
      dom.inventoryOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeInventory(notify = false) {
    const wasOpen = Boolean(dom.inventoryOverlay?.classList.contains('is-open'));
    if (dom.inventoryOverlay) {
      dom.inventoryOverlay.classList.remove('is-open');
      dom.inventoryOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onToggleInventory?.(false);
    }
  }

  if (dom.btnInventory) {
    listen(dom.btnInventory, 'click', () => {
      dom.btnInventory.blur();
      const isOpen = Boolean(dom.inventoryOverlay?.classList.contains('is-open'));
      if (isOpen) {
        closeInventory(true);
      } else if (typeof callbacks.onToggleInventory === 'function') {
        callbacks.onToggleInventory(true);
      } else {
        openInventory(shared.lastInvState || {});
      }
    });
  }

  if (dom.btnInventoryClose) {
    listen(dom.btnInventoryClose, 'click', () => {
      dom.btnInventoryClose.blur();
      closeInventory(true);
    });
  }

  if (dom.inventoryOverlay) {
    const swallowInvPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.inventoryOverlay, 'pointerdown', swallowInvPointer);
    listen(dom.inventoryOverlay, 'mousedown', swallowInvPointer);
    listen(dom.inventoryOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.inventoryOverlay) {
        closeInventory(true);
      }
    });
  }

  if (dom.invBackpackGrid) {
    listen(dom.invBackpackGrid, 'click', (e) => {
      const actionBtn = e.target.closest?.('[data-inv-action]');
      if (!actionBtn) return;
      actionBtn.blur();
      const idx = Number(actionBtn.dataset.bagIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= activeBagItems.length) return;
      const item = activeBagItems[idx];
      if (!item) return;
      const action = actionBtn.dataset.invAction;
      let nextState = null;
      if (action === 'equip') {
        nextState = callbacks.onEquipItem?.(item, idx);
      } else if (action === 'salvage') {
        // Rare and better need a second click, so one stray click cannot turn a legendary into gold
        if (normalizeItemRarity(item.rarity) !== 'common' && actionBtn.dataset.armed !== '1') {
          actionBtn.dataset.armed = '1';
          actionBtn.textContent = 'CONFIRM?';
          return;
        }
        nextState = callbacks.onSalvageItem?.(item, idx);
      }
      if (nextState && typeof nextState === 'object' && (nextState.equipped || nextState.backpack || nextState.bag)) {
        openInventory(nextState);
      }
    });
  }

  return { renderInventoryContents, openInventory, closeInventory };
}
