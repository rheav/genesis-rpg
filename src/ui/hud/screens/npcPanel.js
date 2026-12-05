import { normalizeItemRarity, renderMaterialsPillsHtml, resolveFarmMaterialsList } from '../itemMarkup.js';
import { DEFAULT_ALCHEMIST_OFFERS, DEFAULT_BLACKSMITH_OFFERS, NEXT_FUSE_RARITY, collectEnchantCandidates, collectFuseBackpack, renderNpcContentHtml, resolveNpcRole } from '../npcMarkup.js';
import { NPC_PORTRAITS } from '../portraits.js';

// NPC modal (commander, blacksmith, alchemist): selection state, render, open/close, refresh from the snapshot, listeners.
export function createNpcPanel({ dom, callbacks, listen, shared, getInventoryMod, hideTitle, hideSelect, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeStashModal }) {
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
    const heldMats = state.materials || shared.latestMaterials;
    if (state.materials && typeof state.materials === 'object') {
      shared.latestMaterials = { ...shared.latestMaterials, ...state.materials };
    }
    const farmMaterials = resolveFarmMaterialsList(getInventoryMod());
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
      activeEnchantCandidates = collectEnchantCandidates(state, shared.lastInvState);
      if (!activeEnchantCandidates.some((c) => c.key === bsSelectedTargetKey)) {
        bsSelectedTargetKey = activeEnchantCandidates[0]?.key || '';
      }
      activeFuseBag = collectFuseBackpack(state, shared.lastInvState);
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

  function refreshNpcFromSnapshot(snapshot, rawCores, invChanged) {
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
  }

  function rerenderNpcIfOpen() {
    if (dom.npcOverlay?.classList.contains('is-open')) {
      renderNpcModalContents(lastNpcState || {});
    }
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

  return { renderNpcModalContents, openNpcModal, closeNpcModal, refreshNpcFromSnapshot, rerenderNpcIfOpen };
}
