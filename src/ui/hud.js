import { isConfirmDialogOpen } from './confirm-dialog.js';
import { cycleDialogFocus } from './dialog-focus.js';
import { setText } from './dom-set.js';
import { queryHudDom } from './hud/domRefs.js';
import { shortResourceTag } from './hud/format.js';
import { DEFAULT_HEROES } from './hud/heroCatalog.js';
import { VALID_VISUAL_STYLES, normalizeVisualStyleId, SLOT_KEYS, normalizeHeroMeta, normalizeHeroesCollection, buildFiveSlots, resolveModelListAndDescriptions } from './hud/heroMeta.js';
import { createMapCanvasRenderer } from './hud/mapCanvas.js';
import { HERO_PORTRAITS } from './hud/portraits.js';
import { createControlsPanel } from './hud/screens/controlsPanel.js';
import { createInventoryPanel } from './hud/screens/inventoryPanel.js';
import { createMenuPanel, syncMuteButton } from './hud/screens/menuPanel.js';
import { createNpcPanel } from './hud/screens/npcPanel.js';
import { createStashPanel } from './hud/screens/stashPanel.js';
import { createTitleScreen } from './hud/screens/titleScreen.js';
import { createUpgradePanel } from './hud/screens/upgradePanel.js';
import { createWorldMapPanel } from './hud/screens/worldMapPanel.js';
import { renderHeroCardMarkup, renderModelCardsMarkup, drawOrganicPreviewOnCanvas } from './hud/selectMarkup.js';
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
  let selectedHeroId = 'knight';
  let selectedVisualStyle = 'hd_tactics';
  let activeVisualStyle = 'hd_tactics';
  let visualStyleByHero = {};
  let cachedHeroesMeta = null;
  let externalOrganicMod = null;
  let externalHeroesMod = null;
  let externalStorageMod = null;
  let externalInventoryMod = null;
  let externalRendererMod = null;
  let externalModulesLoading = null;
  const shared = { lastInvState: null, latestMaterials: { slime_gel: 0, bone_shard: 0, frost_essence: 0, ember_dust: 0 } };
  let latestMinimapGuide = null;
  let lastMinimapData = null;
  let selectPreviewTimer = null;
  let selectPreviewClock = 0;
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
    return selectedHeroId;
  }

  function getSelectedVisualStyle() {
    return selectedVisualStyle;
  }

  function resolveVisualStyleForHero(heroId, explicitStyle) {
    const hId = String(heroId || selectedHeroId || 'knight').toLowerCase();
    if (explicitStyle && VALID_VISUAL_STYLES.has(String(explicitStyle).toLowerCase())) {
      return normalizeVisualStyleId(explicitStyle);
    }
    if (visualStyleByHero[hId]) {
      return normalizeVisualStyleId(visualStyleByHero[hId]);
    }
    if (typeof externalHeroesMod?.getHeroVisualStyle === 'function') {
      try {
        return normalizeVisualStyleId(externalHeroesMod.getHeroVisualStyle(hId));
      } catch {
        // Ignore transient external getter failures and fall back cleanly.
      }
    }
    return 'hd_tactics';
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

  function renderSelectModelCanvases(clockSec = selectPreviewClock) {
    if (!dom.selectModelCards) return;
    const stageEls = dom.selectModelCards.querySelectorAll('[data-visual-style]');
    const hId = selectedHeroId || 'knight';
    const stance = DEFAULT_HEROES[hId]?.defaultStance;
    for (const card of stageEls) {
      const styleId = card.dataset.visualStyle;
      const canvas = card.querySelector('.model-preview-canvas');
      const fallbackEl = card.querySelector('.model-card-fallback');
      const drawn = drawOrganicPreviewOnCanvas(canvas, externalOrganicMod, hId, styleId, {
        dir: 'S',
        animMode: 'idle',
        clock: clockSec,
        weaponStance: stance,
      });
      if (canvas) canvas.classList.toggle('is-hidden', !drawn);
      if (fallbackEl) fallbackEl.classList.toggle('is-hidden', drawn);
    }
  }

  function stopSelectPreviewLoop() {
    if (selectPreviewTimer) {
      clearInterval(selectPreviewTimer);
      selectPreviewTimer = null;
    }
  }

  function startSelectPreviewLoop() {
    stopSelectPreviewLoop();
    if (!dom.selectOverlay?.classList.contains('is-open')) return;
    selectPreviewTimer = setInterval(() => {
      if (!dom.selectOverlay?.classList.contains('is-open')) {
        stopSelectPreviewLoop();
        return;
      }
      selectPreviewClock += 0.14;
      if (externalOrganicMod) {
        renderSelectModelCanvases(selectPreviewClock);
      }
    }, 140);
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

        if ((organicNewlyReady || heroesNewlyReady) && dom.selectOverlay?.classList.contains('is-open')) {
          if (heroesNewlyReady && !visualStyleByHero[selectedHeroId]) {
            selectedVisualStyle = resolveVisualStyleForHero(selectedHeroId);
          }
          renderVisualStepSection(selectedHeroId, selectedVisualStyle, { pulse: false });
        }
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

  function applySelectModalTheme(heroId) {
    if (!dom.selectModal) return;
    dom.selectModal.classList.remove(
      'hero-theme-knight',
      'hero-theme-mage',
      'hero-theme-ranger',
      'hero-theme-paladin',
      'hero-theme-necromancer',
      'hero-theme-cleric'
    );
    const hId = String(heroId || 'knight').toLowerCase();
    const cls = DEFAULT_HEROES[hId] ? `hero-theme-${hId}` : 'hero-theme-knight';
    dom.selectModal.classList.add(cls);
  }

  function updateSelectSummaryBar(heroId, styleId) {
    const hId = String(heroId || 'knight').toLowerCase();
    const sId = normalizeVisualStyleId(styleId);
    const heroName = DEFAULT_HEROES[hId]?.name || hId.toUpperCase();
    if (dom.selectVisualHeroName) {
      dom.selectVisualHeroName.textContent = heroName;
    }
    if (dom.selectChoicePill) {
      const models = resolveModelListAndDescriptions(hId, externalOrganicMod, externalHeroesMod);
      const chosenModel = models.find((m) => m.id === sId) || models[0];
      dom.selectChoicePill.textContent = `${heroName} · ${chosenModel?.title || sId}`;
    }
  }

  function applyVisualStyleHighlight(styleId) {
    const normalized = normalizeVisualStyleId(styleId);
    selectedVisualStyle = normalized;
    if (!dom.selectModelCards) return normalized;
    const cards = dom.selectModelCards.querySelectorAll('[data-visual-style]');
    for (const card of cards) {
      const match = card.dataset.visualStyle === normalized;
      card.classList.toggle('is-selected', match);
      card.setAttribute('aria-selected', match ? 'true' : 'false');
    }
    return normalized;
  }

  function renderVisualStepSection(heroId, styleId, opts = {}) {
    const hId = String(heroId || selectedHeroId || 'knight').toLowerCase();
    const resolvedStyle = resolveVisualStyleForHero(hId, styleId);
    selectedVisualStyle = resolvedStyle;
    applySelectModalTheme(hId);
    if (dom.selectModelCards) {
      dom.selectModelCards.innerHTML = renderModelCardsMarkup(
        hId,
        resolvedStyle,
        externalOrganicMod,
        externalHeroesMod
      );
      renderSelectModelCanvases(selectPreviewClock);
    }
    updateSelectSummaryBar(hId, resolvedStyle);
    if (dom.selectVisualStep) {
      dom.selectVisualStep.classList.toggle('is-step-focused', Boolean(opts.pulse));
    }
    if (dom.selectStepPill1 && dom.selectStepPill2) {
      const step2Active = Boolean(opts.pulse);
      dom.selectStepPill1.classList.toggle('is-active', !step2Active);
      dom.selectStepPill1.classList.toggle('is-ready', step2Active);
      dom.selectStepPill2.classList.toggle('is-active', step2Active);
      dom.selectStepPill2.classList.toggle('is-ready', !step2Active);
    }
  }

  function applySelectHighlight(heroId) {
    selectedHeroId = heroId;
    if (!dom.selectCards) return;
    const cards = dom.selectCards.querySelectorAll('[data-hero-id]');
    for (const card of cards) {
      const match = card.dataset.heroId === heroId;
      card.classList.toggle('is-selected', match);
      card.setAttribute('aria-selected', match ? 'true' : 'false');
    }
  }

  function selectHeroStep1(heroId, opts = {}) {
    const hId = String(heroId || selectedHeroId || 'knight').toLowerCase();
    applySelectHighlight(hId);
    const nextStyle = resolveVisualStyleForHero(hId, opts.visualStyle);
    renderVisualStepSection(hId, nextStyle, { pulse: opts.pulseStep2 !== false });
    if (opts.focusStep2 && dom.selectModelCards) {
      const selectedModelEl = dom.selectModelCards.querySelector('.model-card.is-selected') ||
        dom.selectModelCards.querySelector('[data-visual-style]');
      selectedModelEl?.focus?.();
    }
    ensureExternalUiModules();
  }

  function setSelectedVisualStyle(styleId, heroId) {
    const targetHeroId = String(heroId || selectedHeroId || cache.heroId || 'knight').toLowerCase();
    const resolved = normalizeVisualStyleId(styleId);
    visualStyleByHero[targetHeroId] = resolved;
    if (targetHeroId === selectedHeroId) {
      applyVisualStyleHighlight(resolved);
      updateSelectSummaryBar(targetHeroId, resolved);
    }
    if (targetHeroId === cache.heroId) {
      activeVisualStyle = resolved;
      cache.visualStyle = resolved;
      cache.portraitSig = `${targetHeroId}|${resolved}|${cache.weaponStance}`;
      renderHeroPortrait(targetHeroId, resolved, { weaponStance: cache.weaponStance });
    }
    return resolved;
  }

  function selectVisualStyleFromUI(styleId) {
    const resolved = setSelectedVisualStyle(styleId, selectedHeroId);
    if (dom.selectVisualStep) {
      dom.selectVisualStep.classList.add('is-step-focused');
    }
    if (dom.selectStepPill2) {
      dom.selectStepPill1?.classList.remove('is-active');
      dom.selectStepPill1?.classList.add('is-ready');
      dom.selectStepPill2.classList.add('is-active');
      dom.selectStepPill2.classList.remove('is-ready');
    }
    callbacks.onSelectVisualStyle?.(resolved, selectedHeroId);
    return resolved;
  }

  function syncStanceButton(heroId, rawStance) {
    return renderStanceButton(dom, cache, heroId, rawStance);
  }

  function applyHeroTheme(meta) {
    activeHeroMeta = meta;
    activeSlotsMeta = buildFiveSlots(meta);
    selectedHeroId = meta.id;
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

  function confirmHeroSelection(heroId, styleId) {
    const chosenId = heroId || selectedHeroId || 'knight';
    const chosenStyle = resolveVisualStyleForHero(chosenId, styleId || selectedVisualStyle);
    selectedHeroId = chosenId;
    selectedVisualStyle = chosenStyle;
    visualStyleByHero[chosenId] = chosenStyle;
    applySelectHighlight(chosenId);
    applyVisualStyleHighlight(chosenStyle);
    hideSelect();
    callbacks.onSelectHero?.(chosenId, chosenStyle);
  }

  function showSelect(heroesMeta, opts = {}) {
    hideTitle();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    const metaToRender = heroesMeta || cachedHeroesMeta;
    if (heroesMeta) {
      cachedHeroesMeta = heroesMeta;
      if (typeof heroesMeta === 'object') {
        const list = Array.isArray(heroesMeta) ? heroesMeta : Object.values(heroesMeta);
        for (const item of list) {
          if (item?.id && item?.visualStyle && VALID_VISUAL_STYLES.has(String(item.visualStyle).toLowerCase())) {
            visualStyleByHero[String(item.id).toLowerCase()] = normalizeVisualStyleId(item.visualStyle);
          }
        }
      }
    }
    if (opts && typeof opts === 'object') {
      if (opts.visualStyles && typeof opts.visualStyles === 'object') {
        for (const [k, v] of Object.entries(opts.visualStyles)) {
          if (k && VALID_VISUAL_STYLES.has(String(v).toLowerCase())) {
            visualStyleByHero[String(k).toLowerCase()] = normalizeVisualStyleId(v);
          }
        }
      }
      if (opts.heroId) {
        selectedHeroId = String(opts.heroId).toLowerCase();
      }
      if (opts.visualStyle && VALID_VISUAL_STYLES.has(String(opts.visualStyle).toLowerCase())) {
        visualStyleByHero[selectedHeroId] = normalizeVisualStyleId(opts.visualStyle);
      }
    }
    if (metaToRender && dom.selectCards) {
      const normalizedList = normalizeHeroesCollection(metaToRender);
      const hasCurrent = normalizedList.some((h) => h.id === selectedHeroId);
      if (!hasCurrent && normalizedList.length > 0) {
        selectedHeroId = normalizedList[0].id;
      }
      dom.selectCards.innerHTML = normalizedList
        .map((hero) => renderHeroCardMarkup(hero, hero.id === selectedHeroId))
        .join('');
    } else {
      applySelectHighlight(selectedHeroId || cache.heroId || 'knight');
    }

    selectHeroStep1(selectedHeroId, {
      visualStyle: opts?.visualStyle,
      pulseStep2: false,
    });

    if (dom.selectOverlay) {
      dom.selectOverlay.classList.add('is-open');
      dom.selectOverlay.setAttribute('aria-hidden', 'false');
    }
    ensureExternalUiModules();
    startSelectPreviewLoop();
  }

  function hideSelect() {
    stopSelectPreviewLoop();
    if (dom.selectOverlay) {
      dom.selectOverlay.classList.remove('is-open');
      dom.selectOverlay.setAttribute('aria-hidden', 'true');
    }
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
    selectedHeroId = normalized.id;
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
    dom, callbacks, listen, syncTormentAndBossRushUi, setCachedHeroesMeta: (meta) => { cachedHeroesMeta = meta; },
    hideSelect, hideUpgrades, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal,
  });

  if (dom.selectCards) {
    listen(dom.selectCards, 'click', (e) => {
      const card = e.target.closest?.('[data-hero-id]');
      if (!card) return;
      selectHeroStep1(card.dataset.heroId, { pulseStep2: true });
    });

    listen(dom.selectCards, 'dblclick', (e) => {
      const card = e.target.closest?.('[data-hero-id]');
      if (!card) return;
      selectHeroStep1(card.dataset.heroId, { pulseStep2: true, focusStep2: true });
    });

    listen(dom.selectCards, 'keydown', (e) => {
      const card = e.target.closest?.('[data-hero-id]');
      if (!card) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        selectHeroStep1(card.dataset.heroId, { pulseStep2: true, focusStep2: true });
      } else if (e.key === ' ') {
        e.preventDefault();
        selectHeroStep1(card.dataset.heroId, { pulseStep2: true });
      }
    });
  }

  if (dom.selectModelCards) {
    listen(dom.selectModelCards, 'click', (e) => {
      const card = e.target.closest?.('[data-visual-style]');
      if (!card) return;
      selectVisualStyleFromUI(card.dataset.visualStyle);
    });

    listen(dom.selectModelCards, 'dblclick', (e) => {
      const card = e.target.closest?.('[data-visual-style]');
      if (!card) return;
      const chosenStyle = selectVisualStyleFromUI(card.dataset.visualStyle);
      confirmHeroSelection(selectedHeroId, chosenStyle);
    });

    listen(dom.selectModelCards, 'keydown', (e) => {
      const card = e.target.closest?.('[data-visual-style]');
      if (!card) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosenStyle = selectVisualStyleFromUI(card.dataset.visualStyle);
        confirmHeroSelection(selectedHeroId, chosenStyle);
      } else if (e.key === ' ') {
        e.preventDefault();
        selectVisualStyleFromUI(card.dataset.visualStyle);
      }
    });
  }

  listen(dom.btnEnterArena, 'click', () => {
    dom.btnEnterArena.blur();
    confirmHeroSelection(selectedHeroId, selectedVisualStyle);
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
    stopSelectPreviewLoop();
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
