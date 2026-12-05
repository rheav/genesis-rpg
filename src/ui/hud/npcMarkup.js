import { escapeHtml } from './format.js';
import { FALLBACK_FARM_MATERIALS, extractOfferMaterialCosts, checkOfferMaterialsAffordable, formatOfferMaterialCostHtml, EQUIP_SLOTS, normalizeItemRarity, normalizeItemSlot, renderAuraBadgeHtml } from './itemMarkup.js';

export const DEFAULT_BLACKSMITH_OFFERS = [
  { id: 'temper', name: 'Temper Weapon', desc: '+10% Attack Damage per rank', bonusText: '+10% DMG/rank', baseCost: 50, stepCost: 45, maxRank: 5 },
  { id: 'fortify', name: 'Reinforce Armor', desc: '+20 Max HP & +4 Armor per rank', bonusText: '+20 HP / +4 ARMOR', baseCost: 50, stepCost: 45, maxRank: 5 },
  { id: 'celerity', name: 'Swift Runes', desc: '+6% Move & Attack Speed per rank', bonusText: '+6% SPD/rank', baseCost: 50, stepCost: 45, maxRank: 5 },
];

export const DEFAULT_ALCHEMIST_OFFERS = [
  { id: 'hp_potion', name: 'Crimson HP Potion [Q]', desc: 'Restores 45% Max HP instantly', cost: 35 },
  { id: 'mp_potion', name: 'Focus / Mana Elixir [C]', desc: 'Restores 50% Stamina, Mana, or Focus', cost: 35 },
  { id: 'mystery_gear', name: 'Mystery Gear Box', desc: 'Forges a random Rare–Legendary equipment relic', cost: 110 },
];

export function formatQuestReward(quest) {
  if (!quest || typeof quest !== 'object') return '';
  if (quest.rewardText) return String(quest.rewardText);
  if (quest.rewardLabel) return String(quest.rewardLabel);
  if (typeof quest.reward === 'string') return quest.reward;

  const r = quest.reward && typeof quest.reward === 'object' ? quest.reward : quest;
  const parts = [];
  if (Number(r.gold) > 0) parts.push(`${Math.round(r.gold)}g`);
  if (Number(r.rewardGold) > 0) parts.push(`${Math.round(r.rewardGold)}g`);
  if (Number(r.xp) > 0) parts.push(`${Math.round(r.xp)} XP`);
  if (Number(r.rewardXp) > 0) parts.push(`${Math.round(r.rewardXp)} XP`);
  if (Number(r.crystalCores ?? r.cores ?? r.rewardCores) > 0) {
    parts.push(`${Math.round(r.crystalCores ?? r.cores ?? r.rewardCores)} Cores`);
  }
  if (r.item) parts.push(typeof r.item === 'string' ? r.item : r.item.name || 'Relic');
  return parts.length > 0 ? `Reward: ${parts.join(' · ')}` : '';
}

export function resolveNpcRole(npcState) {
  const npcObj = npcState?.npc && typeof npcState.npc === 'object' ? npcState.npc : npcState;
  const raw = String(npcObj?.role || npcState?.role || npcObj?.id || npcObj?.name || '').toLowerCase();
  if (raw.includes('blacksmith') || raw.includes('garin') || raw.includes('forge')) return 'blacksmith';
  if (raw.includes('alchemist') || raw.includes('lyra') || raw.includes('potion')) return 'alchemist';
  return 'commander';
}

export const ENCHANT_ELEMENTS = [
  { id: 'fire', label: 'Fire' },
  { id: 'ice', label: 'Ice' },
  { id: 'lightning', label: 'Lightning' },
  { id: 'blood', label: 'Blood' },
];

export const NEXT_FUSE_RARITY = {
  common: 'Rare',
  rare: 'Epic',
  epic: 'Legendary',
};

export function collectEnchantCandidates(state, fallbackInv) {
  const candidates = [];
  const equipped = state?.equipped || state?.inventory?.equipped || fallbackInv?.equipped || {};
  const backpack = Array.isArray(state?.backpack)
    ? state.backpack
    : Array.isArray(state?.inventory?.backpack)
      ? state.inventory.backpack
      : Array.isArray(fallbackInv?.backpack)
        ? fallbackInv.backpack
        : [];

  for (const { key, label } of EQUIP_SLOTS) {
    const item = equipped[key];
    if (item && typeof item === 'object') {
      candidates.push({
        key: `eq:${key}`,
        kind: 'equipped',
        slot: key,
        bagIndex: -1,
        index: -1,
        id: item.id,
        item,
        sourceTag: `EQUIPPED · ${label}`,
      });
    }
  }
  backpack.forEach((item, idx) => {
    if (item && typeof item === 'object') {
      const slot = normalizeItemSlot(item.slot);
      candidates.push({
        key: `bag:${idx}`,
        kind: 'backpack',
        slot,
        bagIndex: idx,
        index: idx,
        id: item.id,
        item,
        sourceTag: `BAG #${idx + 1} · ${slot.toUpperCase()}`,
      });
    }
  });
  return candidates;
}

export function collectFuseBackpack(state, fallbackInv) {
  if (Array.isArray(state?.backpack)) return state.backpack;
  if (Array.isArray(state?.inventory?.backpack)) return state.inventory.backpack;
  if (Array.isArray(fallbackInv?.backpack)) return fallbackInv.backpack;
  return [];
}

export function renderBlacksmithPanelHtml(state, uiState) {
  const gold = Math.max(0, Math.round(Number(state?.gold) || 0));
  const cores = Math.max(0, Math.round(Number(state?.crystalCores ?? state?.cores) || 0));
  const heldMaterials = uiState?.materials || state?.materials || {};
  const materialsList = uiState?.farmMaterials || Object.values(FALLBACK_FARM_MATERIALS);
  const tab = uiState?.tab || 'forge';

  const tabsHtml = `
    <div class="npc-tabs" role="tablist" aria-label="Blacksmith services">
      <button type="button" role="tab" class="npc-tab${tab === 'forge' ? ' is-active' : ''}" data-bs-tab="forge" aria-selected="${tab === 'forge'}">Forge</button>
      <button type="button" role="tab" class="npc-tab${tab === 'enchant' ? ' is-active' : ''}" data-bs-tab="enchant" aria-selected="${tab === 'enchant'}">Enchant</button>
      <button type="button" role="tab" class="npc-tab${tab === 'fuse' ? ' is-active' : ''}" data-bs-tab="fuse" aria-selected="${tab === 'fuse'}">Fuse (3→1)</button>
    </div>
  `;

  if (tab === 'enchant') {
    const candidates = uiState?.enchantCandidates || [];
    const selectedKey = uiState?.selectedTargetKey || '';
    const selectedElement = uiState?.selectedElement || 'fire';
    const enchantGold = Math.max(0, Math.round(Number(state?.enchantCost) || 80));
    const enchantCores = Math.max(0, Math.round(Number(state?.enchantCoreCost) || 1));
    const hasTarget = candidates.some((c) => c.key === selectedKey);
    const canEnchant = hasTarget && gold >= enchantGold && cores >= enchantCores;

    const itemsHtml =
      candidates.length > 0
        ? candidates
            .map((cand) => {
              const rarity = normalizeItemRarity(cand.item?.rarity);
              const isSel = cand.key === selectedKey;
              return `
                <button
                  type="button"
                  class="bs-item-chip item-rarity-${rarity}${isSel ? ' is-selected' : ''}"
                  data-bs-target="${escapeHtml(cand.key)}"
                >
                  <div class="item-head">
                    <span class="item-slot-label">${escapeHtml(cand.sourceTag)}</span>
                    ${renderAuraBadgeHtml(cand.item)}
                  </div>
                  <div class="item-name">${escapeHtml(cand.item?.name || 'Relic')}</div>
                </button>
              `;
            })
            .join('')
        : `<div class="npc-row-desc">Equip or carry an item in your backpack to enchant it.</div>`;

    const elemsHtml = ENCHANT_ELEMENTS.map((el) => {
      const isSel = selectedElement === el.id;
      return `
        <button
          type="button"
          class="bs-elem-btn bs-elem-${el.id}${isSel ? ' is-selected' : ''}"
          data-bs-element="${el.id}"
        >${escapeHtml(el.label)}</button>
      `;
    }).join('');

    return `
      ${tabsHtml}
      <div class="npc-tab-panel">
        <div class="bs-section-label">1. Select Equipment or Backpack Item</div>
        <div class="bs-item-grid">${itemsHtml}</div>
        <div class="bs-section-label">2. Infuse Elemental Aura</div>
        <div class="bs-elem-row">${elemsHtml}</div>
        <div class="bs-action-bar">
          <span class="bs-cost-text">Cost: ${enchantGold}g + ${enchantCores} Crystal Core</span>
          <button
            type="button"
            class="hud-btn btn-primary npc-action-btn"
            data-npc-kind="blacksmith-enchant"
            ${canEnchant ? '' : 'disabled'}
          >ENCHANT (${escapeHtml(selectedElement.toUpperCase())})</button>
        </div>
      </div>
    `;
  }

  if (tab === 'fuse') {
    const bag = uiState?.fuseBag || [];
    const selectedIndices = uiState?.selectedFuseIndices || [];
    const selectedSet = new Set(selectedIndices);
    const selectedRarity =
      selectedIndices.length > 0 && bag[selectedIndices[0]]
        ? normalizeItemRarity(bag[selectedIndices[0]].rarity)
        : null;
    const fuseGold = Math.max(0, Math.round(Number(state?.fuseCost) || 60));

    const countsByRarity = {};
    bag.forEach((it) => {
      if (!it) return;
      const r = normalizeItemRarity(it.rarity);
      if (NEXT_FUSE_RARITY[r]) {
        countsByRarity[r] = (countsByRarity[r] || 0) + 1;
      }
    });
    const hasAutoPick = Object.values(countsByRarity).some((n) => n >= 3);

    const gridHtml =
      bag.filter(Boolean).length > 0
        ? bag
            .map((item, idx) => {
              if (!item || typeof item !== 'object') return '';
              const rarity = normalizeItemRarity(item.rarity);
              const isSel = selectedSet.has(idx);
              const isFusableRarity = Boolean(NEXT_FUSE_RARITY[rarity]);
              const incompatible = Boolean(selectedRarity && selectedRarity !== rarity);
              const limitReached = selectedIndices.length >= 3 && !isSel;
              const disabled = !isFusableRarity || incompatible || limitReached;
              return `
                <button
                  type="button"
                  class="bs-item-chip item-rarity-${rarity}${isSel ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}"
                  data-bs-fuse-index="${idx}"
                  ${disabled ? 'disabled' : ''}
                >
                  <div class="item-head">
                    <span class="item-slot-label">${escapeHtml(normalizeItemSlot(item.slot).toUpperCase())} · ${escapeHtml(rarity.toUpperCase())}</span>
                    ${renderAuraBadgeHtml(item)}
                  </div>
                  <div class="item-name">${escapeHtml(item.name || 'Relic')}</div>
                </button>
              `;
            })
            .join('')
        : `<div class="npc-row-desc">Backpack is empty. Collect 3 items of matching Common, Rare, or Epic rarity to fuse.</div>`;

    const targetRarity = selectedRarity ? NEXT_FUSE_RARITY[selectedRarity] : 'Higher Rarity';
    const canFuse = selectedIndices.length === 3 && gold >= fuseGold;

    return `
      ${tabsHtml}
      <div class="npc-tab-panel">
        <div class="bs-section-label">Select 3 Matching Items (${selectedIndices.length}/3) → ${escapeHtml(targetRarity)}</div>
        <div class="bs-item-grid">${gridHtml}</div>
        <div class="bs-action-bar">
          <span class="bs-cost-text">Cost: ${fuseGold}g · Merges 3 into 1 upgraded relic</span>
          <div style="display:flex;gap:6px;">
            <button
              type="button"
              class="hud-btn npc-action-btn"
              data-bs-auto-fuse="1"
              ${hasAutoPick ? '' : 'disabled'}
            >AUTO-PICK 3</button>
            <button
              type="button"
              class="hud-btn btn-primary npc-action-btn"
              data-npc-kind="blacksmith-fuse"
              ${canFuse ? '' : 'disabled'}
            >FUSE 3 → 1</button>
          </div>
        </div>
      </div>
    `;
  }

  const rawOffers = Array.isArray(state?.offers)
    ? state.offers
    : Array.isArray(state?.upgrades)
      ? state.upgrades
      : DEFAULT_BLACKSMITH_OFFERS;
  const rowsHtml = rawOffers
    .map((offer, idx) => {
      const id = offer.id || DEFAULT_BLACKSMITH_OFFERS[idx]?.id || `upgrade-${idx}`;
      const rank = Math.max(0, Math.round(Number(offer.rank ?? offer.level ?? state?.ranks?.[id]) || 0));
      const maxRank = Math.max(1, Math.round(Number(offer.maxRank) || 5));
      const isMaxed = Boolean(offer.maxed || rank >= maxRank);
      const cost = Math.max(
        0,
        Math.round(Number(offer.cost ?? offer.goldCost ?? ((offer.baseCost || 50) + rank * (offer.stepCost || 45))))
      );
      const coreCost = Math.max(0, Math.round(Number(offer.coreCost ?? offer.coresCost) || 0));
      const matCosts = extractOfferMaterialCosts(offer);
      const hasMats = checkOfferMaterialsAffordable(matCosts, heldMaterials);
      const canAfford = !isMaxed && gold >= cost && cores >= coreCost && hasMats;
      const matSuffixHtml = formatOfferMaterialCostHtml(matCosts, heldMaterials, materialsList);
      const metaHtml = isMaxed
        ? `Rank ${rank}/${maxRank} · MAX FORGED`
        : `Rank ${rank}/${maxRank} · Cost: ${cost}g${coreCost > 0 ? ` + ${coreCost} Cores` : ''}${matSuffixHtml ? ` ${matSuffixHtml}` : ''}`;
      return `
        <div class="npc-row">
          <div class="npc-row-info">
            <div class="npc-row-title">${escapeHtml(offer.name || offer.title || 'Forge Upgrade')}</div>
            <div class="npc-row-desc">${escapeHtml(offer.desc || offer.description || offer.bonusText || '')}</div>
            <div class="npc-row-meta">${metaHtml}</div>
          </div>
          <button
            type="button"
            class="hud-btn btn-primary npc-action-btn"
            data-npc-kind="blacksmith"
            data-offer-index="${idx}"
            data-offer-id="${escapeHtml(id)}"
            ${canAfford ? '' : 'disabled'}
          >${isMaxed ? 'MAXED' : 'FORGE'}</button>
        </div>
      `;
    })
    .join('');

  return `${tabsHtml}<div class="npc-tab-panel">${rowsHtml}</div>`;
}

export function renderNpcContentHtml(role, state, uiState = null) {
  const gold = Math.max(0, Math.round(Number(state?.gold) || 0));
  const cores = Math.max(0, Math.round(Number(state?.crystalCores ?? state?.cores) || 0));
  const heldMaterials = uiState?.materials || state?.materials || {};
  const materialsList = uiState?.farmMaterials || Object.values(FALLBACK_FARM_MATERIALS);

  if (role === 'blacksmith') {
    return renderBlacksmithPanelHtml(state, uiState);
  }

  if (role === 'alchemist') {
    const rawOffers = Array.isArray(state?.offers)
      ? state.offers
      : Array.isArray(state?.items)
        ? state.items
        : Array.isArray(state?.shop)
          ? state.shop
          : DEFAULT_ALCHEMIST_OFFERS;
    return rawOffers
      .map((offer, idx) => {
        const id = offer.id || DEFAULT_ALCHEMIST_OFFERS[idx]?.id || `item-${idx}`;
        const cost = Math.max(0, Math.round(Number(offer.cost ?? offer.price ?? offer.goldCost) || 35));
        const coreCost = Math.max(0, Math.round(Number(offer.coreCost ?? offer.coresCost) || 0));
        const matCosts = extractOfferMaterialCosts(offer);
        const hasMats = checkOfferMaterialsAffordable(matCosts, heldMaterials);
        const owned = offer.owned ?? offer.stock;
        const canAfford = gold >= cost && cores >= coreCost && hasMats;
        const matSuffixHtml = formatOfferMaterialCostHtml(matCosts, heldMaterials, materialsList);
        const metaHtml = `Cost: ${cost}g${coreCost > 0 ? ` + ${coreCost} Cores` : ''}${matSuffixHtml ? ` ${matSuffixHtml}` : ''}${owned != null ? ` · Owned: x${owned}` : ''}`;
        return `
          <div class="npc-row">
            <div class="npc-row-info">
              <div class="npc-row-title">${escapeHtml(offer.name || offer.title || 'Alchemical Goods')}</div>
              <div class="npc-row-desc">${escapeHtml(offer.desc || offer.description || '')}</div>
              <div class="npc-row-meta">${metaHtml}</div>
            </div>
            <button
              type="button"
              class="hud-btn btn-primary npc-action-btn"
              data-npc-kind="alchemist"
              data-offer-index="${idx}"
              data-offer-id="${escapeHtml(id)}"
              ${canAfford ? '' : 'disabled'}
            >BUY</button>
          </div>
        `;
      })
      .join('');
  }

  const quest = state?.quest || state?.currentQuest || null;
  if (!quest || state?.allComplete || quest?.allComplete) {
    return `
      <div class="npc-quest-card">
        <div class="npc-row-title">All Bastion Directives Fulfilled</div>
        <div class="npc-row-desc">You have proven your mastery across the realm. Hunt dungeon bosses and mythic relics to push further.</div>
        <div class="npc-quest-foot">
          <span class="npc-row-meta">Bastion Honor: Champion</span>
        </div>
      </div>
    `;
  }

  const prog = Math.max(0, Math.round(Number(quest.progress ?? quest.current) || 0));
  const target = Math.max(1, Math.round(Number(quest.target ?? quest.required ?? quest.goal) || 1));
  const isCompleted = Boolean(quest.readyToTurnIn || quest.completed || (quest.active && prog >= target));
  const isActive = Boolean(quest.active);
  const action = isCompleted ? 'claim' : !isActive ? 'accept' : 'progress';
  const btnLabel = isCompleted ? 'CLAIM REWARD' : !isActive ? 'ACCEPT QUEST' : `IN PROGRESS (${prog}/${target})`;
  const rewardStr = formatQuestReward(quest);

  return `
    <div class="npc-quest-card">
      <div class="npc-row-title">${escapeHtml(quest.title || quest.name || 'Bastion Quest')}</div>
      <div class="npc-row-desc">${escapeHtml(quest.desc || quest.description || '')}</div>
      <div class="npc-quest-foot">
        <span class="npc-row-meta">${escapeHtml(rewardStr || `Progress: ${Math.min(prog, target)}/${target}`)}</span>
        <button
          type="button"
          class="hud-btn btn-primary npc-action-btn"
          data-npc-kind="commander"
          data-quest-action="${action}"
          data-quest-id="${escapeHtml(quest.id || '')}"
          ${action === 'progress' ? 'disabled' : ''}
        >${escapeHtml(btnLabel)}</button>
      </div>
    </div>
  `;
}
