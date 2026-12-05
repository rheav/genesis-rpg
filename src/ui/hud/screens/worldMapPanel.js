import { clamp, normalizeClearedCount, TORMENT_NAMES } from '../format.js';
import { renderMapRegionsHtml, renderFastTravelHtml } from '../hudMarkup.js';

// World map overlay: fast-travel campfires, torment tier and boss-rush unlock state (shared with the title), open/close, listeners.
export function createWorldMapPanel({ dom, callbacks, listen, renderMapCanvas, hideTitle, hideSelect, closeMenu, closeMouseConfig, closeInventory, closeNpcModal, closeStashModal }) {
  let activeMapCampfires = [];
  let currentTormentLevel = 0;
  let currentUnlockedTorment = 0;
  let currentBossRushUnlocked = false;

  function syncTormentAndBossRushUi(info = {}) {
    if (info.unlockedTorment != null) {
      currentUnlockedTorment = clamp(Math.round(Number(info.unlockedTorment) || 0), 0, 3);
    } else if (info.dungeonsCleared != null && normalizeClearedCount(info.dungeonsCleared) >= 3 && currentUnlockedTorment < 1) {
      currentUnlockedTorment = 3;
    }
    if (info.tormentLevel != null) {
      currentTormentLevel = clamp(Math.round(Number(info.tormentLevel) || 0), 0, 3);
    }
    if (info.bossRushUnlocked != null) {
      currentBossRushUnlocked = Boolean(info.bossRushUnlocked);
    } else if (info.dungeonsCleared != null && normalizeClearedCount(info.dungeonsCleared) >= 3) {
      currentBossRushUnlocked = true;
    }

    const containers = [dom.titleTormentSelector, dom.mapTormentSelector];
    for (const container of containers) {
      if (!container) continue;
      const btns = container.querySelectorAll('[data-torment-tier]');
      for (const btn of btns) {
        const tier = Math.round(Number(btn.dataset.tormentTier) || 0);
        const unlocked = tier <= currentUnlockedTorment;
        btn.disabled = !unlocked;
        btn.classList.toggle('is-active', tier === currentTormentLevel);
        btn.setAttribute('aria-pressed', tier === currentTormentLevel ? 'true' : 'false');
        btn.title = unlocked ? `Play on ${TORMENT_NAMES[tier] || 'Torment'}` : 'Clear all 3 Dungeons to unlock Torment tiers';
      }
    }

    if (dom.btnBossRush) {
      dom.btnBossRush.disabled = !currentBossRushUnlocked;
    }
    if (dom.btnMapBossRush) {
      dom.btnMapBossRush.disabled = !currentBossRushUnlocked;
    }
  }

  function openWorldMap(mapState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);

    const state = mapState && typeof mapState === 'object' ? mapState : {};
    const inDungeon = Boolean(state.inDungeon);
    const cleared = normalizeClearedCount(state.dungeonsCleared);
    const total = Math.max(1, Number(state.totalDungeons) || (Array.isArray(state.dungeons) ? state.dungeons.length : 3) || 3);

    syncTormentAndBossRushUi({
      tormentLevel: state.tormentLevel,
      unlockedTorment: state.unlockedTorment,
      bossRushUnlocked: state.bossRushUnlocked,
      dungeonsCleared: cleared,
    });

    if (dom.mapZoneBadge) {
      const zoneLabel = state.zoneName || (inDungeon ? 'Dungeon' : 'Overworld');
      dom.mapZoneBadge.textContent = `${inDungeon ? 'DUNGEON' : 'OVERWORLD'} · ${String(zoneLabel).toUpperCase()}`;
    }
    if (dom.mapDungeonProgress) {
      dom.mapDungeonProgress.textContent = `DUNGEONS ${cleared}/${total}`;
    }
    if (dom.mapRegionsList) {
      dom.mapRegionsList.innerHTML = renderMapRegionsHtml(state);
    }

    activeMapCampfires = Array.isArray(state.campfires) ? state.campfires : [];
    if (dom.mapFastTravelList) {
      dom.mapFastTravelList.innerHTML = renderFastTravelHtml(activeMapCampfires, inDungeon);
    }

    if (state.minimapColors || state.colors || state.player || state.regions) {
      renderMapCanvas(dom.worldMapCanvas, state, true);
    }

    if (dom.mapOverlay) {
      dom.mapOverlay.classList.add('is-open');
      dom.mapOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeWorldMap(notify = false) {
    const wasOpen = Boolean(dom.mapOverlay?.classList.contains('is-open'));
    if (dom.mapOverlay) {
      dom.mapOverlay.classList.remove('is-open');
      dom.mapOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onToggleMap?.(false);
    }
  }

  if (dom.mapFastTravelList) {
    listen(dom.mapFastTravelList, 'click', (e) => {
      const btn = e.target.closest?.('[data-campfire-index]');
      if (!btn || btn.disabled) return;
      btn.blur();
      const idx = Number(btn.dataset.campfireIndex);
      if (Number.isInteger(idx) && activeMapCampfires[idx]) {
        const cf = activeMapCampfires[idx];
        closeWorldMap(false);
        callbacks.onFastTravel?.(cf);
      }
    });
  }

  for (const selectorEl of [dom.titleTormentSelector, dom.mapTormentSelector]) {
    if (!selectorEl) continue;
    listen(selectorEl, 'click', (e) => {
      const btn = e.target.closest?.('[data-torment-tier]');
      if (!btn || btn.disabled) return;
      btn.blur();
      const tier = clamp(Math.round(Number(btn.dataset.tormentTier) || 0), 0, 3);
      syncTormentAndBossRushUi({ tormentLevel: tier });
      callbacks.onSetTorment?.(tier);
    });
  }

  if (dom.btnMapBossRush) {
    listen(dom.btnMapBossRush, 'click', () => {
      if (dom.btnMapBossRush.disabled) return;
      dom.btnMapBossRush.blur();
      closeWorldMap(false);
      callbacks.onStartBossRush?.();
    });
  }

  listen(dom.btnMapClose, 'click', () => {
    dom.btnMapClose.blur();
    closeWorldMap(true);
  });

  if (dom.mapOverlay) {
    listen(dom.mapOverlay, 'click', (e) => {
      if (e.target === dom.mapOverlay) {
        closeWorldMap(true);
      }
    });
  }

  return { openWorldMap, closeWorldMap, syncTormentAndBossRushUi };
}
