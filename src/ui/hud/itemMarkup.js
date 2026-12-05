import { escapeHtml } from './format.js';

export const FALLBACK_FARM_MATERIALS = {
  slime_gel: { id: 'slime_gel', name: 'Slime Gel', shortName: 'Gel', color: '#6be88c' },
  bone_shard: { id: 'bone_shard', name: 'Bone Shard', shortName: 'Osso', color: '#dfd6c5' },
  frost_essence: { id: 'frost_essence', name: 'Frost Essence', shortName: 'Gelo', color: '#7be3ff' },
  ember_dust: { id: 'ember_dust', name: 'Ember Dust', shortName: 'Brasa', color: '#ff9654' },
};

export function resolveFarmMaterialsList(inventoryMod) {
  const src = inventoryMod?.FARM_MATERIALS;
  if (Array.isArray(src) && src.length > 0) {
    return src.map((m) => ({
      id: String(m.id),
      name: String(m.name || m.id),
      shortName: String(m.shortName || m.name || m.id),
      color: String(m.color || '#a9d8ff'),
      biomeHint: m.biomeHint ? String(m.biomeHint) : '',
    }));
  }
  if (src && typeof src === 'object') {
    const entries = Object.entries(src).map(([k, m]) => ({
      id: String(m?.id || k),
      name: String(m?.name || k),
      shortName: String(m?.shortName || m?.name || k),
      color: String(m?.color || '#a9d8ff'),
      biomeHint: m?.biomeHint ? String(m.biomeHint) : '',
    }));
    if (entries.length > 0) return entries;
  }
  return Object.values(FALLBACK_FARM_MATERIALS);
}

export function extractOfferMaterialCosts(offer) {
  const list = [];
  if (!offer || typeof offer !== 'object') return list;
  const push = (id, amount) => {
    const qty = Math.max(0, Math.round(Number(amount) || 0));
    if (id && qty > 0) {
      list.push({ materialId: String(id), amount: qty });
    }
  };
  const mc = offer.materialCost ?? offer.materialsCost ?? offer.materials;
  if (Array.isArray(mc)) {
    for (const entry of mc) {
      if (entry && typeof entry === 'object') {
        push(entry.materialId ?? entry.id, entry.amount ?? entry.qty ?? entry.count);
      }
    }
  } else if (mc && typeof mc === 'object') {
    if (mc.materialId || mc.id) {
      push(mc.materialId ?? mc.id, mc.amount ?? mc.qty ?? mc.count);
    } else {
      for (const [k, v] of Object.entries(mc)) {
        push(k, v);
      }
    }
  }
  if (offer.materialId && (offer.materialAmount ?? offer.materialQty ?? offer.materialCount)) {
    push(offer.materialId, offer.materialAmount ?? offer.materialQty ?? offer.materialCount);
  }
  return list;
}

export function checkOfferMaterialsAffordable(costs, heldMap) {
  if (!Array.isArray(costs) || costs.length === 0) return true;
  const held = heldMap && typeof heldMap === 'object' ? heldMap : {};
  for (const c of costs) {
    if (Math.max(0, Math.round(Number(held[c.materialId]) || 0)) < c.amount) {
      return false;
    }
  }
  return true;
}

export function renderMaterialsPillsHtml(materialsHeld, materialsList, labelPrefix = '') {
  const held = materialsHeld && typeof materialsHeld === 'object' ? materialsHeld : {};
  const pills = materialsList
    .map((mat) => {
      const count = Math.max(0, Math.round(Number(held[mat.id]) || 0));
      const tip = mat.biomeHint ? `${mat.name} — ${mat.biomeHint}` : mat.name;
      return `<span class="material-pill" title="${escapeHtml(tip)}"><span class="material-dot" style="background:${escapeHtml(mat.color)}"></span><span>${escapeHtml(mat.shortName || mat.name)}</span><strong>x${count}</strong></span>`;
    })
    .join('');
  return `${labelPrefix ? `<span class="inv-materials-label">${escapeHtml(labelPrefix)}</span>` : ''}${pills}`;
}

export function formatOfferMaterialCostHtml(costs, heldMap, materialsList) {
  if (!Array.isArray(costs) || costs.length === 0) return '';
  const held = heldMap && typeof heldMap === 'object' ? heldMap : {};
  const byId = new Map(materialsList.map((m) => [m.id, m]));
  return costs
    .map((c) => {
      const meta = byId.get(c.materialId) || FALLBACK_FARM_MATERIALS[c.materialId] || { name: c.materialId, shortName: c.materialId };
      const owned = Math.max(0, Math.round(Number(held[c.materialId]) || 0));
      const cls = owned >= c.amount ? 'npc-mat-req is-ready' : 'npc-mat-req is-missing';
      return `<span class="${cls}">+ ${c.amount} ${escapeHtml(meta.shortName || meta.name)} (${owned})</span>`;
    })
    .join(' ');
}

export const EQUIP_SLOTS = [
  { key: 'weapon', label: 'WEAPON' },
  { key: 'helm', label: 'HELM' },
  { key: 'ring', label: 'RING' },
  { key: 'rune', label: 'RUNE' },
];

export const SALVAGE_DEFAULTS = {
  common: 12,
  rare: 28,
  epic: 55,
  legendary: 110,
};

export const STAT_LABELS = {
  atk: 'ATK',
  attack: 'ATK',
  damage: 'DMG',
  damagebonus: 'DMG',
  dmg: 'DMG',
  dmgpct: 'DMG',
  damagepct: 'DMG',
  maxhp: 'HP',
  hp: 'HP',
  armor: 'ARMOR',
  def: 'DEF',
  defense: 'DEF',
  crit: 'CRIT',
  critchance: 'CRIT',
  critpct: 'CRIT',
  critdmg: 'CRIT DMG',
  speed: 'SPD',
  movespeed: 'SPD',
  movespeedpct: 'SPD',
  atkspeed: 'ATK SPD',
  attackspeed: 'ATK SPD',
  cdr: 'CDR',
  cooldownreduction: 'CDR',
  lifesteal: 'LEECH',
  maxresource: 'RES',
  resource: 'RES',
};

export const PERCENT_STAT_KEYS = new Set([
  'crit',
  'critchance',
  'critpct',
  'critdmg',
  'dmgpct',
  'damagepct',
  'movespeedpct',
  'atkspeed',
  'attackspeed',
  'cdr',
  'cooldownreduction',
  'lifesteal',
]);

export function normalizeItemRarity(rarity) {
  const r = String(rarity || 'common').trim().toLowerCase();
  if (r === 'legendary' || r === 'mythic') return 'legendary';
  if (r === 'epic') return 'epic';
  if (r === 'rare' || r === 'uncommon') return 'rare';
  return 'common';
}

export function normalizeItemSlot(slot) {
  const s = String(slot || 'weapon').trim().toLowerCase();
  if (s === 'helm' || s === 'helmet' || s === 'head') return 'helm';
  if (s === 'ring' || s === 'trinket') return 'ring';
  if (s === 'rune' || s === 'charm' || s === 'amulet') return 'rune';
  return 'weapon';
}

export function resolveAuraSlug(item) {
  const raw = String(item?.aura || item?.auraElement || item?.element || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('fire') || raw.includes('flame') || raw.includes('burn')) return 'fire';
  if (raw.includes('ice') || raw.includes('frost') || raw.includes('cryo')) return 'ice';
  if (raw.includes('light') || raw.includes('thunder') || raw.includes('storm') || raw.includes('volt')) return 'lightning';
  if (raw.includes('blood') || raw.includes('bleed') || raw.includes('crimson') || raw.includes('vamp')) return 'blood';
  return '';
}

export function renderAuraBadgeHtml(item) {
  const slug = resolveAuraSlug(item);
  if (!slug) return '';
  const rawLabel = String(item?.auraLabel || item?.aura || item?.auraElement || slug).toUpperCase();
  return `<span class="item-aura-badge item-aura-${slug}">${escapeHtml(rawLabel)}</span>`;
}

export function extractItemStatsMap(item) {
  const map = {};
  if (!item || typeof item !== 'object') return map;
  const src = item.stats && typeof item.stats === 'object' && !Array.isArray(item.stats) ? item.stats : item;
  for (const [rawKey, rawVal] of Object.entries(src)) {
    const num = Number(rawVal);
    if (!Number.isFinite(num) || num === 0) continue;
    const keyLower = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (STAT_LABELS[keyLower]) {
      const canon =
        keyLower === 'attack' || keyLower === 'damage' || keyLower === 'damagebonus' || keyLower === 'dmg'
          ? 'atk'
          : keyLower === 'maxhp'
            ? 'hp'
            : keyLower === 'def' || keyLower === 'defense'
              ? 'armor'
              : keyLower === 'critchance' || keyLower === 'critpct'
                ? 'crit'
                : keyLower === 'speed'
                  ? 'movespeed'
                  : keyLower === 'attackspeed'
                    ? 'atkspeed'
                    : keyLower === 'cooldownreduction'
                      ? 'cdr'
                      : keyLower;
      map[canon] = (map[canon] || 0) + num;
    }
  }
  return map;
}

export function formatStatValue(key, val) {
  const isPct = PERCENT_STAT_KEYS.has(key) || (Math.abs(val) > 0 && Math.abs(val) < 1);
  if (isPct) {
    const pct = Math.abs(val) < 1 ? Math.round(val * 100) : Math.round(val);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  }
  const rounded = Math.round(val);
  return `${rounded >= 0 ? '+' : ''}${rounded}`;
}

export function formatItemStatsHtml(item, equippedCounterpart = null) {
  const map = extractItemStatsMap(item);
  const eqMap = equippedCounterpart ? extractItemStatsMap(equippedCounterpart) : null;
  const keys = Array.from(new Set([...Object.keys(map), ...(eqMap ? Object.keys(eqMap) : [])]));

  if (keys.length === 0) {
    const fallbackText =
      typeof item?.stats === 'string'
        ? item.stats
        : item?.statsLabel || item?.bonusText || item?.desc || '';
    return escapeHtml(fallbackText || 'Balanced relic');
  }

  return keys
    .map((key) => {
      const val = map[key] || 0;
      const label = STAT_LABELS[key] || key.toUpperCase();
      let diffHtml = '';
      if (equippedCounterpart && eqMap) {
        const diff = val - (eqMap[key] || 0);
        if (Math.abs(diff) > 1e-4) {
          const diffStr = formatStatValue(key, diff);
          const color = diff > 0 ? '#68eb9f' : '#ff7b89';
          diffHtml = ` <span style="color:${color}">(${escapeHtml(diffStr)})</span>`;
        }
      } else if (val > 0 && eqMap === null && equippedCounterpart === undefined) {
        diffHtml = '';
      }
      if (val === 0 && diffHtml) {
        return `<span style="color:#a9b4cf">${escapeHtml(label)}${diffHtml}</span>`;
      }
      return `<span>${escapeHtml(formatStatValue(key, val))} ${escapeHtml(label)}${diffHtml}</span>`;
    })
    .join(' · ');
}

export function resolveSalvageGold(item) {
  const explicit = Number(item?.salvageGold ?? item?.sellValue ?? item?.salvageValue);
  if (Number.isFinite(explicit) && explicit > 0) return Math.round(explicit);
  return SALVAGE_DEFAULTS[normalizeItemRarity(item?.rarity)] || 12;
}

export function renderInvStatsBarHtml(invState) {
  const stats = invState?.stats && typeof invState.stats === 'object' ? invState.stats : {};
  const chips = [];
  const pushChip = (label, val) => {
    if (val === undefined || val === null || val === '') return;
    chips.push(`<div class="inv-stat-chip"><span>${escapeHtml(label)}</span><strong>${escapeHtml(val)}</strong></div>`);
  };
  if (stats.atk != null || stats.attack != null || stats.damage != null) {
    pushChip('ATK', Math.round(Number(stats.atk ?? stats.attack ?? stats.damage)));
  } else if (stats.dmgMult != null) {
    pushChip('DMG', `${Math.round(Number(stats.dmgMult) * 100)}%`);
  }
  if (stats.maxHp != null || stats.hp != null) {
    pushChip('MAX HP', Math.round(Number(stats.maxHp ?? stats.hp)));
  }
  if (stats.armor != null || stats.defense != null) {
    pushChip('ARMOR', Math.round(Number(stats.armor ?? stats.defense)));
  }
  if (stats.critChance != null || stats.crit != null) {
    const rawCrit = Number(stats.critChance ?? stats.crit);
    const critPct = rawCrit <= 1 ? Math.round(rawCrit * 100) : Math.round(rawCrit);
    pushChip('CRIT', `${critPct}%`);
  }
  if (stats.moveSpeed != null || stats.speed != null) {
    const rawSpd = Number(stats.moveSpeed ?? stats.speed);
    pushChip('SPD', rawSpd <= 3 ? `${Math.round(rawSpd * 100)}%` : Math.round(rawSpd));
  }
  if (invState?.gold != null || stats.gold != null) {
    pushChip('GOLD', `${Math.max(0, Math.round(Number(invState?.gold ?? stats.gold) || 0))}g`);
  }
  if (chips.length === 0) {
    pushChip('SLOTS', `${EQUIP_SLOTS.length} GEAR`);
  }
  return chips.join('');
}

export function renderEquippedSlotsHtml(equipped) {
  const eq = equipped && typeof equipped === 'object' ? equipped : {};
  return EQUIP_SLOTS.map(({ key, label }) => {
    const item = eq[key] || null;
    if (!item) {
      return `
        <div class="inv-slot-card is-empty" data-equip-slot="${key}">
          <div class="item-head">
            <span class="item-slot-label">${label}</span>
          </div>
          <div class="item-name">Empty Slot</div>
          <div class="item-stats">Equip from backpack</div>
        </div>
      `;
    }
    const rarity = normalizeItemRarity(item.rarity);
    return `
      <div class="inv-slot-card item-rarity-${rarity}" data-equip-slot="${key}">
        <div class="item-head">
          <span class="item-slot-label">${label} · ${escapeHtml(rarity.toUpperCase())}</span>
          ${renderAuraBadgeHtml(item)}
        </div>
        <div class="item-name">${escapeHtml(item.name || `${label} Relic`)}</div>
        <div class="item-stats">${formatItemStatsHtml(item, null)}</div>
      </div>
    `;
  }).join('');
}

export function renderBackpackGridHtml(backpack, equipped, capacity = 16) {
  const eq = equipped && typeof equipped === 'object' ? equipped : {};
  const list = Array.isArray(backpack) ? backpack.slice(0, capacity) : [];
  const cells = list.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      return `<div class="inv-bag-empty">EMPTY</div>`;
    }
    const slot = normalizeItemSlot(item.slot);
    const rarity = normalizeItemRarity(item.rarity);
    const counterpart = eq[slot] || null;
    const salvageGold = resolveSalvageGold(item);
    return `
      <div class="inv-bag-item item-rarity-${rarity}" data-bag-index="${idx}">
        <div class="item-head">
          <span class="item-slot-label">${escapeHtml(slot.toUpperCase())}</span>
          ${renderAuraBadgeHtml(item)}
        </div>
        <div class="item-name" title="${escapeHtml(item.name || 'Relic')}">${escapeHtml(item.name || 'Relic')}</div>
        <div class="item-stats">${formatItemStatsHtml(item, counterpart)}</div>
        <div class="item-actions">
          <button type="button" class="hud-btn btn-primary item-btn" data-inv-action="equip" data-bag-index="${idx}">EQUIP</button>
          <button type="button" class="hud-btn item-btn" data-inv-action="salvage" data-bag-index="${idx}">+${salvageGold}g</button>
        </div>
      </div>
    `;
  });

  while (cells.length < capacity) {
    cells.push(`<div class="inv-bag-empty">EMPTY</div>`);
  }
  return cells.join('');
}

export function renderStashGridHtml(items, mode, destFull, capacity) {
  const list = Array.isArray(items) ? items.slice(0, capacity) : [];
  const cells = list.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      return `<div class="stash-card-empty">EMPTY</div>`;
    }
    const slot = normalizeItemSlot(item.slot);
    const rarity = normalizeItemRarity(item.rarity);
    const actionLabel = mode === 'store' ? 'STORE →' : '← TAKE';
    return `
      <div class="stash-card item-rarity-${rarity}" data-stash-item-index="${idx}">
        <div class="item-head">
          <span class="item-slot-label">${escapeHtml(slot.toUpperCase())}</span>
          ${renderAuraBadgeHtml(item)}
        </div>
        <div class="item-name" title="${escapeHtml(item.name || 'Relic')}">${escapeHtml(item.name || 'Relic')}</div>
        <div class="item-stats">${formatItemStatsHtml(item, null)}</div>
        <button
          type="button"
          class="hud-btn btn-primary stash-btn"
          data-stash-action="${mode}"
          data-item-index="${idx}"
          ${destFull ? 'disabled' : ''}
        >${actionLabel}</button>
      </div>
    `;
  });
  while (cells.length < capacity) {
    cells.push(`<div class="stash-card-empty">EMPTY</div>`);
  }
  return cells.join('');
}

export function computeCollectionSig(state) {
  try {
    return JSON.stringify(state);
  } catch {
    return String(Date.now());
  }
}
