import { confirmDialog, isConfirmDialogOpen } from './confirm-dialog.js';
import { focusDialog, releaseDialogFocus, cycleDialogFocus } from './dialog-focus.js';
import { setText, setAttr } from './dom-set.js';
import { DEFAULT_MOUSE_BINDS, MOUSE_BUTTON_ROWS, VALID_BIND_VALUES, FALLBACK_GAMEPAD_BINDS, FALLBACK_GAMEPAD_BUTTON_LABELS, XBOX_CHIP_LABELS, XBOX_ACTION_ROWS, XBOX_ACTION_KEY_SET, normalizeMouseBinds } from './hud/bindsConfig.js';
import { escapeHtml, clamp, formatHpInt, formatDuration, shortResourceTag, normalizeClearedCount, TORMENT_NAMES } from './hud/format.js';
import { DEFAULT_HEROES } from './hud/heroCatalog.js';
import { VALID_VISUAL_STYLES, normalizeVisualStyleId, SLOT_KEYS, normalizeHeroMeta, normalizeHeroesCollection, buildFiveSlots, resolveModelListAndDescriptions } from './hud/heroMeta.js';
import { computeQuestCompassArrow, renderUpgradeCardsMarkup, renderStatusTagsHtml, parseInteractPrompt, renderMapRegionsHtml, renderFastTravelHtml, resolveDayPhaseFromSnapshot } from './hud/hudMarkup.js';
import { resolveFarmMaterialsList, renderMaterialsPillsHtml, normalizeItemRarity, renderInvStatsBarHtml, renderEquippedSlotsHtml, renderBackpackGridHtml, renderStashGridHtml } from './hud/itemMarkup.js';
import { DEFAULT_BLACKSMITH_OFFERS, DEFAULT_ALCHEMIST_OFFERS, formatQuestReward, resolveNpcRole, NEXT_FUSE_RARITY, collectEnchantCandidates, collectFuseBackpack, renderNpcContentHtml } from './hud/npcMarkup.js';
import { HERO_PORTRAITS, NPC_PORTRAITS } from './hud/portraits.js';
import { renderHeroCardMarkup, renderModelCardsMarkup, drawOrganicPreviewOnCanvas } from './hud/selectMarkup.js';

export function createHUD(callbacks = {}) {
  const cleanups = [];
  const listen = (el, type, fn, opts) => {
    if (!el || !el.addEventListener) return;
    el.addEventListener(type, fn, opts);
    cleanups.push(() => el.removeEventListener?.(type, fn, opts));
  };

  const dom = {
    hudOverlay: document.getElementById('hud-overlay'),
    heroPortrait: document.getElementById('hero-portrait'),
    heroPortraitFallback: document.getElementById('hero-portrait-fallback'),
    heroPortraitCanvas: document.getElementById('hero-portrait-canvas'),
    heroName: document.getElementById('hero-name'),
    heroLevel: document.getElementById('hero-level'),
    defenseBadge: document.getElementById('defense-badge'),
    hpRow: document.querySelector('.vital-hp'),
    hpTrack: document.querySelector('.vital-hp .bar-track'),
    hpFill: document.getElementById('hp-fill'),
    hpText: document.getElementById('hp-text'),
    resourceLabel: document.getElementById('resource-label'),
    resourceTrack: document.querySelector('.vital-resource .bar-track'),
    resourceFill: document.getElementById('resource-fill'),
    resourceText: document.getElementById('resource-text'),
    xpTrack: document.querySelector('.xp-track'),
    xpFill: document.getElementById('xp-fill'),
    xpText: document.getElementById('xp-text'),
    goldValue: document.getElementById('gold-value'),
    coresPill: document.getElementById('cores-pill'),
    coresValue: document.getElementById('cores-value'),
    upgradesPill: document.getElementById('upgrades-pill'),
    upgradesCount: document.getElementById('upgrades-count'),
    questTracker: document.getElementById('quest-tracker'),
    questTag: document.getElementById('quest-tag'),
    questProgress: document.getElementById('quest-progress'),
    questTitle: document.getElementById('quest-title'),
    questGuideRow: document.getElementById('quest-guide-row'),
    questDirArrow: document.getElementById('quest-dir-arrow'),
    questGuideHint: document.getElementById('quest-guide-hint'),
    questReward: document.getElementById('quest-reward'),
    zoneBannerPill: document.getElementById('zone-banner-pill'),
    zoneBannerName: document.getElementById('zone-banner-name'),
    zoneLevelBadge: document.getElementById('zone-level-badge'),
    dungeonHudMetrics: document.getElementById('dungeon-hud-metrics'),
    biomeWrap: document.getElementById('biome-wrap'),
    biomeValue: document.getElementById('biome-value'),
    dungeonRoomLabel: document.getElementById('dungeon-room-label'),
    waveValue: document.getElementById('wave-value'),
    killsWrap: document.getElementById('kills-wrap'),
    killsValue: document.getElementById('kills-value'),
    aliveWrap: document.getElementById('alive-wrap'),
    aliveLabel: document.getElementById('alive-label'),
    aliveValue: document.getElementById('alive-value'),
    timeWrap: document.getElementById('time-wrap'),
    runTimeValue: document.getElementById('run-time-value'),
    comboBadge: document.getElementById('combo-badge'),
    hudEnvPills: document.getElementById('hud-env-pills'),
    dayPhasePill: document.getElementById('day-phase-pill'),
    tormentPill: document.getElementById('torment-pill'),
    bossRushPill: document.getElementById('boss-rush-pill'),
    gamepadPill: document.getElementById('gamepad-pill'),
    bossHud: document.getElementById('boss-hud'),
    bossName: document.getElementById('boss-name'),
    bossTitle: document.getElementById('boss-title'),
    bossEnragedBadge: document.getElementById('boss-enraged-badge'),
    bossStaggeredBadge: document.getElementById('boss-staggered-badge'),
    bossHpText: document.getElementById('boss-hp-text'),
    bossHpFill: document.getElementById('boss-hp-fill'),
    bossPostureWrap: document.getElementById('boss-posture-wrap'),
    bossPostureFill: document.getElementById('boss-posture-fill'),
    bossPostureText: document.getElementById('boss-posture-text'),
    bossStatuses: document.getElementById('boss-statuses'),
    targetPanel: document.getElementById('target-panel'),
    targetName: document.getElementById('target-name'),
    targetKind: document.getElementById('target-kind'),
    targetHpText: document.getElementById('target-hp-text'),
    targetHpFill: document.getElementById('target-hp-fill'),
    targetPostureWrap: document.getElementById('target-posture-wrap'),
    targetPostureFill: document.getElementById('target-posture-fill'),
    targetStatuses: document.getElementById('target-statuses'),
    btnMap: document.getElementById('btn-map'),
    btnInventory: document.getElementById('btn-inventory'),
    btnMenu: document.getElementById('btn-menu'),
    menuOverlay: document.getElementById('menu-overlay'),
    menuModal: document.getElementById('menu-modal'),
    btnMenuClose: document.getElementById('btn-menu-close'),
    btnMouse: document.getElementById('btn-mouse'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnMute: document.getElementById('btn-mute'),
    btnRespawn: document.getElementById('btn-respawn'),
    btnSwitchHero: document.getElementById('btn-switch-hero'),
    minimapWrap: document.getElementById('minimap-wrap'),
    minimapCanvas: document.getElementById('minimap-canvas'),
    zoneName: document.getElementById('zone-name'),
    dungeonsProgress: document.getElementById('dungeons-progress'),
    interactPrompt: document.getElementById('interact-prompt'),
    interactKey: document.getElementById('interact-key'),
    interactText: document.getElementById('interact-text'),
    banner: document.getElementById('hud-banner'),
    bannerText: document.getElementById('hud-banner-text'),
    potionBar: document.getElementById('potion-bar'),
    btnPotionHp: document.getElementById('btn-potion-hp'),
    potionHpCount: document.getElementById('potion-hp-count'),
    btnPotionMp: document.getElementById('btn-potion-mp'),
    potionMpCount: document.getElementById('potion-mp-count'),
    btnSprint: document.getElementById('btn-sprint'),
    sprintStateText: document.getElementById('sprint-state-text'),
    btnStance: document.getElementById('btn-stance'),
    stanceLabel: document.getElementById('stance-label'),
    actionBar: document.getElementById('action-bar'),
    titleOverlay: document.getElementById('title-overlay'),
    btnPlay: document.getElementById('btn-play'),
    btnContinue: document.getElementById('btn-continue'),
    btnBossRush: document.getElementById('btn-boss-rush'),
    titleTormentSelector: document.getElementById('title-torment-selector'),
    continueSummary: document.getElementById('continue-summary'),
    recRunsPlayed: document.getElementById('rec-runs-played'),
    recBestWave: document.getElementById('rec-best-wave'),
    recMaxCombo: document.getElementById('rec-max-combo'),
    recTotalKills: document.getElementById('rec-total-kills'),
    recBestTime: document.getElementById('rec-best-time'),
    recTotalGold: document.getElementById('rec-total-gold'),
    recDungeonsCleared: document.getElementById('rec-dungeons-cleared'),
    recBossRush: document.getElementById('rec-boss-rush'),
    selectOverlay: document.getElementById('select-overlay'),
    selectModal: document.getElementById('select-modal'),
    selectStepPill1: document.getElementById('step-pill-1'),
    selectStepPill2: document.getElementById('step-pill-2'),
    selectClassStep: document.getElementById('select-class-step'),
    selectCards: document.getElementById('select-cards'),
    selectVisualStep: document.getElementById('select-visual-step'),
    selectVisualHeroName: document.getElementById('select-visual-hero-name'),
    selectModelCards: document.getElementById('select-model-cards'),
    selectChoicePill: document.getElementById('select-choice-pill'),
    btnEnterArena: document.getElementById('btn-enter-arena'),
    upgradeDock: document.getElementById('upgrade-dock'),
    upgradeEyebrow: document.getElementById('upgrade-eyebrow'),
    upgradeQueueBadge: document.getElementById('upgrade-queue-badge'),
    upgradeCards: document.getElementById('upgrade-cards'),
    mouseOverlay: document.getElementById('mouse-overlay'),
    tabControlsMouse: document.getElementById('tab-controls-mouse'),
    tabControlsXbox: document.getElementById('tab-controls-xbox'),
    controlsPanelMouse: document.getElementById('controls-panel-mouse'),
    controlsPanelXbox: document.getElementById('controls-panel-xbox'),
    mouseBindRows: document.getElementById('mouse-bind-rows'),
    gamepadStatusPill: document.getElementById('gamepad-status-pill'),
    xboxBindRows: document.getElementById('xbox-bind-rows'),
    xboxCaptureBox: document.getElementById('xbox-capture-box'),
    xboxCapturePrompt: document.getElementById('xbox-capture-prompt'),
    btnXboxCancelCapture: document.getElementById('btn-xbox-cancel-capture'),
    xboxButtonChips: document.getElementById('xbox-button-chips'),
    controlsFooterHint: document.getElementById('controls-footer-hint'),
    btnMouseReset: document.getElementById('btn-mouse-reset'),
    btnMouseDone: document.getElementById('btn-mouse-done'),
    mapOverlay: document.getElementById('map-overlay'),
    worldMapCanvas: document.getElementById('worldmap-canvas'),
    mapZoneBadge: document.getElementById('map-zone-badge'),
    mapDungeonProgress: document.getElementById('map-dungeon-progress'),
    btnMapBossRush: document.getElementById('btn-map-boss-rush'),
    mapTormentSelector: document.getElementById('map-torment-selector'),
    mapRegionsList: document.getElementById('map-regions-list'),
    mapFastTravelList: document.getElementById('map-fast-travel-list'),
    btnMapClose: document.getElementById('btn-map-close'),
    inventoryOverlay: document.getElementById('inventory-overlay'),
    invStatsBar: document.getElementById('inv-stats-bar'),
    invMaterialsBar: document.getElementById('inv-materials-bar'),
    invEquippedSlots: document.getElementById('inv-equipped-slots'),
    invBagCount: document.getElementById('inv-bag-count'),
    invBackpackGrid: document.getElementById('inv-backpack-grid'),
    btnInventoryClose: document.getElementById('btn-inventory-close'),
    npcOverlay: document.getElementById('npc-overlay'),
    npcPortrait: document.getElementById('npc-portrait'),
    npcRoleTag: document.getElementById('npc-role-tag'),
    npcName: document.getElementById('npc-name'),
    npcSubtitle: document.getElementById('npc-subtitle'),
    npcGoldValue: document.getElementById('npc-gold-value'),
    npcCoresValue: document.getElementById('npc-cores-value'),
    npcMaterialsRow: document.getElementById('npc-materials-row'),
    npcContent: document.getElementById('npc-content'),
    btnNpcClose: document.getElementById('btn-npc-close'),
    stashOverlay: document.getElementById('stash-overlay'),
    stashGoldValue: document.getElementById('stash-gold-value'),
    stashCoresValue: document.getElementById('stash-cores-value'),
    stashBagCount: document.getElementById('stash-bag-count'),
    stashBagGrid: document.getElementById('stash-bag-grid'),
    stashVaultCount: document.getElementById('stash-vault-count'),
    stashVaultGrid: document.getElementById('stash-vault-grid'),
    btnStashClose: document.getElementById('btn-stash-close'),
  };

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
  let latestMaterials = { slime_gel: 0, bone_shard: 0, frost_essence: 0, ember_dust: 0 };
  let latestMinimapGuide = null;
  let lastMinimapData = null;
  let selectPreviewTimer = null;
  let selectPreviewClock = 0;
  let lastSavedRun = null;
  let activeUpgradeCards = [];
  let activeMapCampfires = [];
  let lastInvState = null;
  let activeBagItems = [];
  let lastNpcState = null;
  let activeNpcRole = 'commander';
  let activeNpcOffers = [];
  let activeNpcQuest = null;
  let activeBlacksmithTab = 'forge';
  let bsSelectedTargetKey = '';
  let bsSelectedElement = 'fire';
  let bsSelectedFuseIndices = [];
  let activeEnchantCandidates = [];
  let activeFuseBag = [];
  let lastStashState = null;
  let activeStashBag = [];
  let activeStashVault = [];
  let currentTormentLevel = 0;
  let currentUnlockedTorment = 0;
  let currentBossRushUnlocked = false;
  let currentMouseBinds = { ...DEFAULT_MOUSE_BINDS };
  let activeControlsTab = 'mouse';
  let currentGamepadBinds = { ...FALLBACK_GAMEPAD_BINDS };
  let currentGamepadStatus = { connected: false, name: '' };
  let capturingXboxAction = null;
  let lastXboxCaptureFeedback = '';
  let bannerTimer = null;
  let comboPopTimer = null;
  let terrainOffscreen = null;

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
        if (storageNewlyReady && dom.mouseOverlay?.classList.contains('is-open') && activeControlsTab === 'xbox') {
          currentGamepadBinds = normalizeGamepadBindsLocal(currentGamepadBinds);
          renderXboxBindRows();
        }
        if (inventoryNewlyReady) {
          if (dom.inventoryOverlay?.classList.contains('is-open')) {
            renderInventoryContents(lastInvState || {}, true);
          }
          if (dom.npcOverlay?.classList.contains('is-open')) {
            renderNpcModalContents(lastNpcState || {});
          }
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
    if (!dom.btnStance) return;
    const hId = String(heroId || cache.heroId || 'knight').toLowerCase();
    const stanceVal = rawStance != null ? String(rawStance).toLowerCase() : '';
    const isStanceHero =
      hId === 'paladin' || hId === 'necromancer' || hId === 'cleric' || Boolean(stanceVal);

    dom.btnStance.classList.toggle('is-hidden', !isStanceHero);
    setAttr(dom.btnStance, 'aria-hidden', isStanceHero ? 'false' : 'true');
    if (!isStanceHero) return;

    let labelText = stanceVal ? stanceVal.toUpperCase().replace(/_/g, '+') : 'STANCE';
    let isAlt = false;
    let tooltip = 'Swap Weapon Stance (X)';
    let canonicalStance = stanceVal || 'default';

    if (hId === 'paladin') {
      isAlt = stanceVal === 'sword_shield' || stanceVal === 'sword-shield' || stanceVal === 'shield';
      canonicalStance = isAlt ? 'sword_shield' : 'hammer';
      labelText = isAlt ? 'SWORD+SHIELD' : '2H HAMMER';
      tooltip = isAlt
        ? 'Sword+Shield Stance (+15% Atk Spd, +12% Move, +15% Mitigation) · [X] 2H Hammer'
        : '2H Celestial Hammer Stance (+18% Melee Dmg, +30% Posture) · [X] Sword+Shield';
    } else if (hId === 'necromancer') {
      isAlt = stanceVal === 'staff';
      canonicalStance = isAlt ? 'staff' : 'scythe';
      labelText = isAlt ? 'STAFF+ORB' : '2H SCYTHE';
      tooltip = isAlt
        ? 'Ossuary Staff + Phylactery (+15% Bolt Speed, +2s Curse) · [X] 2H Scythe'
        : '2H Bone Scythe (+15% Soul Harvest Reach & Detonation) · [X] Staff+Orb';
    } else if (hId === 'cleric') {
      isAlt = stanceVal === 'censer';
      canonicalStance = isAlt ? 'censer' : 'holy_bow';
      labelText = isAlt ? 'SUN CENSER' : 'HOLY BOW';
      tooltip = isAlt
        ? 'Solar Sun-Censer + Chalice (+20% Sanctuary Heal) · [X] Holy Bow'
        : 'Hard-Light Holy Bow (+15% Solar Piercer Dmg & Fast Arrows) · [X] Sun Censer';
    }

    dom.btnStance.classList.remove(
      'stance-paladin',
      'stance-necromancer',
      'stance-cleric',
      'is-primary-stance',
      'is-alt-stance',
      'is-hammer',
      'is-sword-shield'
    );
    if (hId === 'paladin' || hId === 'necromancer' || hId === 'cleric') {
      dom.btnStance.classList.add(`stance-${hId}`);
    }
    dom.btnStance.classList.add(isAlt ? 'is-alt-stance' : 'is-primary-stance');
    if (hId === 'paladin') {
      dom.btnStance.classList.add(isAlt ? 'is-sword-shield' : 'is-hammer');
    }
    dom.btnStance.dataset.stance = canonicalStance;
    dom.btnStance.setAttribute('aria-pressed', isAlt ? 'true' : 'false');
    if (dom.btnStance.title !== tooltip) {
      dom.btnStance.title = tooltip;
    }
    if (dom.stanceLabel && dom.stanceLabel.textContent !== labelText) {
      dom.stanceLabel.textContent = labelText;
    }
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
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      if (!slotDom.mouseBadgeEl) continue;
      const slotKey = String(slotDom.el.dataset.actionKey || activeSlotsMeta[i]?.key || SLOT_KEYS[i]);
      const matched = MOUSE_BUTTON_ROWS
        .filter((row) => currentMouseBinds[row.key] === slotKey)
        .map((row) => row.badge);
      const text = matched.join('/');
      if (slotDom.mouseBadgeEl.textContent !== text) {
        slotDom.mouseBadgeEl.textContent = text;
      }
    }
  }

  function normalizeGamepadBindsLocal(raw) {
    if (typeof externalStorageMod?.sanitizeGamepadBinds === 'function') {
      return externalStorageMod.sanitizeGamepadBinds(raw);
    }
    const base = externalStorageMod?.DEFAULT_GAMEPAD_BINDS || FALLBACK_GAMEPAD_BINDS;
    const next = { ...base };
    if (raw && typeof raw === 'object') {
      for (const { key } of XBOX_ACTION_ROWS) {
        const v = raw[key];
        if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 15) {
          next[key] = v;
        } else if (typeof v === 'string' && v.trim() !== '') {
          const n = Number(v.trim());
          if (Number.isInteger(n) && n >= 0 && n <= 15) {
            next[key] = n;
          }
        }
      }
    }
    return next;
  }

  function formatXboxButtonText(btnIndex) {
    if (typeof externalStorageMod?.formatGamepadButton === 'function') {
      return externalStorageMod.formatGamepadButton(btnIndex);
    }
    if (typeof btnIndex === 'number' && Number.isInteger(btnIndex) && btnIndex >= 0 && btnIndex <= 15) {
      const labels = externalStorageMod?.GAMEPAD_BUTTON_LABELS || FALLBACK_GAMEPAD_BUTTON_LABELS;
      return labels[btnIndex] || `Btn ${btnIndex}`;
    }
    return '—';
  }

  function renderGamepadStatusUI() {
    const connected = Boolean(currentGamepadStatus.connected);
    const padName = currentGamepadStatus.name || 'Xbox Wireless Controller';
    if (dom.gamepadPill) {
      dom.gamepadPill.classList.toggle('is-hidden', !connected);
      if (connected && currentGamepadStatus.name) {
        const pillTitle = `Xbox Controller: ${currentGamepadStatus.name}`;
        if (dom.gamepadPill.title !== pillTitle) dom.gamepadPill.title = pillTitle;
      }
    }
    if (dom.gamepadStatusPill) {
      dom.gamepadStatusPill.classList.toggle('is-connected', connected);
      const nextText = connected
        ? `Xbox conectado: ${padName}`
        : 'Nenhum controle detectado — conecte e aperte um botão';
      if (dom.gamepadStatusPill.textContent !== nextText) {
        dom.gamepadStatusPill.textContent = nextText;
      }
    }
  }

  function setGamepadStatus(status) {
    const nextConnected = Boolean(status && status.connected);
    const nextName = status && status.name ? String(status.name).trim() : '';
    if (
      nextConnected === currentGamepadStatus.connected &&
      nextName === currentGamepadStatus.name
    ) {
      return;
    }
    currentGamepadStatus = { connected: nextConnected, name: nextName };
    renderGamepadStatusUI();
  }

  function renderXboxCaptureSection() {
    const capturing = Boolean(capturingXboxAction);
    const activeActionMeta = capturing
      ? XBOX_ACTION_ROWS.find((r) => r.key === capturingXboxAction)
      : null;

    if (dom.xboxCaptureBox) {
      dom.xboxCaptureBox.classList.toggle('is-capturing', capturing);
    }
    if (dom.btnXboxCancelCapture) {
      dom.btnXboxCancelCapture.classList.toggle('is-hidden', !capturing);
    }
    if (dom.xboxCapturePrompt) {
      if (capturing && activeActionMeta) {
        dom.xboxCapturePrompt.textContent =
          `[${activeActionMeta.label}] Aperte um botão no controle Xbox (ou escolha abaixo / Esc cancela)...`;
      } else {
        dom.xboxCapturePrompt.textContent =
          lastXboxCaptureFeedback ||
          'Clique em uma ação acima para remapear no controle Xbox ou selecionar um botão.';
      }
    }
    if (dom.xboxButtonChips) {
      dom.xboxButtonChips.classList.toggle('is-hidden', !capturing);
      if (capturing) {
        const currentBtnIdx = currentGamepadBinds[capturingXboxAction];
        const btnOwners = new Map();
        for (const row of XBOX_ACTION_ROWS) {
          btnOwners.set(currentGamepadBinds[row.key], row.label);
        }
        dom.xboxButtonChips.innerHTML = XBOX_CHIP_LABELS.map((chipLabel, idx) => {
          const ownerLabel = btnOwners.get(idx);
          const isCurrent = idx === currentBtnIdx;
          const isInUse = !isCurrent && Boolean(ownerLabel);
          const cls = `xbox-chip-btn${isCurrent ? ' is-current' : isInUse ? ' is-in-use' : ''}`;
          const fullLabel = formatXboxButtonText(idx);
          const title = isCurrent
            ? `${fullLabel} (atual)`
            : isInUse
              ? `${fullLabel} — atribuído a ${ownerLabel} (irá trocar)`
              : `Atribuir ${fullLabel}`;
          return `
            <button
              type="button"
              class="${cls}"
              data-xbox-chip="${idx}"
              title="${escapeHtml(title)}"
            >
              ${escapeHtml(chipLabel)}
            </button>
          `;
        }).join('');
      } else {
        dom.xboxButtonChips.innerHTML = '';
      }
    }
  }

  function renderXboxBindRows() {
    renderGamepadStatusUI();
    if (dom.xboxBindRows) {
      dom.xboxBindRows.innerHTML = XBOX_ACTION_ROWS.map((row) => {
        const btnIdx = currentGamepadBinds[row.key];
        const isCapturing = capturingXboxAction === row.key;
        const btnLabel = isCapturing ? 'APERTE...' : formatXboxButtonText(btnIdx);
        return `
          <button
            type="button"
            class="xbox-row${isCapturing ? ' is-capturing' : ''}"
            data-xbox-action="${escapeHtml(row.key)}"
            role="listitem"
            aria-pressed="${isCapturing ? 'true' : 'false'}"
            title="Clique para remapear ${escapeHtml(row.label)}"
          >
            <span class="xbox-row-meta">
              <span class="xbox-row-label">${escapeHtml(row.label)}</span>
              <span class="xbox-row-sub">${escapeHtml(row.sub)}</span>
            </span>
            <span class="xbox-btn-pill">${escapeHtml(btnLabel)}</span>
          </button>
        `;
      }).join('');
    }
    renderXboxCaptureSection();
  }

  function assignXboxButton(actionKey, rawBtnIndex) {
    if (!XBOX_ACTION_KEY_SET.has(actionKey)) return false;
    const btnIndex = Number(rawBtnIndex);
    if (!Number.isInteger(btnIndex) || btnIndex < 0 || btnIndex > 15) return false;

    const actionMeta = XBOX_ACTION_ROWS.find((r) => r.key === actionKey);
    const prevBtn = currentGamepadBinds[actionKey];
    const next = { ...currentGamepadBinds };
    let swappedLabel = '';
    for (const row of XBOX_ACTION_ROWS) {
      if (row.key !== actionKey && next[row.key] === btnIndex) {
        next[row.key] = prevBtn;
        swappedLabel = row.label;
        break;
      }
    }
    next[actionKey] = btnIndex;
    currentGamepadBinds = normalizeGamepadBindsLocal(next);
    capturingXboxAction = null;

    const newBtnLabel = formatXboxButtonText(btnIndex);
    if (swappedLabel) {
      lastXboxCaptureFeedback = `Trocado: ${actionMeta?.label || actionKey} → ${newBtnLabel} (${swappedLabel} → ${formatXboxButtonText(prevBtn)})`;
    } else {
      lastXboxCaptureFeedback = `Atribuído: ${actionMeta?.label || actionKey} → ${newBtnLabel}`;
    }

    renderXboxBindRows();
    callbacks.onChangeGamepadBinds?.({ ...currentGamepadBinds });
    return true;
  }

  function setGamepadBinds(binds) {
    currentGamepadBinds = normalizeGamepadBindsLocal(binds);
    if (dom.mouseOverlay?.classList.contains('is-open') && activeControlsTab === 'xbox') {
      renderXboxBindRows();
    }
  }

  function isGamepadCapturing() {
    return Boolean(
      dom.mouseOverlay?.classList.contains('is-open') &&
      activeControlsTab === 'xbox' &&
      capturingXboxAction
    );
  }

  function applyCapturedGamepadButton(buttonIndex) {
    if (!isGamepadCapturing()) return false;
    return assignXboxButton(capturingXboxAction, buttonIndex);
  }

  function setControlsTab(tabId) {
    const nextTab = tabId === 'xbox' ? 'xbox' : 'mouse';
    if (nextTab !== 'xbox') {
      capturingXboxAction = null;
      lastXboxCaptureFeedback = '';
    }
    activeControlsTab = nextTab;

    if (dom.tabControlsMouse) {
      const active = nextTab === 'mouse';
      dom.tabControlsMouse.classList.toggle('is-active', active);
      dom.tabControlsMouse.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (dom.tabControlsXbox) {
      const active = nextTab === 'xbox';
      dom.tabControlsXbox.classList.toggle('is-active', active);
      dom.tabControlsXbox.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (dom.controlsPanelMouse) {
      dom.controlsPanelMouse.classList.toggle('is-hidden', nextTab !== 'mouse');
    }
    if (dom.controlsPanelXbox) {
      dom.controlsPanelXbox.classList.toggle('is-hidden', nextTab !== 'xbox');
    }
    if (dom.controlsFooterHint) {
      dom.controlsFooterHint.textContent =
        nextTab === 'xbox'
          ? 'Esc cancela captura · Done fecha e salva'
          : 'Escape or Done saves and returns to arena';
    }
    if (nextTab === 'xbox') {
      renderXboxBindRows();
    } else {
      renderMouseBindRows();
    }
  }

  function renderMouseBindRows() {
    if (!dom.mouseBindRows) return;
    const options = [
      ...activeSlotsMeta.map((slot, idx) => ({
        value: String(slot.key || idx + 1),
        label: `${slot.key || idx + 1} · ${slot.name}`,
      })),
      { value: 'none', label: 'Off' },
    ];

    dom.mouseBindRows.innerHTML = MOUSE_BUTTON_ROWS.map((row) => {
      const currentVal = currentMouseBinds[row.key] || 'none';
      const optsHtml = options
        .map(
          (opt) =>
            `<option value="${escapeHtml(opt.value)}"${currentVal === opt.value ? ' selected' : ''}>${escapeHtml(opt.label)}</option>`
        )
        .join('');
      return `
        <div class="mouse-row">
          <span class="mouse-btn-badge">${escapeHtml(row.badge)}</span>
          <div class="mouse-btn-meta">
            <span class="mouse-btn-label">${escapeHtml(row.label)}</span>
            <span class="mouse-btn-hint">${escapeHtml(row.hint)}</span>
          </div>
          <select class="mouse-select" data-mouse-button="${escapeHtml(row.key)}" aria-label="${escapeHtml(row.label)} skill binding">
            ${optsHtml}
          </select>
        </div>
      `;
    }).join('');
  }

  function setMouseBinds(binds) {
    currentMouseBinds = normalizeMouseBinds(binds);
    applyMouseBadgesToActionBar();
    if (dom.mouseOverlay?.classList.contains('is-open')) {
      renderMouseBindRows();
    }
  }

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

  function openMouseConfig(initialTab) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    capturingXboxAction = null;
    lastXboxCaptureFeedback = '';
    ensureExternalUiModules();
    setControlsTab(initialTab === 'xbox' ? 'xbox' : activeControlsTab);
    const wasOpen = Boolean(dom.mouseOverlay?.classList.contains('is-open'));
    if (dom.mouseOverlay) {
      dom.mouseOverlay.classList.add('is-open');
      dom.mouseOverlay.setAttribute('aria-hidden', 'false');
    }
    if (!wasOpen) {
      callbacks.onOpenMouseConfig?.(true);
    }
  }

  function closeMouseConfig() {
    capturingXboxAction = null;
    lastXboxCaptureFeedback = '';
    const wasOpen = Boolean(dom.mouseOverlay?.classList.contains('is-open'));
    if (dom.mouseOverlay) {
      dom.mouseOverlay.classList.remove('is-open');
      dom.mouseOverlay.setAttribute('aria-hidden', 'true');
    }
    if (wasOpen) {
      callbacks.onOpenMouseConfig?.(false);
    }
  }

  function renderMapCanvas(canvas, data, isWorldMap = false) {
    if (!canvas || !data || typeof canvas.getContext !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width || 160;
    const ch = canvas.height || 120;
    const worldW = Math.max(1, Number(data.worldWidth ?? data.width) || 3072);
    const worldH = Math.max(1, Number(data.worldHeight ?? data.height) || 2304);

    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, cw, ch);

    const colors = data.minimapColors || data.colors;
    const cols = Number(data.cols) || 96;
    const rows = Number(data.rows) || 72;
    if (colors && colors.length >= cols * rows && typeof document !== 'undefined' && document.createElement) {
      if (!terrainOffscreen) {
        terrainOffscreen = document.createElement('canvas');
      }
      if (terrainOffscreen.width !== cols || terrainOffscreen.height !== rows) {
        terrainOffscreen.width = cols;
        terrainOffscreen.height = rows;
      }
      const offCtx = terrainOffscreen.getContext?.('2d');
      if (offCtx) {
        const img = offCtx.createImageData(cols, rows);
        const px = img.data;
        for (let i = 0; i < cols * rows; i++) {
          const c = colors[i] >>> 0;
          const j = i * 4;
          px[j] = c & 0xff;
          px[j + 1] = (c >>> 8) & 0xff;
          px[j + 2] = (c >>> 16) & 0xff;
          px[j + 3] = 255;
        }
        offCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(terrainOffscreen, 0, 0, cw, ch);
      }
    } else if (Array.isArray(data.regions)) {
      for (const r of data.regions) {
        if (r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
        const rx = (r.x0 / worldW) * cw;
        const ry = (r.z0 / worldH) * ch;
        const rw = Math.max(2, ((r.x1 - r.x0) / worldW) * cw);
        const rh = Math.max(2, ((r.z1 - r.z0) / worldH) * ch);
        ctx.fillStyle = r.color || 'rgba(46, 62, 92, 0.38)';
        ctx.fillRect(rx, ry, rw, rh);
      }
    }

    const toPx = (wx, wz) => ({
      x: Math.round((clamp(Number(wx) || 0, 0, worldW) / worldW) * cw),
      y: Math.round((clamp(Number(wz) || 0, 0, worldH) / worldH) * ch),
    });

    if (isWorldMap && Array.isArray(data.regions)) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const r of data.regions) {
        if (r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
        const name = String(r.name || '');
        if (!name) continue;
        const cx = ((r.x0 + r.x1) * 0.5 / worldW) * cw;
        const spanZ = r.z1 - r.z0;
        const labelWz = r.z0 < worldH * 0.35
          ? r.z0 + Math.min(135, spanZ * 0.14)
          : r.z1 - Math.min(140, spanZ * 0.14);
        const cy = (labelWz / worldH) * ch;
        const tw = ctx.measureText(name).width + 10;
        ctx.fillStyle = 'rgba(7, 9, 16, 0.72)';
        ctx.fillRect(Math.round(cx - tw * 0.5), Math.round(cy - 8), Math.round(tw), 16);
        ctx.fillStyle = 'rgba(246, 232, 198, 0.94)';
        ctx.fillText(name, cx, cy);
      }
    }

    if (Array.isArray(data.chests)) {
      const sz = isWorldMap ? 5 : 3;
      for (const chst of data.chests) {
        if (chst?.opened) continue;
        const p = toPx(chst.wx, chst.wz);
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - 1, p.y - 1, sz + 2, sz + 2);
        ctx.fillStyle = '#ffd257';
        ctx.fillRect(p.x, p.y, sz, sz);
      }
    }

    // Campfires and dungeon entrances are overworld positions: inside a dungeon they would be ghosts
    const campfires = data.inDungeon ? [] : data.campfires || [];
    for (const cf of campfires) {
      const p = toPx(cf.wx, cf.wz);
      const r = isWorldMap ? 5 : 3;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = cf.unlocked === false ? '#656c80' : '#ff9a36';
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    const dungeons = data.inDungeon ? [] : data.dungeons || data.dungeonEntrances || [];
    for (const dg of dungeons) {
      const p = toPx(dg.wx, dg.wz);
      const r = isWorldMap ? 6 : 4;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 1);
      ctx.lineTo(p.x + r + 1, p.y);
      ctx.lineTo(p.x, p.y + r + 1);
      ctx.lineTo(p.x - r - 1, p.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = dg.cleared ? '#4be08a' : '#b46cff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r, p.y);
      ctx.closePath();
      ctx.fill();
    }

    if (data.portal && data.portal.active !== false) {
      const p = toPx(data.portal.wx, data.portal.wz);
      ctx.strokeStyle = '#63e6ff';
      ctx.lineWidth = isWorldMap ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isWorldMap ? 6 : 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (Array.isArray(data.npcs)) {
      for (const npc of data.npcs) {
        if (!npc) continue;
        const p = toPx(npc.wx, npc.wz);
        const role = String(npc.role || npc.id || npc.name || '').toLowerCase();
        const color = role.includes('blacksmith') || role.includes('garin')
          ? '#ff9c42'
          : role.includes('alchemist') || role.includes('lyra')
            ? '#3de0c8'
            : '#ffd66b';
        const r = isWorldMap ? 3.5 : 2;
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = color;
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        ctx.fillStyle = '#fff5cf';
        ctx.fillRect(p.x - 1, p.y - r, 2, 1);
      }
    }

    const stashMarker = data.stash || data.stashChest;
    if (stashMarker && stashMarker.wx != null && stashMarker.wz != null) {
      const p = toPx(stashMarker.wx, stashMarker.wz);
      const r = isWorldMap ? 3.5 : 2;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = '#f5c74c';
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    const bossShrineMarker = data.bossShrine || data.shrine;
    if (bossShrineMarker && bossShrineMarker.wx != null && bossShrineMarker.wz != null) {
      const p = toPx(bossShrineMarker.wx, bossShrineMarker.wz);
      const r = isWorldMap ? 4.5 : 2.5;
      ctx.strokeStyle = '#ff4d7d';
      ctx.lineWidth = isWorldMap ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd66b';
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }

    const eventsList = Array.isArray(data.events)
      ? data.events
      : data.activeEvent
        ? [data.activeEvent]
        : [];
    if (eventsList.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);
      for (const ev of eventsList) {
        if (!ev || ev.active === false || ev.resolved === true || ev.completed === true) continue;
        const p = toPx(ev.wx, ev.wz);
        const ringR = isWorldMap ? 7 + pulse * 3.5 : 4 + pulse * 2;
        ctx.strokeStyle = '#ff4fd8';
        ctx.lineWidth = isWorldMap ? 2 : 1.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        const d = isWorldMap ? 4 : 2.5;
        ctx.fillStyle = '#05060a';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d - 1);
        ctx.lineTo(p.x + d + 1, p.y);
        ctx.lineTo(p.x, p.y + d + 1);
        ctx.lineTo(p.x - d - 1, p.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd86b';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d);
        ctx.lineTo(p.x + d, p.y);
        ctx.lineTo(p.x, p.y + d);
        ctx.lineTo(p.x - d, p.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (Array.isArray(data.monsters) && isWorldMap) {
      for (const m of data.monsters) {
        if (m.dead || (m.hp !== undefined && m.hp <= 0)) continue;
        const p = toPx(m.wx, m.wz);
        const r = m.isBoss ? 5 : 3;
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = m.isBoss ? '#ff3d63' : '#eb5252';
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      }
    }

    if (data.player) {
      const p = toPx(data.player.wx, data.player.wz);
      const r = isWorldMap ? 5 : 3;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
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

  function computeCollectionSig(state) {
    try {
      return JSON.stringify(state);
    } catch {
      return String(Date.now());
    }
  }

  function renderInventoryContents(invState, force = true) {
    const state = invState && typeof invState === 'object' ? invState : {};
    lastInvState = state;
    const heldMats = state.materials || latestMaterials;
    if (state.materials && typeof state.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...state.materials };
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
      const matList = resolveFarmMaterialsList(externalInventoryMod);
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

    renderInventoryContents(invState || lastInvState || {});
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

  function renderNpcModalContents(npcState) {
    const state = npcState && typeof npcState === 'object' ? npcState : {};
    lastNpcState = state;
    const npcObj = state.npc && typeof state.npc === 'object' ? state.npc : state;
    const role = resolveNpcRole(state);
    activeNpcRole = role;

    const defaultMeta =
      role === 'blacksmith'
        ? { tag: 'BLACKSMITH', name: 'Ferreiro Garin', sub: 'Master Forger' }
        : role === 'alchemist'
          ? { tag: 'ALCHEMIST', name: 'Alquimista Lyra', sub: 'Potion Brewer' }
          : { tag: 'COMMANDER', name: 'Comandante Vane', sub: 'Bastion Guard' };

    if (dom.npcPortrait) {
      dom.npcPortrait.innerHTML = NPC_PORTRAITS[role] || NPC_PORTRAITS.commander;
    }
    if (dom.npcRoleTag) {
      dom.npcRoleTag.textContent = String(npcObj?.roleLabel || defaultMeta.tag).toUpperCase();
    }
    if (dom.npcName) {
      dom.npcName.textContent = npcObj?.name || defaultMeta.name;
    }
    if (dom.npcSubtitle) {
      dom.npcSubtitle.textContent = npcObj?.subtitle || npcObj?.title || defaultMeta.sub;
    }
    const heldMats = state.materials || latestMaterials;
    if (state.materials && typeof state.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...state.materials };
    }
    const farmMaterials = resolveFarmMaterialsList(externalInventoryMod);
    if (dom.npcGoldValue) {
      dom.npcGoldValue.textContent = String(Math.max(0, Math.round(Number(state.gold) || 0)));
    }
    if (dom.npcCoresValue) {
      dom.npcCoresValue.textContent = String(
        Math.max(0, Math.round(Number(state.crystalCores ?? state.cores) || 0))
      );
    }
    if (dom.npcMaterialsRow) {
      const showMats = role === 'blacksmith' || role === 'alchemist';
      dom.npcMaterialsRow.classList.toggle('is-hidden', !showMats);
      dom.npcMaterialsRow.innerHTML = showMats
        ? renderMaterialsPillsHtml(heldMats, farmMaterials, '')
        : '';
    }

    if (role === 'blacksmith') {
      activeNpcOffers = Array.isArray(state.offers)
        ? state.offers
        : Array.isArray(state.upgrades)
          ? state.upgrades
          : DEFAULT_BLACKSMITH_OFFERS;
      activeNpcQuest = null;
      activeEnchantCandidates = collectEnchantCandidates(state, lastInvState);
      if (!activeEnchantCandidates.some((c) => c.key === bsSelectedTargetKey)) {
        bsSelectedTargetKey = activeEnchantCandidates[0]?.key || '';
      }
      activeFuseBag = collectFuseBackpack(state, lastInvState);
      bsSelectedFuseIndices = bsSelectedFuseIndices.filter((idx) => {
        const it = activeFuseBag[idx];
        return it && NEXT_FUSE_RARITY[normalizeItemRarity(it.rarity)];
      });
      if (bsSelectedFuseIndices.length > 0) {
        const firstRarity = normalizeItemRarity(activeFuseBag[bsSelectedFuseIndices[0]].rarity);
        bsSelectedFuseIndices = bsSelectedFuseIndices.filter(
          (idx) => normalizeItemRarity(activeFuseBag[idx].rarity) === firstRarity
        );
      }
    } else if (role === 'alchemist') {
      activeNpcOffers = Array.isArray(state.offers)
        ? state.offers
        : Array.isArray(state.items)
          ? state.items
          : Array.isArray(state.shop)
            ? state.shop
            : DEFAULT_ALCHEMIST_OFFERS;
      activeNpcQuest = null;
      activeEnchantCandidates = [];
      activeFuseBag = [];
    } else {
      activeNpcOffers = [];
      activeNpcQuest = state.quest || state.currentQuest || null;
      activeEnchantCandidates = [];
      activeFuseBag = [];
    }

    if (dom.npcContent) {
      dom.npcContent.innerHTML = renderNpcContentHtml(role, state, {
        tab: activeBlacksmithTab,
        enchantCandidates: activeEnchantCandidates,
        selectedTargetKey: bsSelectedTargetKey,
        selectedElement: bsSelectedElement,
        fuseBag: activeFuseBag,
        selectedFuseIndices: bsSelectedFuseIndices,
        materials: heldMats,
        farmMaterials,
      });
    }
  }

  function openNpcModal(npcState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeStashModal(false);

    const nextRole = resolveNpcRole(npcState || lastNpcState || {});
    if (!dom.npcOverlay?.classList.contains('is-open') || nextRole !== activeNpcRole) {
      activeBlacksmithTab = 'forge';
      bsSelectedFuseIndices = [];
    }

    renderNpcModalContents(npcState || lastNpcState || {});
    if (dom.npcOverlay) {
      dom.npcOverlay.classList.add('is-open');
      dom.npcOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeNpcModal(notify = false) {
    const wasOpen = Boolean(dom.npcOverlay?.classList.contains('is-open'));
    if (dom.npcOverlay) {
      dom.npcOverlay.classList.remove('is-open');
      dom.npcOverlay.setAttribute('aria-hidden', 'true');
    }
    if (wasOpen) {
      activeBlacksmithTab = 'forge';
      bsSelectedFuseIndices = [];
    }
    if (notify && wasOpen) {
      callbacks.onCloseNpc?.();
    }
  }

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
        : Array.isArray(lastInvState?.backpack)
          ? lastInvState.backpack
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

  function formatSavedRunSummary(savedRun) {
    if (!savedRun || typeof savedRun !== 'object') return '';
    const heroRaw = savedRun.heroName || savedRun.heroId || '';
    const heroLabel = heroRaw
      ? String(heroRaw).charAt(0).toUpperCase() + String(heroRaw).slice(1)
      : 'Champion';
    const lvl = Math.max(1, Math.round(Number(savedRun.level) || 1));
    const zone = String(savedRun.zoneName || savedRun.biomeName || 'Bastion Outskirts').trim();
    const gold = Math.max(0, Math.round(Number(savedRun.gold) || 0));
    const cleared = normalizeClearedCount(savedRun.dungeonsCleared);
    const total = Math.max(1, Number(savedRun.totalDungeons) || 3);
    return `${heroLabel} · LVL ${lvl} · ${zone} · ${gold}g · Dungeons ${cleared}/${total}`;
  }

  function showTitle(records, heroesMeta, savedRun) {
    hideSelect();
    hideUpgrades();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);

    let resolvedHeroesMeta = null;
    let resolvedSavedRun = savedRun ?? null;
    if (heroesMeta && typeof heroesMeta === 'object') {
      if (
        Array.isArray(heroesMeta) ||
        heroesMeta.knight ||
        heroesMeta.mage ||
        heroesMeta.ranger ||
        heroesMeta.paladin ||
        heroesMeta.necromancer ||
        heroesMeta.cleric
      ) {
        resolvedHeroesMeta = heroesMeta;
      } else if (
        resolvedSavedRun == null &&
        (heroesMeta.heroId || heroesMeta.heroName || heroesMeta.level != null || heroesMeta.zoneName || heroesMeta.timestamp)
      ) {
        resolvedSavedRun = heroesMeta;
      }
    }
    if (resolvedHeroesMeta) {
      cachedHeroesMeta = resolvedHeroesMeta;
    }

    const rec = records && typeof records === 'object' ? records : {};
    if (dom.recRunsPlayed) {
      dom.recRunsPlayed.textContent = `RUNS: ${Math.max(0, Math.round(Number(rec.runsPlayed) || 0))}`;
    }
    if (dom.recBestWave) {
      dom.recBestWave.textContent = String(Math.max(0, Math.round(Number(rec.bestWave) || 0)));
    }
    if (dom.recMaxCombo) {
      const mc = Math.max(0, Math.round(Number(rec.maxCombo) || 0));
      dom.recMaxCombo.textContent = mc > 0 ? `x${mc}` : '0';
    }
    if (dom.recTotalKills) {
      dom.recTotalKills.textContent = String(Math.max(0, Math.round(Number(rec.totalKills) || 0)));
    }
    if (dom.recBestTime) {
      dom.recBestTime.textContent = formatDuration(rec.bestTimeSec, true);
    }
    if (dom.recTotalGold) {
      dom.recTotalGold.textContent = String(Math.max(0, Math.round(Number(rec.totalGold) || 0)));
    }
    if (dom.recDungeonsCleared) {
      const cleared = normalizeClearedCount(rec.dungeonsCleared);
      const total = Math.max(1, Number(rec.totalDungeons) || 3);
      dom.recDungeonsCleared.textContent = `${cleared}/${total}`;
    }
    if (dom.recBossRush) {
      dom.recBossRush.textContent = formatDuration(rec.bossRushBestSec ?? rec.bestBossRushSec, true);
    }

    lastSavedRun =
      resolvedSavedRun &&
      typeof resolvedSavedRun === 'object' &&
      (resolvedSavedRun.heroId || resolvedSavedRun.heroName || resolvedSavedRun.level != null)
        ? resolvedSavedRun
        : null;

    syncTormentAndBossRushUi({
      tormentLevel: rec.tormentLevel ?? lastSavedRun?.tormentLevel,
      unlockedTorment: rec.unlockedTorment ?? lastSavedRun?.unlockedTorment,
      bossRushUnlocked: rec.bossRushUnlocked ?? lastSavedRun?.bossRushUnlocked,
      dungeonsCleared: rec.dungeonsCleared ?? lastSavedRun?.dungeonsCleared,
    });

    if (dom.btnContinue) {
      dom.btnContinue.classList.toggle('is-hidden', !lastSavedRun);
    }
    if (dom.continueSummary) {
      if (lastSavedRun) {
        dom.continueSummary.textContent = formatSavedRunSummary(lastSavedRun);
        dom.continueSummary.classList.remove('is-hidden');
      } else {
        dom.continueSummary.textContent = '';
        dom.continueSummary.classList.add('is-hidden');
      }
    }

    if (dom.titleOverlay) {
      dom.titleOverlay.classList.add('is-open');
      dom.titleOverlay.setAttribute('aria-hidden', 'false');
    }
    if (lastSavedRun) dom.btnContinue?.focus({ preventScroll: true });
  }

  function hideTitle() {
    if (dom.titleOverlay) {
      dom.titleOverlay.classList.remove('is-open');
      dom.titleOverlay.setAttribute('aria-hidden', 'true');
    }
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
    activeUpgradeCards = Array.isArray(cards) ? cards.slice(0, 3) : [];
    const isMastery = Boolean(levelOrOpts && typeof levelOrOpts === 'object' && levelOrOpts.isMastery);
    let eyebrow = isMastery ? 'SKILL MASTERY!' : 'BLESSING OF THE ARENA';
    let queuedCount = 0;
    if (typeof levelOrOpts === 'number' && Number.isFinite(levelOrOpts)) {
      eyebrow = `LEVEL ${Math.max(1, Math.round(levelOrOpts))} REACHED`;
    } else if (typeof levelOrOpts === 'string' && levelOrOpts.trim()) {
      eyebrow = levelOrOpts.trim().toUpperCase();
    } else if (levelOrOpts && typeof levelOrOpts === 'object') {
      if (levelOrOpts.eyebrow) eyebrow = String(levelOrOpts.eyebrow).trim().toUpperCase();
      else if (levelOrOpts.level != null) {
        const lvlNum = Math.max(1, Math.round(Number(levelOrOpts.level) || 1));
        eyebrow = isMastery ? `SKILL MASTERY · LVL ${lvlNum}!` : `LEVEL ${lvlNum} REACHED`;
      }
      queuedCount = Math.max(0, Math.round(Number(levelOrOpts.queuedCount) || 0));
    }
    if (dom.upgradeEyebrow) {
      dom.upgradeEyebrow.textContent = eyebrow;
    }
    if (dom.upgradeQueueBadge) {
      dom.upgradeQueueBadge.classList.toggle('is-hidden', queuedCount <= 0);
      if (queuedCount > 0) {
        dom.upgradeQueueBadge.textContent = `+${queuedCount} QUEUED`;
      }
    }
    if (dom.upgradeCards) {
      dom.upgradeCards.innerHTML = renderUpgradeCardsMarkup(activeUpgradeCards, isMastery);
    }
    if (dom.upgradeDock) {
      dom.upgradeDock.classList.toggle('is-mastery', isMastery);
      dom.upgradeDock.classList.remove('is-hidden', 'is-open');
      void dom.upgradeDock.offsetWidth;
      dom.upgradeDock.classList.add('is-open');
      dom.upgradeDock.setAttribute('aria-hidden', 'false');
    }
  }

  function hideUpgrades() {
    activeUpgradeCards = [];
    if (dom.upgradeQueueBadge) {
      dom.upgradeQueueBadge.classList.add('is-hidden');
    }
    if (dom.upgradeDock) {
      dom.upgradeDock.classList.remove('is-open', 'is-mastery');
      dom.upgradeDock.classList.add('is-hidden');
      dom.upgradeDock.setAttribute('aria-hidden', 'true');
    }
  }

  function pickUpgradeByIndex(idx) {
    if (idx < 0 || idx >= activeUpgradeCards.length) return;
    const chosenCard = activeUpgradeCards[idx];
    hideUpgrades();
    callbacks.onPickUpgrade?.(chosenCard, idx);
  }

  function setHeroMeta(heroMeta) {
    const normalized = normalizeHeroMeta(heroMeta, heroMeta?.id || heroMeta?.heroId || cache.heroId);
    const resolvedStyle = resolveVisualStyleForHero(normalized.id, heroMeta?.visualStyle);
    visualStyleByHero[normalized.id] = resolvedStyle;
    selectedHeroId = normalized.id;
    applyHeroTheme({ ...normalized, visualStyle: resolvedStyle });
  }

  function resolveActionSlots(skills, isDefending) {
    const resolved = activeSlotsMeta.map((slot) => ({
      ...slot,
      cooldown: 0,
      maxCooldown: 0,
      ready: true,
      active: false,
    }));

    if (Array.isArray(skills) && skills.length > 0) {
      if (skills.length === 5) {
        for (let i = 0; i < 5; i++) {
          const s = skills[i];
          if (!s) continue;
          resolved[i] = {
            ...resolved[i],
            ...s,
            key: s.key != null ? String(s.key) : resolved[i].key,
            name: s.name || resolved[i].name,
            desc: s.desc ?? resolved[i].desc,
            cost: s.cost != null ? Number(s.cost) : resolved[i].cost,
            cooldown: Number(s.cooldown) || 0,
            maxCooldown: Number(s.maxCooldown) || 0,
            ready: s.ready !== undefined ? Boolean(s.ready) : !(Number(s.cooldown) > 0),
            active: Boolean(s.active),
          };
        }
      } else {
        let fallbackIdx = 2;
        for (const s of skills) {
          if (!s) continue;
          const k = s.key != null ? String(s.key).toUpperCase() : '';
          let targetIdx = resolved.findIndex((r) => r.key.toUpperCase() === k);
          if (targetIdx === -1 && s.id) {
            targetIdx = resolved.findIndex((r) => r.id === s.id);
          }
          if (targetIdx === -1 && fallbackIdx < 5) {
            targetIdx = fallbackIdx++;
          }
          if (targetIdx >= 0 && targetIdx < 5) {
            resolved[targetIdx] = {
              ...resolved[targetIdx],
              ...s,
              key: s.key != null ? String(s.key) : resolved[targetIdx].key,
              name: s.name || resolved[targetIdx].name,
              desc: s.desc ?? resolved[targetIdx].desc,
              cost: s.cost != null ? Number(s.cost) : resolved[targetIdx].cost,
              cooldown: Number(s.cooldown) || 0,
              maxCooldown: Number(s.maxCooldown) || 0,
              ready: s.ready !== undefined ? Boolean(s.ready) : !(Number(s.cooldown) > 0),
              active: Boolean(s.active),
            };
          }
        }
      }
    }

    if (isDefending && !resolved[1].active) {
      resolved[1].active = true;
    }

    return resolved;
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

    if (dom.heroLevel) {
      const lvl = Math.max(1, Math.round(Number(snapshot.level) || 1));
      const lvlText = `LVL ${lvl}`;
      if (dom.heroLevel.textContent !== lvlText) dom.heroLevel.textContent = lvlText;
    }

    const maxHp = Math.max(1, Number(snapshot.maxHp) || activeHeroMeta.maxHp || 1);
    const hp = clamp(Number(snapshot.hp) || 0, 0, maxHp);
    const hpPct = (hp / maxHp) * 100;
    if (dom.hpFill) dom.hpFill.style.width = `${hpPct.toFixed(1)}%`;
    setText(dom.hpText, `${formatHpInt(hp)} / ${Math.round(maxHp)}`);
    if (dom.hpRow) dom.hpRow.classList.toggle('is-low-hp', hp > 0 && hp / maxHp <= 0.25);
    setAttr(dom.hpTrack, 'aria-valuemax', String(Math.round(maxHp)));
    setAttr(dom.hpTrack, 'aria-valuenow', String(formatHpInt(hp)));

    const resourceLabel = snapshot.resourceLabel
      ? String(snapshot.resourceLabel).toUpperCase()
      : cache.resourceLabel;
    if (resourceLabel !== cache.resourceLabel) {
      cache.resourceLabel = resourceLabel;
      setText(dom.resourceLabel, resourceLabel);
    }

    const maxRes = Math.max(1, Number(snapshot.maxResource) || activeHeroMeta.maxResource || 1);
    const res = clamp(Number(snapshot.resource) || 0, 0, maxRes);
    const resPct = (res / maxRes) * 100;
    if (dom.resourceFill) dom.resourceFill.style.width = `${resPct.toFixed(1)}%`;
    setText(dom.resourceText, `${Math.round(res)} / ${Math.round(maxRes)}`);
    setAttr(dom.resourceTrack, 'aria-valuemax', String(Math.round(maxRes)));
    setAttr(dom.resourceTrack, 'aria-valuenow', String(Math.round(res)));

    const xpToNext = Math.max(1, Number(snapshot.xpToNext ?? snapshot.maxXp) || 80);
    const xp = clamp(Number(snapshot.xp) || 0, 0, xpToNext);
    const xpPct = (xp / xpToNext) * 100;
    if (dom.xpFill) dom.xpFill.style.width = `${xpPct.toFixed(1)}%`;
    setText(dom.xpText, `${Math.floor(xp)} / ${Math.round(xpToNext)}`);
    setAttr(dom.xpTrack, 'aria-valuemax', String(Math.round(xpToNext)));
    setAttr(dom.xpTrack, 'aria-valuenow', String(Math.floor(xp)));

    if (dom.goldValue) {
      const goldText = String(Math.max(0, Math.round(Number(snapshot.gold) || 0)));
      if (dom.goldValue.textContent !== goldText) dom.goldValue.textContent = goldText;
    }

    const rawCores = snapshot.crystalCores ?? snapshot.cores;
    if (dom.coresPill && dom.coresValue && rawCores !== undefined) {
      const coresNum = Math.max(0, Math.round(Number(rawCores) || 0));
      dom.coresPill.classList.toggle('is-hidden', false);
      const coresText = String(coresNum);
      if (dom.coresValue.textContent !== coresText) dom.coresValue.textContent = coresText;
    }

    if (dom.upgradesPill && dom.upgradesCount) {
      const upgList = Array.isArray(snapshot.upgrades) ? snapshot.upgrades : null;
      const upgCount = upgList ? upgList.length : Math.max(0, Math.round(Number(snapshot.upgradeCount) || 0));
      dom.upgradesPill.classList.toggle('is-hidden', upgCount <= 0);
      if (upgCount > 0) {
        const upgKey = upgList
          ? upgList.map((u) => (typeof u === 'string' ? u : u?.name || u?.title || u?.id || '')).join(', ')
          : `${upgCount} active`;
        if (upgKey !== cache.upgradesKey) {
          cache.upgradesKey = upgKey;
          setText(dom.upgradesCount, String(upgCount));
          dom.upgradesPill.title = `Active Upgrades: ${upgKey}`;
        }
      }
    }

    if (snapshot.materials && typeof snapshot.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...snapshot.materials };
    } else if (snapshot.inventory?.materials && typeof snapshot.inventory.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...snapshot.inventory.materials };
    }

    const qGuide = snapshot.questGuide ?? snapshot.minimapGuide ?? null;
    const rawQuest = snapshot.quest ?? snapshot.quests?.active ?? null;
    const px = Number(
      snapshot.playerPos?.wx ??
      snapshot.wx ??
      snapshot.playerWx ??
      snapshot.minimapData?.player?.wx
    );
    const pz = Number(
      snapshot.playerPos?.wz ??
      snapshot.wz ??
      snapshot.playerWz ??
      snapshot.minimapData?.player?.wz
    );
    // In a dungeon the quest's coordinates and directions are overworld ones: main's scene-aware
    // minimapGuide (the exit portal, or nothing) drives the marker and the compass there
    const inDungeon = Boolean(snapshot.minimapData?.inDungeon);
    const sceneGuide = inDungeon ? snapshot.minimapGuide ?? null : null;
    const guideWx = Number(inDungeon ? sceneGuide?.wx : rawQuest?.guideWx ?? qGuide?.wx ?? qGuide?.guideWx);
    const guideWz = Number(inDungeon ? sceneGuide?.wz : rawQuest?.guideWz ?? qGuide?.wz ?? qGuide?.guideWz);
    if (Number.isFinite(guideWx) && Number.isFinite(guideWz)) {
      latestMinimapGuide = {
        wx: guideWx,
        wz: guideWz,
        label: String(sceneGuide?.label || qGuide?.label || rawQuest?.zoneHint || rawQuest?.title || 'Objetivo'),
      };
    } else if (inDungeon || (qGuide === null && !rawQuest)) {
      latestMinimapGuide = null;
    }

    if (dom.questTracker) {
      const q = rawQuest;
      if (q && typeof q === 'object') {
        const prog = Math.max(0, Math.round(Number(q.progress ?? q.current) || 0));
        const target = Math.max(1, Math.round(Number(q.target ?? q.required ?? q.goal) || 1));
        const completed = Boolean(q.completed || q.readyToTurnIn || q.status === 'ready' || prog >= target);
        dom.questTracker.classList.toggle('is-hidden', false);
        setAttr(dom.questTracker, 'aria-hidden', 'false');
        dom.questTracker.classList.toggle('is-complete', completed);
        if (dom.questTag) {
          const tagTxt = completed ? 'ENTREGAR' : 'OBJETIVO';
          if (dom.questTag.textContent !== tagTxt) dom.questTag.textContent = tagTxt;
        }
        if (dom.questProgress) {
          const pText = completed ? `PRONTO (${Math.min(prog, target)}/${target})` : `${Math.min(prog, target)}/${target}`;
          if (dom.questProgress.textContent !== pText) dom.questProgress.textContent = pText;
        }
        if (dom.questTitle) {
          const qTitle = String(q.title || q.name || q.desc || 'Active Quest');
          if (dom.questTitle.textContent !== qTitle) dom.questTitle.textContent = qTitle;
        }
        // in a dungeon only the scene guide (the exit portal) has a meaningful direction
        const hintText = inDungeon ? String(sceneGuide?.label || '') : String(
          q.actionHint ||
            qGuide?.actionHint ||
            q.zoneHint ||
            qGuide?.zoneHint ||
            (completed ? 'Volte a Bastion Haven (Comandante Vane)' : '')
        ).trim();
        const compass = computeQuestCompassArrow(px, pz, guideWx, guideWz);
        if (dom.questGuideRow) {
          const showGuide = Boolean(hintText || compass);
          dom.questGuideRow.classList.toggle('is-hidden', !showGuide);
          if (showGuide) {
            if (dom.questDirArrow) {
              const arrowStr = compass ? compass.arrow : '→';
              if (dom.questDirArrow.textContent !== arrowStr) dom.questDirArrow.textContent = arrowStr;
            }
            if (dom.questGuideHint) {
              const finalHint = hintText || 'Siga o marcador dourado no mapa';
              if (dom.questGuideHint.textContent !== finalHint) dom.questGuideHint.textContent = finalHint;
            }
          }
        }
        if (dom.questReward) {
          const rStr = completed
            ? 'Recompensa: Comandante Vane'
            : formatQuestReward(q) || '';
          if (dom.questReward.textContent !== rStr) dom.questReward.textContent = rStr;
        }
      } else {
        dom.questTracker.classList.toggle('is-hidden', true);
        setAttr(dom.questTracker, 'aria-hidden', 'true');
        dom.questTracker.classList.toggle('is-complete', false);
      }
    }

    const isDefending = Boolean(snapshot.isDefending);
    if (dom.defenseBadge) {
      setText(
        dom.defenseBadge,
        activeHeroMeta.defenseLabel ||
        (resourceLabel === 'MANA'
          ? 'ARCANE WARD'
          : resourceLabel === 'FOCUS'
            ? 'SHADOW EVASION'
            : resourceLabel === 'FAITH'
              ? 'SACRED AEGIS'
              : resourceLabel === 'SOUL'
                ? 'SOUL WARD'
                : resourceLabel === 'GRACE'
                  ? 'SERAPHIC WARD'
                  : 'SHIELD GUARD')
      );
      dom.defenseBadge.classList.toggle('is-active', isDefending);
      dom.defenseBadge.classList.toggle('is-idle', !isDefending);
      setAttr(dom.defenseBadge, 'aria-hidden', isDefending ? 'false' : 'true');
    }

    const zi = snapshot.zoneInfo && typeof snapshot.zoneInfo === 'object' ? snapshot.zoneInfo : null;
    const isBossRush = Boolean(snapshot.bossRushActive);
    const inOverworld =
      zi && zi.isOverworld !== undefined
        ? Boolean(zi.isOverworld) && !isBossRush
        : !isBossRush && (!snapshot.biomeId || snapshot.biomeId === 'courtyard');

    const zoneTitle = String(zi?.zoneName || snapshot.zoneName || snapshot.biomeName || 'Bastion Haven').trim();
    if (dom.zoneBannerPill) {
      dom.zoneBannerPill.classList.toggle('is-hidden', !inOverworld);
    }
    if (dom.dungeonHudMetrics) {
      dom.dungeonHudMetrics.classList.toggle('is-hidden', inOverworld);
    }

    if (inOverworld) {
      if (dom.zoneBannerName && dom.zoneBannerName.textContent !== zoneTitle) {
        setText(dom.zoneBannerName, zoneTitle);
      }
      if (dom.zoneLevelBadge) {
        const isSafe = Boolean(
          zi?.safeZone ?? (!zi?.levelRange && zoneTitle.toLowerCase().includes('bastion'))
        );
        const levelText = isSafe ? 'Cidade Segura' : String(zi?.levelRange || 'Nv. 1–4');
        if (dom.zoneLevelBadge.textContent !== levelText) {
          setText(dom.zoneLevelBadge, levelText);
        }
        dom.zoneLevelBadge.classList.toggle('is-safe', isSafe);
        dom.zoneLevelBadge.classList.toggle('is-danger', !isSafe);
      }
    } else {
      if (dom.biomeWrap && dom.biomeValue) {
        const prefixLabel = isBossRush ? 'Boss Rush' : (zi?.zoneName || snapshot.zoneName || 'Dungeon');
        dom.biomeWrap.classList.toggle('is-hidden', false);
        if (dom.biomeValue.textContent !== prefixLabel) {
          setText(dom.biomeValue, prefixLabel);
        }
      }
      if (dom.dungeonRoomLabel) {
        const rLabel = isBossRush ? 'Onda' : 'Sala';
        if (dom.dungeonRoomLabel.textContent !== rLabel) {
          setText(dom.dungeonRoomLabel, rLabel);
        }
      }
      const roomNum = zi?.waveLabel ?? snapshot.bossRushWave ?? snapshot.wave ?? 1;
      if (dom.waveValue) {
        const roomStr = String(roomNum);
        if (dom.waveValue.textContent !== roomStr) dom.waveValue.textContent = roomStr;
      }
      const remaining = zi?.enemyCount ?? snapshot.aliveEnemies ?? 0;
      if (dom.aliveWrap && dom.aliveValue) {
        dom.aliveWrap.classList.toggle('is-hidden', false);
        if (dom.aliveLabel && dom.aliveLabel.textContent !== 'Restantes') {
          setText(dom.aliveLabel, 'Restantes');
        }
        const remStr = String(Math.max(0, Math.round(Number(remaining) || 0)));
        if (dom.aliveValue.textContent !== remStr) dom.aliveValue.textContent = remStr;
      }
      if (dom.killsWrap) {
        dom.killsWrap.classList.toggle('is-hidden', true);
      }
      if (dom.timeWrap && dom.runTimeValue) {
        const showTime = isBossRush && typeof snapshot.bossRushTimeSec === 'number';
        dom.timeWrap.classList.toggle('is-hidden', !showTime);
        if (showTime) {
          const formatted = formatDuration(snapshot.bossRushTimeSec, false);
          if (dom.runTimeValue.textContent !== formatted) dom.runTimeValue.textContent = formatted;
        }
      }
    }
    if (dom.killsValue && snapshot.kills != null) {
      setText(dom.killsValue, String(snapshot.kills));
    }

    if (dom.zoneName) {
      const zName = String(zi?.zoneName || snapshot.zoneName || snapshot.biomeName || 'Overworld').trim();
      if (dom.zoneName.textContent !== zName) {
        setText(dom.zoneName, zName);
      }
    }

    if (dom.dungeonsProgress) {
      const cleared = normalizeClearedCount(snapshot.dungeonsCleared);
      const total = Math.max(1, Number(snapshot.totalDungeons) || 3);
      const dgText = `DUNGEONS ${cleared}/${total}`;
      if (dom.dungeonsProgress.textContent !== dgText) {
        setText(dom.dungeonsProgress, dgText);
      }
    }

    if (dom.minimapWrap && snapshot.minimapData) {
      drawMinimap(snapshot.minimapData, { minimapGuide: latestMinimapGuide });
    }

    if (dom.interactPrompt) {
      const parsedPrompt = parseInteractPrompt(snapshot.interactPrompt);
      if (parsedPrompt) {
        dom.interactPrompt.classList.toggle('is-hidden', false);
        setAttr(dom.interactPrompt, 'aria-hidden', 'false');
        if (dom.interactKey && dom.interactKey.textContent !== parsedPrompt.key) {
          setText(dom.interactKey, parsedPrompt.key);
        }
        if (dom.interactText && dom.interactText.textContent !== parsedPrompt.label) {
          setText(dom.interactText, parsedPrompt.label);
        }
      } else {
        dom.interactPrompt.classList.toggle('is-hidden', true);
        setAttr(dom.interactPrompt, 'aria-hidden', 'true');
      }
    }

    const combo = Math.max(0, Math.round(Number(snapshot.combo) || 0));
    if (dom.comboBadge) {
      if (combo > 0) {
        dom.comboBadge.classList.toggle('is-hidden', false);
        setText(dom.comboBadge, `x${combo} COMBO`);
        dom.comboBadge.classList.toggle('is-hot', combo >= 5 && combo < 10);
        dom.comboBadge.classList.toggle('is-blazing', combo >= 10);
        if (combo > cache.combo) {
          dom.comboBadge.classList.remove('is-pop');
          void dom.comboBadge.offsetWidth;
          dom.comboBadge.classList.add('is-pop');
          clearTimeout(comboPopTimer);
          comboPopTimer = setTimeout(() => {
            dom.comboBadge?.classList.remove('is-pop');
          }, 180);
        }
      } else {
        // toggle() leaves the class attribute alone when nothing changes; add()/remove() always rewrite it
        for (const c of ['is-hidden', 'is-hot', 'is-blazing', 'is-pop']) dom.comboBadge.classList.toggle(c, c === 'is-hidden');
      }
    }
    cache.combo = combo;

    const boss = snapshot.boss;
    const hasBoss = Boolean(boss && Number(boss.maxHp) > 0);
    if (dom.bossHud) {
      if (hasBoss) {
        dom.bossHud.classList.toggle('is-hidden', false);
        setAttr(dom.bossHud, 'aria-hidden', 'false');
        const bMax = Math.max(1, Number(boss.maxHp) || 1);
        const bHp = clamp(Number(boss.hp) || 0, 0, bMax);
        const bPct = (bHp / bMax) * 100;

        setText(dom.bossName, boss.name || 'Guardian');
        if (dom.bossTitle) {
          const bTitle = boss.title ? String(boss.title).trim() : '';
          dom.bossTitle.classList.toggle('is-hidden', !bTitle);
          if (bTitle) dom.bossTitle.textContent = bTitle;
        }
        setText(dom.bossHpText, `${formatHpInt(bHp)} / ${Math.round(bMax)}`);
        if (dom.bossHpFill) dom.bossHpFill.style.width = `${bPct.toFixed(1)}%`;

        const rawStatuses = Array.isArray(boss.statuses)
          ? boss.statuses.map((s) => String(s).trim()).filter(Boolean)
          : [];
        const hasEnragedTag = rawStatuses.some((s) => s.toUpperCase() === 'ENRAGED');
        const hasStaggeredTag = rawStatuses.some((s) => s.toUpperCase() === 'STAGGERED');
        const isEnraged = Boolean(boss.enraged) || hasEnragedTag;
        const isStaggered = Boolean(boss.staggered) || hasStaggeredTag;
        dom.bossHud.classList.toggle('is-enraged', isEnraged);
        dom.bossHud.classList.toggle('is-staggered', isStaggered);
        if (dom.bossEnragedBadge) dom.bossEnragedBadge.classList.toggle('is-hidden', !isEnraged);
        if (dom.bossStaggeredBadge) dom.bossStaggeredBadge.classList.toggle('is-hidden', !isStaggered);

        if (dom.bossPostureWrap && dom.bossPostureFill) {
          const pMax = Number(boss.maxPosture) || 0;
          dom.bossPostureWrap.classList.toggle('is-hidden', pMax <= 0);
          if (pMax > 0) {
            const pCur = clamp(Number(boss.posture) || 0, 0, pMax);
            const pPct = (pCur / pMax) * 100;
            dom.bossPostureFill.style.width = `${pPct.toFixed(1)}%`;
            if (dom.bossPostureText) {
              setText(dom.bossPostureText, isStaggered ? 'STAGGERED' : `POSTURE ${Math.round(pCur)}/${Math.round(pMax)}`);
            }
          }
        }

        if (dom.bossStatuses) {
          const bStatuses = rawStatuses.filter((s) => {
            const upper = s.toUpperCase();
            return !(isEnraged && upper === 'ENRAGED') && !(isStaggered && upper === 'STAGGERED');
          });
          const serialized = bStatuses.join('|');
          if (serialized !== cache.bossStatusesKey) {
            cache.bossStatusesKey = serialized;
            dom.bossStatuses.innerHTML = renderStatusTagsHtml(bStatuses);
          }
        }
      } else {
        dom.bossHud.classList.toggle('is-hidden', true);
        setAttr(dom.bossHud, 'aria-hidden', 'true');
      }
    }

    const target = snapshot.targetEnemy;
    const isSameBossTarget =
      hasBoss &&
      target &&
      (Boolean(target.isBoss) ||
        (target.id && boss.id && target.id === boss.id) ||
        String(target.name || '').trim().toLowerCase() === String(boss.name || '').trim().toLowerCase());

    if (dom.targetPanel) {
      if (target && Number(target.maxHp) > 0 && !isSameBossTarget) {
        dom.targetPanel.classList.toggle('is-hidden', false);
        setAttr(dom.targetPanel, 'aria-hidden', 'false');

        const tMax = Math.max(1, Number(target.maxHp) || 1);
        const tHp = clamp(Number(target.hp) || 0, 0, tMax);
        const tPct = (tHp / tMax) * 100;

        setText(dom.targetName, target.name || 'Monster');
        setText(dom.targetHpText, `${formatHpInt(tHp)} / ${Math.round(tMax)}`);
        if (dom.targetHpFill) dom.targetHpFill.style.width = `${tPct.toFixed(1)}%`;

        if (dom.targetKind) {
          const kind = target.kind ? String(target.kind).trim() : '';
          dom.targetKind.classList.toggle('is-hidden', !kind);
          if (kind) {
            setText(dom.targetKind, kind.toUpperCase());
            dom.targetKind.classList.toggle('kind-boss', /boss/i.test(kind));
          }
        }

        if (dom.targetPostureWrap && dom.targetPostureFill) {
          const tpMax = Number(target.maxPosture) || 0;
          dom.targetPostureWrap.classList.toggle('is-hidden', tpMax <= 0);
          if (tpMax > 0) {
            const tpCur = clamp(Number(target.posture) || 0, 0, tpMax);
            dom.targetPostureFill.style.width = `${((tpCur / tpMax) * 100).toFixed(1)}%`;
          }
        }

        if (dom.targetStatuses) {
          const statuses = Array.isArray(target.statuses)
            ? target.statuses.map((s) => String(s).trim()).filter(Boolean)
            : [];
          const serialized = statuses.join('|');
          if (serialized !== cache.targetStatusesKey) {
            cache.targetStatusesKey = serialized;
            dom.targetStatuses.innerHTML = renderStatusTagsHtml(statuses);
          }
        }
      } else {
        dom.targetPanel.classList.toggle('is-hidden', true);
        setAttr(dom.targetPanel, 'aria-hidden', 'true');
      }
    }

    const shortRes = shortResourceTag(resourceLabel);
    const resolvedSlots = resolveActionSlots(snapshot.skills, isDefending);
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      const slot = resolvedSlots[i];
      if (!slot) continue;

      const cd = Math.max(0, Number(slot.cooldown) || 0);
      const maxCd = Math.max(0, Number(slot.maxCooldown) || 0);
      const onCooldown = cd > 0.01;
      const isActive = Boolean(slot.active);
      const isReady = Boolean(slot.ready) && !onCooldown;
      const isInsufficient = !onCooldown && !isReady;
      const cdPct = onCooldown ? (maxCd > 0 ? clamp((cd / maxCd) * 100, 0, 100) : 100) : 0;

      setAttr(slotDom.el, 'data-action-key', String(slot.key));
      setAttr(slotDom.el, 'title', String(slot.desc || slot.name));
      slotDom.el.classList.toggle('is-cooldown', onCooldown);
      slotDom.el.classList.toggle('is-active', isActive);
      slotDom.el.classList.toggle('is-ready', isReady);
      slotDom.el.classList.toggle('is-insufficient', isInsufficient);

      if (slotDom.keyEl && slotDom.keyEl.textContent !== slot.key) {
        slotDom.keyEl.textContent = slot.key;
      }
      if (slotDom.nameEl && slotDom.nameEl.textContent !== slot.name) {
        slotDom.nameEl.textContent = slot.name;
      }
      if (slotDom.costEl) {
        const costLabel = slot.cost > 0 ? `${slot.cost} ${shortRes}` : '';
        if (slotDom.costEl.textContent !== costLabel) {
          slotDom.costEl.textContent = costLabel;
        }
      }
      if (slotDom.cdFill) {
        slotDom.cdFill.style.setProperty('--cd-pct', `${cdPct.toFixed(1)}%`);
      }
      if (slotDom.cdTextEl) {
        const cdLabel = onCooldown ? (cd >= 10 ? `${Math.ceil(cd)}s` : `${cd.toFixed(1)}s`) : '';
        if (slotDom.cdTextEl.textContent !== cdLabel) {
          slotDom.cdTextEl.textContent = cdLabel;
        }
      }
    }

    if (dom.btnMute && snapshot.muted !== undefined) {
      const muted = Boolean(snapshot.muted);
      if (muted !== cache.muted) {
        cache.muted = muted;
        setText(dom.btnMute, muted ? 'Áudio SFX: MUDO' : 'Áudio SFX: ON');
        dom.btnMute.classList.toggle('is-muted', muted);
        setAttr(dom.btnMute, 'aria-pressed', muted ? 'true' : 'false');
      }
    }

    if (snapshot.fullscreen !== undefined) {
      setFullscreenState(snapshot.fullscreen);
    }

    const potObj = snapshot.potions && typeof snapshot.potions === 'object' ? snapshot.potions : null;
    const rawHpPots = potObj?.hp ?? potObj?.hpPotions ?? snapshot.hpPotions ?? snapshot.hpPotionCount;
    const rawMpPots = potObj?.mp ?? potObj?.elixir ?? potObj?.mpPotions ?? snapshot.mpPotions ?? snapshot.elixirCount;
    if (rawHpPots !== undefined && dom.btnPotionHp && dom.potionHpCount) {
      const hpPot = Math.max(0, Math.round(Number(rawHpPots) || 0));
      const label = `x${hpPot}`;
      if (dom.potionHpCount.textContent !== label) dom.potionHpCount.textContent = label;
      dom.btnPotionHp.classList.toggle('is-empty', hpPot <= 0);
      setAttr(dom.btnPotionHp, 'aria-disabled', hpPot <= 0 ? 'true' : 'false');
    }
    if (rawMpPots !== undefined && dom.btnPotionMp && dom.potionMpCount) {
      const mpPot = Math.max(0, Math.round(Number(rawMpPots) || 0));
      const label = `x${mpPot}`;
      if (dom.potionMpCount.textContent !== label) dom.potionMpCount.textContent = label;
      dom.btnPotionMp.classList.toggle('is-empty', mpPot <= 0);
      setAttr(dom.btnPotionMp, 'aria-disabled', mpPot <= 0 ? 'true' : 'false');
    }

    let invChanged = false;
    if (snapshot.inventory && typeof snapshot.inventory === 'object') {
      lastInvState = snapshot.inventory;
      if (dom.inventoryOverlay?.classList.contains('is-open')) {
        invChanged = renderInventoryContents(snapshot.inventory, false);
      }
    }
    if (dom.stashOverlay?.classList.contains('is-open') && snapshot.stashModal) {
      renderStashContents(snapshot.stashModal, false);
    }
    if (dom.npcOverlay?.classList.contains('is-open')) {
      if (snapshot.npcModal) {
        renderNpcModalContents(snapshot.npcModal);
      } else if (lastNpcState && (snapshot.gold !== undefined || rawCores !== undefined || (invChanged && activeNpcRole === 'blacksmith'))) {
        const nextGold = snapshot.gold !== undefined ? snapshot.gold : lastNpcState.gold;
        const nextCores = rawCores !== undefined ? rawCores : (lastNpcState.crystalCores ?? lastNpcState.cores);
        if (nextGold !== lastNpcState.gold || nextCores !== (lastNpcState.crystalCores ?? lastNpcState.cores) || (invChanged && activeNpcRole === 'blacksmith')) {
          renderNpcModalContents({ ...lastNpcState, gold: nextGold, crystalCores: nextCores });
        }
      }
    }

    const dayPhase = resolveDayPhaseFromSnapshot(snapshot);
    const tormentVal =
      snapshot.tormentLevel != null ? clamp(Math.round(Number(snapshot.tormentLevel) || 0), 0, 3) : null;
    const bossRushSec = snapshot.bossRushTimeSec ?? snapshot.bossRushElapsedSec;
    const bossRushActive = Boolean(snapshot.bossRushActive || bossRushSec != null);

    if (snapshot.tormentLevel != null || snapshot.unlockedTorment != null || snapshot.bossRushUnlocked != null) {
      syncTormentAndBossRushUi({
        tormentLevel: snapshot.tormentLevel,
        unlockedTorment: snapshot.unlockedTorment,
        bossRushUnlocked: snapshot.bossRushUnlocked,
        dungeonsCleared: snapshot.dungeonsCleared,
      });
    }

    if (dom.dayPhasePill) {
      const showDay = Boolean(dayPhase);
      dom.dayPhasePill.classList.toggle('is-hidden', !showDay);
      if (showDay) {
        const slug = dayPhase.toLowerCase();
        for (const ph of ['dawn', 'day', 'dusk', 'night']) dom.dayPhasePill.classList.toggle(`phase-${ph}`, slug === ph);
        if (dom.dayPhasePill.textContent !== dayPhase) {
          setText(dom.dayPhasePill, dayPhase);
        }
      }
    }

    const showTormentPill = tormentVal != null && tormentVal > 0;
    if (dom.tormentPill) {
      dom.tormentPill.classList.toggle('is-hidden', !showTormentPill);
      if (showTormentPill) {
        const tLabel = TORMENT_NAMES[tormentVal] || `TORMENT ${tormentVal}`;
        if (dom.tormentPill.textContent !== tLabel) dom.tormentPill.textContent = tLabel;
      }
    }

    if (dom.bossRushPill) {
      dom.bossRushPill.classList.toggle('is-hidden', !bossRushActive);
      if (bossRushActive) {
        const wavePart = snapshot.bossRushWave ? `${snapshot.bossRushWave}/${snapshot.bossRushTotal || 3} · ` : '';
        const brText = `BOSS RUSH ${wavePart}${formatDuration(bossRushSec ?? 0, false)}`;
        if (dom.bossRushPill.textContent !== brText) dom.bossRushPill.textContent = brText;
      }
    }

    if (dom.hudEnvPills) {
      const anyEnv = Boolean(dayPhase) || showTormentPill || bossRushActive;
      dom.hudEnvPills.classList.toggle('is-hidden', !anyEnv);
    }

    if (snapshot.gamepadConnected !== undefined) {
      const nextConnected = Boolean(snapshot.gamepadConnected);
      const nextName =
        snapshot.gamepadName != null ? String(snapshot.gamepadName).trim() : currentGamepadStatus.name;
      if (
        nextConnected !== currentGamepadStatus.connected ||
        nextName !== currentGamepadStatus.name
      ) {
        currentGamepadStatus = { connected: nextConnected, name: nextName };
        renderGamepadStatusUI();
      } else if (dom.gamepadPill) {
        dom.gamepadPill.classList.toggle('is-hidden', !nextConnected);
      }
    }

    if (dom.btnSprint && snapshot.sprinting !== undefined) {
      const sprinting = Boolean(snapshot.sprinting);
      dom.btnSprint.classList.toggle('is-active', sprinting);
      setAttr(dom.btnSprint, 'aria-pressed', sprinting ? 'true' : 'false');
      const nextTitle = sprinting
        ? 'Sprint Active (+25% SPD · V / Shift)'
        : 'Toggle Out-of-Combat Sprint (+25% SPD · V / Shift)';
      if (dom.btnSprint.title !== nextTitle) dom.btnSprint.title = nextTitle;
      if (dom.sprintStateText) {
        const stLabel = sprinting ? 'ON' : 'OFF';
        if (dom.sprintStateText.textContent !== stLabel) dom.sprintStateText.textContent = stLabel;
      }
    }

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
  listen(dom.btnPlay, 'click', async () => {
    dom.btnPlay.blur();
    // NEW RUN erases the single save slot once a hero is confirmed: ask first (clearCampaignRun keeps a backup)
    if (lastSavedRun) {
      const ok = await confirmDialog({
        title: 'START A NEW RUN?',
        message: `This erases your saved run (${formatSavedRunSummary(lastSavedRun)}). A backup copy of it is kept.`,
        confirmLabel: 'ERASE & START NEW',
        cancelLabel: 'KEEP MY RUN',
        host: dom.titleOverlay?.parentElement,
      });
      if (!ok) {
        dom.btnContinue?.focus({ preventScroll: true });
        return;
      }
    }
    hideTitle();
    callbacks.onStartGame?.();
  });

  if (dom.btnContinue) {
    listen(dom.btnContinue, 'click', () => {
      dom.btnContinue.blur();
      hideTitle();
      callbacks.onContinueRun?.(lastSavedRun);
    });
  }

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

  if (dom.upgradeDock) {
    const swallowPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.upgradeDock, 'pointerdown', swallowPointer);
    listen(dom.upgradeDock, 'mousedown', swallowPointer);
    listen(dom.upgradeDock, 'click', (e) => {
      e.stopPropagation();
      const cardBtn = e.target.closest?.('[data-upgrade-index]');
      if (!cardBtn) return;
      cardBtn.blur();
      const idx = Number(cardBtn.dataset.upgradeIndex);
      if (Number.isInteger(idx)) {
        pickUpgradeByIndex(idx);
      }
    });
  }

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
            if (activeControlsTab === 'xbox' && capturingXboxAction) {
              capturingXboxAction = null;
              renderXboxBindRows();
            } else {
              closeMouseConfig();
            }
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
            if (lastSavedRun && dom.btnContinue) {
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

  if (dom.tabControlsMouse) {
    listen(dom.tabControlsMouse, 'click', () => {
      dom.tabControlsMouse.blur();
      setControlsTab('mouse');
    });
  }

  if (dom.tabControlsXbox) {
    listen(dom.tabControlsXbox, 'click', () => {
      dom.tabControlsXbox.blur();
      setControlsTab('xbox');
    });
  }

  if (dom.xboxBindRows) {
    listen(dom.xboxBindRows, 'click', (e) => {
      const rowBtn = e.target.closest?.('[data-xbox-action]');
      if (!rowBtn) return;
      rowBtn.blur();
      const actionKey = rowBtn.dataset.xboxAction;
      if (!XBOX_ACTION_KEY_SET.has(actionKey)) return;
      lastXboxCaptureFeedback = '';
      capturingXboxAction = capturingXboxAction === actionKey ? null : actionKey;
      renderXboxBindRows();
    });
  }

  if (dom.xboxButtonChips) {
    listen(dom.xboxButtonChips, 'click', (e) => {
      const chipBtn = e.target.closest?.('[data-xbox-chip]');
      if (!chipBtn || !capturingXboxAction) return;
      chipBtn.blur();
      const idx = Number(chipBtn.dataset.xboxChip);
      assignXboxButton(capturingXboxAction, idx);
    });
  }

  if (dom.btnXboxCancelCapture) {
    listen(dom.btnXboxCancelCapture, 'click', () => {
      dom.btnXboxCancelCapture.blur();
      capturingXboxAction = null;
      renderXboxBindRows();
    });
  }

  if (dom.mouseBindRows) {
    listen(dom.mouseBindRows, 'change', (e) => {
      const selectEl = e.target.closest?.('[data-mouse-button]');
      if (!selectEl) return;
      const btnKey = selectEl.dataset.mouseButton;
      const val = String(selectEl.value || 'none').toLowerCase();
      if (!btnKey || !VALID_BIND_VALUES.has(val)) return;
      currentMouseBinds = { ...currentMouseBinds, [btnKey]: val };
      applyMouseBadgesToActionBar();
      callbacks.onUpdateMouseBinds?.({ ...currentMouseBinds });
    });
  }

  listen(dom.btnMouse, 'click', () => {
    dom.btnMouse.blur();
    openMouseConfig();
  });

  listen(dom.btnMouseReset, 'click', () => {
    dom.btnMouseReset.blur();
    if (activeControlsTab === 'xbox') {
      capturingXboxAction = null;
      const defaultXbox = externalStorageMod?.DEFAULT_GAMEPAD_BINDS || FALLBACK_GAMEPAD_BINDS;
      currentGamepadBinds = normalizeGamepadBindsLocal(defaultXbox);
      lastXboxCaptureFeedback = 'Padrões do controle Xbox restaurados.';
      renderXboxBindRows();
      callbacks.onChangeGamepadBinds?.({ ...currentGamepadBinds });
    } else {
      setMouseBinds(DEFAULT_MOUSE_BINDS);
      renderMouseBindRows();
      callbacks.onUpdateMouseBinds?.({ ...currentMouseBinds });
    }
  });

  listen(dom.btnMouseDone, 'click', () => {
    dom.btnMouseDone.blur();
    closeMouseConfig();
  });

  if (dom.mouseOverlay) {
    listen(dom.mouseOverlay, 'click', (e) => {
      if (e.target === dom.mouseOverlay) {
        closeMouseConfig();
      }
    });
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

  listen(dom.btnMap, 'click', () => {
    dom.btnMap.blur();
    callbacks.onToggleMap?.();
  });

  if (dom.btnInventory) {
    listen(dom.btnInventory, 'click', () => {
      dom.btnInventory.blur();
      const isOpen = Boolean(dom.inventoryOverlay?.classList.contains('is-open'));
      if (isOpen) {
        closeInventory(true);
      } else if (typeof callbacks.onToggleInventory === 'function') {
        callbacks.onToggleInventory(true);
      } else {
        openInventory(lastInvState || {});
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

  if (dom.btnNpcClose) {
    listen(dom.btnNpcClose, 'click', () => {
      dom.btnNpcClose.blur();
      closeNpcModal(true);
    });
  }

  if (dom.npcOverlay) {
    const swallowNpcPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.npcOverlay, 'pointerdown', swallowNpcPointer);
    listen(dom.npcOverlay, 'mousedown', swallowNpcPointer);
    listen(dom.npcOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.npcOverlay) {
        closeNpcModal(true);
      }
    });
  }

  if (dom.npcContent) {
    listen(dom.npcContent, 'click', (e) => {
      const tabBtn = e.target.closest?.('[data-bs-tab]');
      if (tabBtn) {
        tabBtn.blur();
        const nextTab = tabBtn.dataset.bsTab;
        if (nextTab === 'forge' || nextTab === 'enchant' || nextTab === 'fuse') {
          activeBlacksmithTab = nextTab;
          renderNpcModalContents(lastNpcState || {});
        }
        return;
      }

      const targetBtn = e.target.closest?.('[data-bs-target]');
      if (targetBtn) {
        targetBtn.blur();
        bsSelectedTargetKey = targetBtn.dataset.bsTarget || '';
        renderNpcModalContents(lastNpcState || {});
        return;
      }

      const elemBtn = e.target.closest?.('[data-bs-element]');
      if (elemBtn) {
        elemBtn.blur();
        bsSelectedElement = elemBtn.dataset.bsElement || 'fire';
        renderNpcModalContents(lastNpcState || {});
        return;
      }

      const fusePickBtn = e.target.closest?.('[data-bs-fuse-index]');
      if (fusePickBtn && !fusePickBtn.disabled) {
        fusePickBtn.blur();
        const idx = Number(fusePickBtn.dataset.bsFuseIndex);
        if (Number.isInteger(idx)) {
          const existingPos = bsSelectedFuseIndices.indexOf(idx);
          if (existingPos >= 0) {
            bsSelectedFuseIndices.splice(existingPos, 1);
          } else if (bsSelectedFuseIndices.length < 3) {
            bsSelectedFuseIndices.push(idx);
          }
          renderNpcModalContents(lastNpcState || {});
        }
        return;
      }

      const autoFuseBtn = e.target.closest?.('[data-bs-auto-fuse]');
      if (autoFuseBtn && !autoFuseBtn.disabled) {
        autoFuseBtn.blur();
        const buckets = new Map();
        activeFuseBag.forEach((it, idx) => {
          if (!it) return;
          const r = normalizeItemRarity(it.rarity);
          if (!NEXT_FUSE_RARITY[r]) return;
          if (!buckets.has(r)) buckets.set(r, []);
          buckets.get(r).push(idx);
        });
        for (const r of ['common', 'rare', 'epic']) {
          const list = buckets.get(r);
          if (list && list.length >= 3) {
            bsSelectedFuseIndices = list.slice(0, 3);
            break;
          }
        }
        renderNpcModalContents(lastNpcState || {});
        return;
      }

      const btn = e.target.closest?.('.npc-action-btn');
      if (!btn || btn.disabled) return;
      btn.blur();
      const kind = btn.dataset.npcKind;
      let nextState = null;
      if (kind === 'blacksmith') {
        const idx = Number(btn.dataset.offerIndex);
        const offer = activeNpcOffers[idx] || { id: btn.dataset.offerId };
        nextState = callbacks.onBlacksmithUpgrade?.(offer.id || btn.dataset.offerId, offer);
      } else if (kind === 'blacksmith-enchant') {
        const targetCand = activeEnchantCandidates.find((c) => c.key === bsSelectedTargetKey) || activeEnchantCandidates[0];
        if (targetCand) {
          const targetRef = {
            kind: targetCand.kind,
            source: targetCand.kind,
            slot: targetCand.slot,
            bagIndex: targetCand.bagIndex,
            index: targetCand.index,
            id: targetCand.id,
            item: targetCand.item,
          };
          nextState = callbacks.onBlacksmithEnchant?.(targetRef, bsSelectedElement);
        }
      } else if (kind === 'blacksmith-fuse') {
        const indices = [...bsSelectedFuseIndices];
        if (indices.length === 3) {
          bsSelectedFuseIndices = [];
          nextState = callbacks.onBlacksmithFuse?.(indices);
        }
      } else if (kind === 'alchemist') {
        const idx = Number(btn.dataset.offerIndex);
        const offer = activeNpcOffers[idx] || { id: btn.dataset.offerId };
        nextState = callbacks.onAlchemistBuy?.(offer.id || btn.dataset.offerId, offer);
      } else if (kind === 'commander') {
        const qAction = btn.dataset.questAction || 'accept';
        nextState = callbacks.onQuestAction?.(qAction, activeNpcQuest);
      }
      if (nextState && typeof nextState === 'object' && (nextState.role || nextState.npc || nextState.offers || nextState.quest || nextState.backpack || nextState.equipped)) {
        openNpcModal(nextState);
      }
    });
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

  if (dom.btnBossRush) {
    listen(dom.btnBossRush, 'click', () => {
      if (dom.btnBossRush.disabled) return;
      dom.btnBossRush.blur();
      hideTitle();
      callbacks.onStartBossRush?.();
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
