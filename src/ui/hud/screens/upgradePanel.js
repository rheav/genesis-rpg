import { renderUpgradeCardsMarkup } from '../hudMarkup.js';

// Level-up / mastery card dock: the offered cards, showing and hiding the dock, and picking a card by click.
export function createUpgradePanel({ dom, callbacks, listen }) {
  let activeUpgradeCards = [];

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

  return { showUpgrades, hideUpgrades };
}
