import { confirmDialog } from '../../confirm-dialog.js';
import { formatDuration, normalizeClearedCount } from '../format.js';

// Title screen: records, CONTINUE summary of the saved run, NEW RUN / CONTINUE / BOSS RUSH buttons.
export function createTitleScreen({ dom, callbacks, listen, syncTormentAndBossRushUi, setCachedHeroesMeta, hideSelect, hideUpgrades, closeMenu, closeMouseConfig, closeWorldMap, closeInventory, closeNpcModal, closeStashModal }) {
  let lastSavedRun = null;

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
      setCachedHeroesMeta(resolvedHeroesMeta);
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

  function getLastSavedRun() {
    return lastSavedRun;
  }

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

  if (dom.btnBossRush) {
    listen(dom.btnBossRush, 'click', () => {
      if (dom.btnBossRush.disabled) return;
      dom.btnBossRush.blur();
      hideTitle();
      callbacks.onStartBossRush?.();
    });
  }

  return { showTitle, hideTitle, getLastSavedRun };
}
