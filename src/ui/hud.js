import { isConfirmDialogOpen } from './confirm-dialog.js';
import { cycleDialogFocus } from './dialog-focus.js';
import { setText } from './dom-set.js';
import { queryHudDom } from './hud/domRefs.js';
import { shortResourceTag } from './hud/format.js';
import { DEFAULT_HEROES } from './hud/heroCatalog.js';
import { normalizeVisualStyleId, SLOT_KEYS, normalizeHeroMeta, buildFiveSlots } from './hud/heroMeta.js';
import { createMapCanvasRenderer } from './hud/mapCanvas.js';
import { HERO_PORTRAITS } from './hud/portraits.js';
import { createControlsPanel } from './hud/screens/controlsPanel.js';
import { createHeroSelect } from './hud/screens/heroSelect.js';
import { createInventoryPanel } from './hud/screens/inventoryPanel.js';
import { createMenuPanel, syncMuteButton } from './hud/screens/menuPanel.js';
import { createNpcPanel } from './hud/screens/npcPanel.js';
import { createStashPanel } from './hud/screens/stashPanel.js';
import { createTitleScreen } from './hud/screens/titleScreen.js';
import { createUpgradePanel } from './hud/screens/upgradePanel.js';
import { createWorldMapPanel } from './hud/screens/worldMapPanel.js';
import { drawOrganicPreviewOnCanvas } from './hud/selectMarkup.js';
import { resolveActionSlotsFor, updateInteractPrompt, updateActionBar, updatePotions, updateSprint } from './hud/update/bottomBar.js';
import { updateVitals, updateQuestTracker, updateDefenseBadge, renderStanceButton } from './hud/update/heroPanel.js';
import { updateZonePanels, updateCombo, updateBossAndTarget, updateEnvPills } from './hud/update/topCenter.js';

export function createHUD(callbacks = {}) {
  const cleanups = [];
  const listen = (el, type, fn, opts) => {
    if (!el || !el.addEventListener) return;
    el.addEventListener(type, fn, opts);
    cleanups.push(() => el.removeEventListener?.(type, fn, opts));
  };

  const dom = queryHudDom();

  const actionSlots = dom.actionBar
    ? Array.from(dom.actionBar.querySelectorAll('[data-action-slot]')).map((el, idx) => ({
        el,
        defaultKey: SLOT_KEYS[idx] || String(idx + 1),
        cdFill: el.querySelector('.slot-cd-fill'),
        keyEl: el.querySelector('.slot-key'),
        mouseBadgeEl: el.querySelector('.slot-mouse-badge'),
        costEl: el.querySelector('.slot-cost'),
        nameEl: el.querySelector('.slot-name'),
        cdTextEl: el.querySelector('.slot-cd-text'),
      }))
    : [];

  let activeHeroMeta = normalizeHeroMeta(DEFAULT_HEROES.knight, 'knight');
  let activeSlotsMeta = buildFiveSlots(activeHeroMeta);
  let activeVisualStyle = 'hd_tactics';
  const visualStyleByHero = {};
  let externalOrganicMod = null;
  let externalHeroesMod = null;
  let externalStorageMod = null;
  let externalInventoryMod = null;
  let externalRendererMod = null;
  let externalModulesLoading = null;
  const shared = { lastInvState: null, latestMaterials: { slime_gel: 0, bone_shard: 0, frost_essence: 0, ember_dust: 0 } };
  let latestMinimapGuide = null;
  let lastMinimapData = null;
  let bannerTimer = null;
  let comboPopTimer = null;
  const renderMapCanvas = createMapCanvasRenderer();

  const cache = {
    heroId: 'knight',
    visualStyle: 'hd_tactics',
    weaponStance: '',
    portraitSig: '',
    organicReadyRendered: false,
    biomeId: 'courtyard',
    resourceLabel: 'STAMINA',
    combo: 0,
    targetStatusesKey: '',
    bossStatusesKey: '',
    upgradesKey: '',
    invSig: '',
    stashSig: '',
    muted: null,
    fullscreen: null,
  };

  function getSelectedHeroId() {
    return heroSelect.getSelectedHeroId();
  }

  function getSelectedVisualStyle() {
    return heroSelect.getSelectedVisualStyle();
  }

  function resolveVisualStyleForHero(heroId, explicitStyle) {
    return heroSelect.resolveVisualStyleForHero(heroId, explicitStyle);
  }

  function renderHeroPortrait(heroId, visualStyle, opts = {}) {
    const hId = String(heroId || cache.heroId || 'knight').toLowerCase();
    const vStyle = resolveVisualStyleForHero(hId, visualStyle);
    const svg = HERO_PORTRAITS[hId] || HERO_PORTRAITS.knight;

    if (dom.heroPortraitFallback) {
      dom.heroPortraitFallback.innerHTML = svg;
    } else if (dom.heroPortrait && !dom.heroPortraitCanvas) {
      dom.heroPortrait.innerHTML = svg;
    }

    const drawn = drawOrganicPreviewOnCanvas(dom.heroPortraitCanvas, externalOrganicMod, hId, vStyle, {
      dir: 'S',
      animMode: opts.animMode || 'idle',
      clock: Number(opts.clock) || 0,
      weaponStance: opts.weaponStance || cache.weaponStance || undefined,
      rarity: opts.rarity || undefined,
      gearVisuals: opts.gearVisuals || undefined,
    });

    if (dom.heroPortraitCanvas) {
      dom.heroPortraitCanvas.classList.toggle('is-hidden', !drawn);
    }
    if (dom.heroPortraitFallback) {
      dom.heroPortraitFallback.classList.toggle('is-hidden', drawn);
    }
    if (drawn) {
      cache.organicReadyRendered = true;
    }
  }

  function ensureExternalUiModules() {
    if (
      externalOrganicMod &&
      externalHeroesMod &&
      externalStorageMod &&
      externalInventoryMod &&
      externalRendererMod
    ) {
      return Promise.resolve({
        organicSprites: externalOrganicMod,
        heroes: externalHeroesMod,
        storage: externalStorageMod,
        inventory: externalInventoryMod,
        renderer: externalRendererMod,
      });
    }
    if (externalModulesLoading) return externalModulesLoading;
    externalModulesLoading = Promise.all([
      externalOrganicMod
        ? Promise.resolve(externalOrganicMod)
        : import('../engine/organicSprites.js').catch(() => null),
      externalHeroesMod
        ? Promise.resolve(externalHeroesMod)
        : import('../game/heroes.js').catch(() => null),
      externalStorageMod
        ? Promise.resolve(externalStorageMod)
        : import('../game/storage.js').catch(() => null),
      externalInventoryMod
        ? Promise.resolve(externalInventoryMod)
        : import('../game/inventory.js').catch(() => null),
      externalRendererMod
        ? Promise.resolve(externalRendererMod)
        : import('../engine/renderer.js').catch(() => null),
    ])
      .then(([organicMod, heroesMod, storageMod, inventoryMod, rendererMod]) => {
        const organicNewlyReady = !externalOrganicMod && Boolean(organicMod);
        const heroesNewlyReady = !externalHeroesMod && Boolean(heroesMod);
        const storageNewlyReady = !externalStorageMod && Boolean(storageMod);
        const inventoryNewlyReady = !externalInventoryMod && Boolean(inventoryMod);
        const rendererNewlyReady = !externalRendererMod && Boolean(rendererMod);
        if (organicMod) externalOrganicMod = organicMod;
        if (heroesMod) externalHeroesMod = heroesMod;
        if (storageMod) externalStorageMod = storageMod;
        if (inventoryMod) externalInventoryMod = inventoryMod;
        if (rendererMod) externalRendererMod = rendererMod;
        externalModulesLoading = null;

        heroSelect.onModulesReady(organicNewlyReady, heroesNewlyReady);
        if (storageNewlyReady) controlsPanel.onStorageModReady();
        if (inventoryNewlyReady) {
          if (dom.inventoryOverlay?.classList.contains('is-open')) {
            renderInventoryContents(shared.lastInvState || {}, true);
          }
          npcPanel.rerenderNpcIfOpen();
        }
        if (rendererNewlyReady && lastMinimapData && dom.minimapCanvas) {
          drawMinimap(lastMinimapData, { minimapGuide: latestMinimapGuide });
        }
        if (organicNewlyReady || heroesNewlyReady) {
          const nextInGameStyle = resolveVisualStyleForHero(cache.heroId, activeVisualStyle);
          activeVisualStyle = nextInGameStyle;
          cache.visualStyle = nextInGameStyle;
          renderHeroPortrait(cache.heroId, nextInGameStyle, {
            weaponStance: cache.weaponStance,
          });
        }
        return {
          organicSprites: externalOrganicMod,
          heroes: externalHeroesMod,
          storage: externalStorageMod,
          inventory: externalInventoryMod,
          renderer: externalRendererMod,
        };
      })
      .catch(() => {
        externalModulesLoading = null;
        return {
          organicSprites: externalOrganicMod,
          heroes: externalHeroesMod,
          storage: externalStorageMod,
          inventory: externalInventoryMod,
          renderer: externalRendererMod,
        };
      });
    return externalModulesLoading;
  }

  function setSelectedVisualStyle(styleId, heroId) {
    return heroSelect.setSelectedVisualStyle(styleId, heroId);
  }

  function syncStanceButton(heroId, rawStance) {
    return renderStanceButton(dom, cache, heroId, rawStance);
  }

  function applyHeroTheme(meta) {
    activeHeroMeta = meta;
    activeSlotsMeta = buildFiveSlots(meta);
    heroSelect.setSelectedHeroId(meta.id);
    cache.heroId = meta.id;
    cache.resourceLabel = meta.resourceLabel;
    const nextStyle = resolveVisualStyleForHero(meta.id, meta.visualStyle);
    activeVisualStyle = nextStyle;
    cache.visualStyle = nextStyle;
    if (meta.defaultStance != null) {
      cache.weaponStance = String(meta.defaultStance).toLowerCase();
    }

    if (dom.hudOverlay) {
      dom.hudOverlay.classList.remove(
        'hero-knight',
        'hero-mage',
        'hero-ranger',
        'hero-paladin',
        'hero-necromancer',
        'hero-cleric'
      );
      const heroTheme =
        meta.id === 'mage'
          ? 'hero-mage'
          : meta.id === 'ranger'
            ? 'hero-ranger'
            : meta.id === 'paladin'
              ? 'hero-paladin'
              : meta.id === 'necromancer'
                ? 'hero-necromancer'
                : meta.id === 'cleric'
                  ? 'hero-cleric'
                  : 'hero-knight';
      dom.hudOverlay.classList.add(heroTheme);
    }
    syncStanceButton(meta.id, meta.defaultStance);
    cache.portraitSig = `${meta.id}|${nextStyle}|${cache.weaponStance}`;
    renderHeroPortrait(meta.id, nextStyle, { weaponStance: cache.weaponStance });
    ensureExternalUiModules();
    if (dom.heroName) {
      dom.heroName.textContent = meta.name;
    }
    if (dom.resourceLabel) {
      dom.resourceLabel.textContent = meta.resourceLabel;
    }
    if (dom.defenseBadge) {
      dom.defenseBadge.textContent = meta.defenseLabel;
    }

    const shortRes = shortResourceTag(meta.resourceLabel);
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      const slotMeta = activeSlotsMeta[i];
      if (!slotMeta) continue;
      slotDom.el.dataset.actionKey = slotMeta.key;
      slotDom.el.title = slotMeta.desc || slotMeta.name;
      if (slotDom.keyEl) slotDom.keyEl.textContent = slotMeta.key;
      if (slotDom.nameEl) slotDom.nameEl.textContent = slotMeta.name;
      if (slotDom.costEl) {
        slotDom.costEl.textContent = slotMeta.cost > 0 ? `${slotMeta.cost} ${shortRes}` : '';
      }
    }
    applyMouseBadgesToActionBar();
    if (dom.mouseOverlay?.classList.contains('is-open')) {
      renderMouseBindRows();
    }
  }

  function applyMouseBadgesToActionBar() {
    return controlsPanel.applyMouseBadgesToActionBar();
  }

  function setGamepadStatus(status) {
    return controlsPanel.setGamepadStatus(status);
  }

  function setGamepadBinds(binds) {
    return controlsPanel.setGamepadBinds(binds);
  }

  function isGamepadCapturing() {
    return controlsPanel.isGamepadCapturing();
  }

  function applyCapturedGamepadButton(buttonIndex) {
    return controlsPanel.applyCapturedGamepadButton(buttonIndex);
  }

  function renderMouseBindRows() {
    return controlsPanel.renderMouseBindRows();
  }

  function setMouseBinds(binds) {
    return controlsPanel.setMouseBinds(binds);
  }

  function openMenu(notify) {
    return menuPanel.openMenu(notify);
  }

  function closeMenu(notify) {
    return menuPanel.closeMenu(notify);
  }

  function isMenuOpen() {
    return menuPanel.isMenuOpen();
  }

  function openMouseConfig(initialTab) {
    return controlsPanel.openMouseConfig(initialTab);
  }

  function closeMouseConfig() {
    return controlsPanel.closeMouseConfig();
  }

  function getMinimapCanvas() {
    return dom.minimapCanvas;
  }

  function getWorldMapCanvas() {
    return dom.worldMapCanvas;
  }

  function drawMinimap(minimapData, opts = null) {
    lastMinimapData = minimapData || null;
    if (!dom.minimapCanvas || !minimapData) return;
    const guide =
      opts?.minimapGuide ??
      minimapData?.minimapGuide ??
      minimapData?.questGuide ??
      latestMinimapGuide;
    if (typeof externalRendererMod?.drawMinimap === 'function') {
      externalRendererMod.drawMinimap(dom.minimapCanvas, minimapData, { minimapGuide: guide });
      return;
    }
    ensureExternalUiModules();
    renderMapCanvas(dom.minimapCanvas, minimapData, false);
  }

  function syncTormentAndBossRushUi(info) {
    return worldMapPanel.syncTormentAndBossRushUi(info);
  }

  function openWorldMap(mapState) {
    return worldMapPanel.openWorldMap(mapState);
  }

  function closeWorldMap(notify) {
    return worldMapPanel.closeWorldMap(notify);
  }

  function renderInventoryContents(invState, force) {
    return inventoryPanel.renderInventoryContents(invState, force);
  }

  function openInventory(invState) {
    return inventoryPanel.openInventory(invState);
  }

  function closeInventory(notify) {
    return inventoryPanel.closeInventory(notify);
  }

  function openNpcModal(npcState) {
    return npcPanel.openNpcModal(npcState);
  }

  function closeNpcModal(notify) {
    return npcPanel.closeNpcModal(notify);
  }

  function renderStashContents(stashState, force) {
    return stashPanel.renderStashContents(stashState, force);
  }

  function openStashModal(stashState) {
    return stashPanel.openStashModal(stashState);
  }

  function closeStashModal(notify) {
    return stashPanel.closeStashModal(notify);
  }

  function setFullscreenState(isFs) {
    const active = Boolean(isFs);
    if (active === cache.fullscreen) return;
    cache.fullscreen = active;
    if (dom.btnFullscreen) {
      dom.btnFullscreen.textContent = active ? 'Sair Tela Cheia [F]' : 'Tela Cheia [F]';
      dom.btnFullscreen.classList.toggle('is-fullscreen', active);
      dom.btnFullscreen.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function showTitle(records, heroesMeta, savedRun) {
    return titleScreen.showTitle(records, heroesMeta, savedRun);
  }

  function hideTitle() {
    return titleScreen.hideTitle();
  }

  function showSelect(heroesMeta, opts = {}) {
    return heroSelect.showSelect(heroesMeta, opts);
  }

  function hideSelect() {
    return heroSelect.hideSelect();
  }

  function setCachedHeroesMeta(meta) {
    return heroSelect.setCachedHeroesMeta(meta);
  }

  function showUpgrades(cards, levelOrOpts) {
    return upgradePanel.showUpgrades(cards, levelOrOpts);
  }

  function hideUpgrades() {
    return upgradePanel.hideUpgrades();
  }

  function setHeroMeta(heroMeta) {
    const normalized = normalizeHeroMeta(heroMeta, heroMeta?.id || heroMeta?.heroId || cache.heroId);
    const resolvedStyle = resolveVisualStyleForHero(normalized.id, heroMeta?.visualStyle);
    visualStyleByHero[normalized.id] = resolvedStyle;
    heroSelect.setSelectedHeroId(normalized.id);
    applyHeroTheme({ ...normalized, visualStyle: resolvedStyle });
  }

  function resolveActionSlots(skills, isDefending) {
    return resolveActionSlotsFor(activeSlotsMeta, skills, isDefending);
  }

  function updateState(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;

    const incomingHeroId = snapshot.heroId ? String(snapshot.heroId).toLowerCase() : cache.heroId;
    const incomingStyle = snapshot.visualStyle
      ? normalizeVisualStyleId(snapshot.visualStyle)
      : resolveVisualStyleForHero(incomingHeroId, cache.visualStyle);
    const incomingStance = snapshot.weaponStance != null ? String(snapshot.weaponStance).toLowerCase() : cache.weaponStance;
    if (incomingHeroId && incomingHeroId !== cache.heroId) {
      applyHeroTheme(
        normalizeHeroMeta(
          {
            id: incomingHeroId,
            name: snapshot.heroName,
            resourceLabel: snapshot.resourceLabel,
            visualStyle: incomingStyle,
          },
          incomingHeroId
        )
      );
    } else if (incomingStyle !== cache.visualStyle || incomingStance !== cache.weaponStance || (!cache.organicReadyRendered && externalOrganicMod)) {
      cache.visualStyle = incomingStyle;
      activeVisualStyle = incomingStyle;
      cache.weaponStance = incomingStance;
      visualStyleByHero[incomingHeroId] = incomingStyle;
      const nextSig = `${incomingHeroId}|${incomingStyle}|${incomingStance}`;
      if (nextSig !== cache.portraitSig || (!cache.organicReadyRendered && externalOrganicMod)) {
        cache.portraitSig = nextSig;
        renderHeroPortrait(incomingHeroId, incomingStyle, {
          weaponStance: incomingStance,
          rarity: snapshot.rarity,
          gearVisuals: snapshot.gearVisuals,
        });
      }
    }

    if (snapshot.biomeId && dom.hudOverlay) {
      const bId = String(snapshot.biomeId).toLowerCase();
      if (bId !== cache.biomeId) {
        dom.hudOverlay.classList.remove(`biome-${cache.biomeId}`);
        dom.hudOverlay.classList.add(`biome-${bId}`);
        cache.biomeId = bId;
      }
    }

    if (snapshot.heroName && dom.heroName && dom.heroName.textContent !== snapshot.heroName) {
      setText(dom.heroName, snapshot.heroName);
    }

    const rawCores = snapshot.crystalCores ?? snapshot.cores;
    const resourceLabel = updateVitals(dom, cache, snapshot, activeHeroMeta, rawCores);

    if (snapshot.materials && typeof snapshot.materials === 'object') {
      shared.latestMaterials = { ...shared.latestMaterials, ...snapshot.materials };
    } else if (snapshot.inventory?.materials && typeof snapshot.inventory.materials === 'object') {
      shared.latestMaterials = { ...shared.latestMaterials, ...snapshot.inventory.materials };
    }

    latestMinimapGuide = updateQuestTracker(dom, snapshot, latestMinimapGuide);

    const isDefending = updateDefenseBadge(dom, snapshot, activeHeroMeta, resourceLabel);

    updateZonePanels(dom, snapshot);

    if (dom.minimapWrap && snapshot.minimapData) {
      drawMinimap(snapshot.minimapData, { minimapGuide: latestMinimapGuide });
    }

    updateInteractPrompt(dom, snapshot);

    comboPopTimer = updateCombo(dom, cache, snapshot, comboPopTimer);

    updateBossAndTarget(dom, cache, snapshot);

    const shortRes = shortResourceTag(resourceLabel);
    const resolvedSlots = resolveActionSlots(snapshot.skills, isDefending);
    updateActionBar(actionSlots, resolvedSlots, shortRes);

    syncMuteButton(dom, cache, snapshot);

    if (snapshot.fullscreen !== undefined) {
      setFullscreenState(snapshot.fullscreen);
    }

    updatePotions(dom, snapshot);

    let invChanged = false;
    if (snapshot.inventory && typeof snapshot.inventory === 'object') {
      shared.lastInvState = snapshot.inventory;
      if (dom.inventoryOverlay?.classList.contains('is-open')) {
        invChanged = renderInventoryContents(snapshot.inventory, false);
      }
    }
    if (dom.stashOverlay?.classList.contains('is-open') && snapshot.stashModal) {
      renderStashContents(snapshot.stashModal, false);
    }
    npcPanel.refreshNpcFromSnapshot(snapshot, rawCores, invChanged);

    updateEnvPills(dom, snapshot, syncTormentAndBossRushUi);

    controlsPanel.syncGamepadFromSnapshot(snapshot);

    updateSprint(dom, snapshot);

    syncStanceButton(
      snapshot.heroId ? String(snapshot.heroId).toLowerCase() : cache.heroId,
      snapshot.weaponStance ?? snapshot.stance
    );
  }

  function showBanner(text, durationMs = 2200) {
    clearTimeout(bannerTimer);
    if (!dom.banner || !dom.bannerText) return;

    const message = text ? String(text).trim() : '';
    if (!message) {
      dom.banner.classList.add('is-hidden');
      dom.banner.classList.remove('is-animate');
      dom.banner.setAttribute('aria-hidden', 'true');
      return;
    }

    dom.bannerText.textContent = message;
    dom.banner.classList.remove('is-hidden', 'is-animate');
    void dom.banner.offsetWidth;
    dom.banner.classList.add('is-animate');
    dom.banner.setAttribute('aria-hidden', 'false');

    if (typeof durationMs === 'number' && durationMs > 0) {
      bannerTimer = setTimeout(() => {
        if (!dom.banner) return;
        dom.banner.classList.add('is-hidden');
        dom.banner.classList.remove('is-animate');
        dom.banner.setAttribute('aria-hidden', 'true');
      }, durationMs);
    }
  }

  // Bind UI Listeners
  const titleScreen = createTitleScreen({
    dom, callbacks, listen, syncTormentAndBossRushUi, setCachedHeroesMeta,
    hideSelect, hideUpgrades, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal,
  });

  const heroSelect = createHeroSelect({
    dom, cache, callbacks, listen, visualStyleByHero, getOrganicMod: () => externalOrganicMod, getHeroesMod: () => externalHeroesMod,
    setActiveVisualStyle: (style) => { activeVisualStyle = style; }, renderHeroPortrait, ensureExternalUiModules,
    hideTitle, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal,
  });

  const upgradePanel = createUpgradePanel({ dom, callbacks, listen });

  if (typeof window !== 'undefined' && window.addEventListener) {
    listen(
      window,
      'keydown',
      (e) => {
        if (dom.stashOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeStashModal(true);
          }
          return;
        }

        if (dom.npcOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeNpcModal(true);
          }
          return;
        }

        if (dom.inventoryOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape' || e.key === 'i' || e.key === 'I' || e.code === 'KeyI') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeInventory(true);
          }
          return;
        }

        if (dom.mapOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape' || e.key === 'm' || e.key === 'M' || e.code === 'KeyM') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeWorldMap(true);
          }
          return;
        }

        if (dom.mouseOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            controlsPanel.handleControlsEscape();
          }
          return;
        }

        if (dom.menuOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeMenu(true);
          } else if (e.key === 'Tab' && !isConfirmDialogOpen()) {
            // Tab moves through the menu's buttons (the game's own Tab, hero select, never sees it)
            e.preventDefault();
            e.stopImmediatePropagation?.();
            cycleDialogFocus(dom.menuOverlay, e.shiftKey);
          }
          return;
        }

        if (dom.titleOverlay?.classList.contains('is-open')) {
          // A focused title button takes Enter itself; otherwise Enter continues the saved run, or starts one
          const focusedBtn = document.activeElement instanceof HTMLButtonElement && dom.titleOverlay.contains(document.activeElement);
          if (e.key === 'Enter' && !isConfirmDialogOpen() && !focusedBtn) {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            if (titleScreen.getLastSavedRun() && dom.btnContinue) {
              dom.btnContinue.click();
            } else {
              hideTitle();
              callbacks.onStartGame?.();
            }
          }
        }
      },
      { capture: true }
    );
  }

  const controlsPanel = createControlsPanel({
    dom, callbacks, listen, actionSlots, getActiveSlotsMeta: () => activeSlotsMeta, getStorageMod: () => externalStorageMod, ensureExternalUiModules,
    hideTitle, hideSelect, closeMenu, closeWorldMap, closeInventory, closeNpcModal, closeStashModal,
  });

  listen(dom.btnMap, 'click', () => {
    dom.btnMap.blur();
    callbacks.onToggleMap?.();
  });

  const inventoryPanel = createInventoryPanel({
    dom, cache, callbacks, listen, shared, getInventoryMod: () => externalInventoryMod,
    hideTitle, hideSelect, closeMenu, closeMouseConfig, closeWorldMap, closeNpcModal, closeStashModal,
  });

  const npcPanel = createNpcPanel({
    dom, callbacks, listen, shared, getInventoryMod: () => externalInventoryMod,
    hideTitle, hideSelect, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeStashModal,
  });

  const stashPanel = createStashPanel({
    dom, cache, callbacks, listen, shared,
    hideTitle, hideSelect, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal,
  });

  const worldMapPanel = createWorldMapPanel({
    dom, callbacks, listen, renderMapCanvas,
    hideTitle, hideSelect, closeMenu, closeMouseConfig, closeInventory, closeNpcModal, closeStashModal,
  });

  if (dom.btnSprint) {
    listen(dom.btnSprint, 'click', (e) => {
      e.stopPropagation();
      dom.btnSprint.blur();
      callbacks.onToggleSprint?.();
    });
  }

  if (dom.btnStance) {
    listen(dom.btnStance, 'click', (e) => {
      e.stopPropagation();
      dom.btnStance.blur();
      callbacks.onToggleStance?.();
    });
  }

  if (dom.btnPotionHp) {
    listen(dom.btnPotionHp, 'click', (e) => {
      e.stopPropagation();
      dom.btnPotionHp.blur();
      callbacks.onUsePotion?.('hp');
    });
  }

  if (dom.btnPotionMp) {
    listen(dom.btnPotionMp, 'click', (e) => {
      e.stopPropagation();
      dom.btnPotionMp.blur();
      callbacks.onUsePotion?.('mp');
    });
  }

  listen(dom.minimapWrap, 'click', () => {
    callbacks.onToggleMap?.();
  });

  listen(dom.interactPrompt, 'click', () => {
    dom.interactPrompt.blur();
    callbacks.onInteract?.();
  });

  if (dom.actionBar) {
    listen(dom.actionBar, 'click', (e) => {
      const slot = e.target.closest?.('[data-action-slot]');
      if (!slot) return;
      slot.blur();
      const actionKey = slot.dataset.actionKey || '';
      if (actionKey) {
        callbacks.onTriggerAction?.(actionKey);
      }
    });
  }

  const menuPanel = createMenuPanel({
    dom, callbacks, listen,
    hideTitle, hideSelect, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal,
  });

  applyMouseBadgesToActionBar();

  function destroy() {
    clearTimeout(bannerTimer);
    clearTimeout(comboPopTimer);
    heroSelect.stopSelectPreviewLoop();
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      fn();
    }
  }

  return {
    showTitle,
    hideTitle,
    showSelect,
    hideSelect,
    getSelectedHeroId,
    getSelectedVisualStyle,
    setSelectedVisualStyle,
    showUpgrades,
    hideUpgrades,
    setMouseBinds,
    openMouseConfig,
    closeMouseConfig,
    openMenu,
    closeMenu,
    isMenuOpen,
    setGamepadBinds,
    setGamepadStatus,
    isGamepadCapturing,
    applyCapturedGamepadButton,
    getMinimapCanvas,
    getWorldMapCanvas,
    drawMinimap,
    openWorldMap,
    closeWorldMap,
    openInventory,
    closeInventory,
    openNpcModal,
    closeNpcModal,
    openStashModal,
    closeStashModal,
    setHeroMeta,
    updateState,
    showBanner,
    setFullscreenState,
    destroy,
  };
}
