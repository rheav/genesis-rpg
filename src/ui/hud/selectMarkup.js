import { escapeHtml } from './format.js';
import { resolveModelListAndDescriptions } from './heroMeta.js';
import { HERO_PORTRAITS } from './portraits.js';

export function renderHeroCardMarkup(hero, isSelected) {
  const portrait = HERO_PORTRAITS[hero.id] || HERO_PORTRAITS.knight;
  const tagClass =
    hero.resourceLabel === 'MANA'
      ? 'tag-mana'
      : hero.resourceLabel === 'FOCUS'
        ? 'tag-focus'
        : hero.resourceLabel === 'FAITH'
          ? 'tag-faith'
          : hero.resourceLabel === 'SOUL'
            ? 'tag-soul'
            : hero.resourceLabel === 'GRACE'
              ? 'tag-grace'
              : 'tag-stamina';
  const subLabel =
    hero.subtitle ||
    (hero.id === 'mage'
      ? 'Warlock'
      : hero.id === 'ranger'
        ? 'Shadow Stalker'
        : hero.id === 'paladin'
          ? 'Celestial Templar'
          : hero.id === 'necromancer'
            ? 'Blightcaster'
            : hero.id === 'cleric'
              ? 'Luminary Oracle'
              : '');
  const subClass =
    hero.id === 'ranger'
      ? ' sub-ranger'
      : hero.id === 'paladin'
        ? ' sub-paladin'
        : hero.id === 'necromancer'
          ? ' sub-necromancer'
          : hero.id === 'cleric'
            ? ' sub-cleric'
            : '';
  const subHtml = subLabel
    ? ` <span class="hero-card-sub${subClass}">${escapeHtml(subLabel)}</span>`
    : '';
  const cardClass = `hero-card hero-card-${escapeHtml(hero.id)}${isSelected ? ' is-selected' : ''}`;
  const statsHtml = hero.stats
    .map(
      (s) =>
        `<div class="mini-stat"><span class="mini-k">${escapeHtml(s.label)}</span><strong class="mini-v">${escapeHtml(s.value)}</strong></div>`
    )
    .join('');

  const skillsHtml = hero.skills
    .map(
      (s) =>
        `<div class="skill-row" title="${escapeHtml(s.desc)}">
          <span class="kit-key">${escapeHtml(s.key)}</span>
          <span class="skill-row-name">${escapeHtml(s.name)}</span>
          <span class="skill-row-desc">${escapeHtml(s.desc)}</span>
        </div>`
    )
    .join('');

  return `
    <article
      class="${cardClass}"
      data-hero-id="${escapeHtml(hero.id)}"
      role="option"
      tabindex="0"
      aria-selected="${isSelected ? 'true' : 'false'}"
    >
      <div class="hero-card-top">
        <div class="hero-card-portrait" aria-hidden="true">${portrait}</div>
        <div class="hero-card-heading">
          <div class="hero-card-title-row">
            <h2 class="hero-card-name">${escapeHtml(hero.name)}${subHtml}</h2>
            <span class="hero-card-tag ${tagClass}">${escapeHtml(hero.resourceLabel)}</span>
          </div>
          <p class="hero-card-fantasy" title="${escapeHtml(hero.fantasy)}">${escapeHtml(hero.fantasy)}</p>
        </div>
      </div>

      <div class="hero-card-stats">${statsHtml}</div>

      <div class="hero-card-kit">
        <div class="kit-summary-row" title="${escapeHtml(hero.attack.desc)}">
          <span class="kit-key">${escapeHtml(hero.attack.key || '1')}</span>
          <div class="kit-info">
            <span class="kit-label">Attack · ${escapeHtml(hero.attack.name)}</span>
            <span class="kit-desc">${escapeHtml(hero.attack.desc)}</span>
          </div>
        </div>
        <div class="kit-summary-row" title="${escapeHtml(hero.defense.desc)}">
          <span class="kit-key">${escapeHtml(hero.defense.key || '2')}</span>
          <div class="kit-info">
            <span class="kit-label">Defense · ${escapeHtml(hero.defense.fullName || hero.defense.name)}</span>
            <span class="kit-desc">${escapeHtml(hero.defense.desc)}</span>
          </div>
        </div>
      </div>

      <div class="hero-card-skills">${skillsHtml}</div>
    </article>
  `;
}

export function renderModelCardsMarkup(heroId, selectedStyle, organicMod, heroesMod) {
  const models = resolveModelListAndDescriptions(heroId, organicMod, heroesMod);
  const portraitSvg = HERO_PORTRAITS[heroId] || HERO_PORTRAITS.knight;
  return models
    .map((m) => {
      const isSelected = m.id === selectedStyle;
      const safeId = escapeHtml(m.id);
      return `
        <article
          class="model-card model-card-${safeId}${isSelected ? ' is-selected' : ''}"
          data-visual-style="${safeId}"
          role="option"
          tabindex="0"
          aria-selected="${isSelected ? 'true' : 'false'}"
        >
          <div class="model-card-stage" aria-hidden="true">
            <div class="model-card-fallback">${portraitSvg}</div>
            <canvas class="model-preview-canvas is-hidden" width="64" height="64" data-model-canvas="${safeId}"></canvas>
          </div>
          <div class="model-card-body">
            <div class="model-card-title-row">
              <span class="model-card-title">${escapeHtml(m.title)}</span>
              <span class="model-card-badge${m.isDefault ? ' is-default' : ''}">${escapeHtml(m.badge)}</span>
            </div>
            <p class="model-card-desc" title="${escapeHtml(m.desc)}">${escapeHtml(m.desc)}</p>
            <span class="model-card-meta">${escapeHtml(m.aspect)}</span>
          </div>
        </article>
      `;
    })
    .join('');
}

export function drawOrganicPreviewOnCanvas(canvas, organicMod, heroId, visualStyle, opts) {
  if (!canvas || typeof organicMod?.renderOrganicHeroPreview !== 'function') return false;
  try {
    const ctx = canvas.getContext?.('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    organicMod.renderOrganicHeroPreview(canvas, heroId, visualStyle, opts);
    return true;
  } catch {
    return false;
  }
}
