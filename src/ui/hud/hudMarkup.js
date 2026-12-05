import { escapeHtml } from './format.js';

export const COMPASS_ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];

export function computeQuestCompassArrow(px, pz, gx, gz) {
  if (!Number.isFinite(px) || !Number.isFinite(pz) || !Number.isFinite(gx) || !Number.isFinite(gz)) {
    return null;
  }
  const dx = gx - px;
  const dz = gz - pz;
  const dist = Math.hypot(dx, dz);
  if (dist <= 55) {
    return { arrow: '✦', dist };
  }
  const deg = ((Math.atan2(dz, dx) * 180) / Math.PI + 360) % 360;
  const idx = Math.round(deg / 45) % 8;
  return { arrow: COMPASS_ARROWS[idx] || '→', dist };
}

export function renderUpgradeCardsMarkup(cards, isMastery = false) {
  return cards
    .map((card, idx) => {
      const title = card?.name || card?.title || `Blessing ${idx + 1}`;
      const rarity = isMastery
        ? String(card?.tag || card?.branch || 'MASTERY').toUpperCase()
        : String(card?.rarity || 'RARE').toUpperCase();
      const raritySlug = String(card?.rarity || 'RARE').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const desc = card?.desc || card?.description || '';
      const tagClass = isMastery ? 'tag-mastery' : `tag-rarity-${escapeHtml(raritySlug)}`;
      return `
        <button
          type="button"
          class="upgrade-card rarity-${escapeHtml(raritySlug)}${isMastery ? ' is-mastery' : ''}"
          data-upgrade-index="${idx}"
          role="option"
        >
          <div class="upgrade-card-top">
            <span class="upgrade-title-row">
              <span class="upgrade-rarity-dot" aria-hidden="true"></span>
              <span class="upgrade-card-title">${escapeHtml(title)}</span>
            </span>
            <span class="upgrade-tag ${tagClass}">${escapeHtml(rarity)}</span>
          </div>
          <p class="upgrade-card-desc">${escapeHtml(desc)}</p>
        </button>
      `;
    })
    .join('');
}

export function renderStatusTagsHtml(statuses) {
  return statuses
    .map((tag) => {
      const slug = tag.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return `<span class="status-tag status-${escapeHtml(slug)}">${escapeHtml(tag.toUpperCase())}</span>`;
    })
    .join('');
}

export function parseInteractPrompt(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^\[([a-z0-9]+)\]\s*(.+)$/i);
    if (match) {
      return { key: match[1].toUpperCase(), label: match[2].trim() };
    }
    return { key: 'E', label: trimmed };
  }
  if (typeof raw === 'object') {
    const label = String(raw.label || raw.text || '').trim();
    if (!label) return null;
    const match = label.match(/^\[([a-z0-9]+)\]\s*(.+)$/i);
    const key = String(raw.key || (match ? match[1] : 'E')).toUpperCase();
    return { key, label: match ? match[2].trim() : label };
  }
  return null;
}

export function renderMapRegionsHtml(mapState) {
  const regions = Array.isArray(mapState?.regions) ? mapState.regions : [];
  const dungeons = Array.isArray(mapState?.dungeons) ? mapState.dungeons : [];
  const rows = [];

  for (const d of dungeons) {
    const cleared = Boolean(d?.cleared);
    rows.push(`
      <div class="map-list-row">
        <div class="map-row-main">
          <span class="map-row-name">${escapeHtml(d.name || d.id || 'Dungeon')}</span>
          ${d.bossName ? `<span class="map-row-sub">Boss: ${escapeHtml(d.bossName)}</span>` : ''}
        </div>
        <span class="map-status-tag${cleared ? ' is-cleared' : ''}">${cleared ? 'CLEARED' : 'DUNGEON'}</span>
      </div>
    `);
  }

  for (const r of regions) {
    rows.push(`
      <div class="map-list-row">
        <div class="map-row-main">
          <span class="map-row-name">${escapeHtml(r.name || r.id || 'Region')}</span>
          ${r.subtitle ? `<span class="map-row-sub">${escapeHtml(r.subtitle)}</span>` : ''}
        </div>
        <span class="map-status-tag">REGION</span>
      </div>
    `);
  }

  return rows.length > 0
    ? rows.join('')
    : '<div class="map-list-row"><span class="map-row-sub">Explore the Overworld to chart regions.</span></div>';
}

export function renderFastTravelHtml(campfires, inDungeon) {
  if (!Array.isArray(campfires) || campfires.length === 0) {
    return '<div class="map-list-row"><span class="map-row-sub">Discover campfires to unlock fast travel.</span></div>';
  }
  return campfires
    .map((cf, idx) => {
      const unlocked = Boolean(cf?.unlocked ?? true);
      const canTravel = unlocked && !inDungeon;
      const name = cf?.name || cf?.regionName || cf?.id || `Campfire ${idx + 1}`;
      const sub = !unlocked
        ? 'Undiscovered'
        : inDungeon
          ? 'Exit dungeon first'
          : 'Lit sanctuary';
      return `
        <div class="map-list-row">
          <div class="map-row-main">
            <span class="map-row-name">${escapeHtml(name)}</span>
            <span class="map-row-sub">${escapeHtml(sub)}</span>
          </div>
          <button
            type="button"
            class="hud-btn map-travel-btn"
            data-campfire-index="${idx}"
            ${canTravel ? '' : 'disabled'}
          >${unlocked ? 'TRAVEL' : 'LOCKED'}</button>
        </div>
      `;
    })
    .join('');
}

export function resolveDayPhaseFromSnapshot(snapshot) {
  if (snapshot?.dayPhase) {
    return String(snapshot.dayPhase).trim().toUpperCase();
  }
  const t = Number(snapshot?.dayTime);
  if (!Number.isFinite(t)) return '';
  const wrapped = ((t % 1) + 1) % 1;
  if (wrapped < 0.16 || wrapped >= 0.84) return 'NIGHT';
  if (wrapped < 0.30) return 'DAWN';
  if (wrapped < 0.70) return 'DAY';
  return 'DUSK';
}
