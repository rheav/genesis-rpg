import { DEFAULT_HEROES } from '../heroCatalog.js';
import { VALID_VISUAL_STYLES, normalizeVisualStyleId, normalizeHeroesCollection, resolveModelListAndDescriptions } from '../heroMeta.js';
import { renderHeroCardMarkup, renderModelCardsMarkup, drawOrganicPreviewOnCanvas } from '../selectMarkup.js';

// Hero select in 2 steps (hero card, then visual model): selection state, the model preview loop, cards and their listeners.
export function createHeroSelect({ dom, cache, callbacks, listen, visualStyleByHero, getOrganicMod, getHeroesMod, setActiveVisualStyle, renderHeroPortrait, ensureExternalUiModules, hideTitle, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal }) {
  let selectedHeroId = 'knight';
  let selectedVisualStyle = 'hd_tactics';
  let cachedHeroesMeta = null;
  let selectPreviewTimer = null;
  let selectPreviewClock = 0;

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
    if (typeof getHeroesMod()?.getHeroVisualStyle === 'function') {
      try {
        return normalizeVisualStyleId(getHeroesMod().getHeroVisualStyle(hId));
      } catch {
        // Ignore transient external getter failures and fall back cleanly.
      }
    }
    return 'hd_tactics';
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
      const drawn = drawOrganicPreviewOnCanvas(canvas, getOrganicMod(), hId, styleId, {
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
      if (getOrganicMod()) {
        renderSelectModelCanvases(selectPreviewClock);
      }
    }, 140);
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
      const models = resolveModelListAndDescriptions(hId, getOrganicMod(), getHeroesMod());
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
        getOrganicMod(),
        getHeroesMod()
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
      setActiveVisualStyle(resolved);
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

  function setSelectedHeroId(heroId) {
    selectedHeroId = heroId;
  }

  function setCachedHeroesMeta(meta) {
    cachedHeroesMeta = meta;
  }

  // The loader calls this when organicSprites/heroes just finished loading.
  function onModulesReady(organicNewlyReady, heroesNewlyReady) {
    if ((organicNewlyReady || heroesNewlyReady) && dom.selectOverlay?.classList.contains('is-open')) {
      if (heroesNewlyReady && !visualStyleByHero[selectedHeroId]) {
        selectedVisualStyle = resolveVisualStyleForHero(selectedHeroId);
      }
      renderVisualStepSection(selectedHeroId, selectedVisualStyle, { pulse: false });
    }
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

  return {
    getSelectedHeroId,
    getSelectedVisualStyle,
    resolveVisualStyleForHero,
    setSelectedVisualStyle,
    showSelect,
    hideSelect,
    stopSelectPreviewLoop,
    setSelectedHeroId,
    setCachedHeroesMeta,
    onModulesReady,
  };
}
