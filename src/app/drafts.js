import { ownsMasteryTier } from '../game/upgrades.js';

export function buildDraftHeaderOpts(draftInfo, player) {
  if (draftInfo?.isMastery || draftInfo?.reason === 'mastery') {
    const lvl = Math.max(1, Math.round(Number(draftInfo.level ?? player.level) || 5));
    return {
      eyebrow: `SKILL MASTERY · LVL ${lvl}!`,
      level: lvl,
      isMastery: true,
    };
  }
  if (draftInfo?.reason === 'dungeon') {
    return { eyebrow: 'DUNGEON BLESSING' };
  }
  if (draftInfo?.reason === 'levelup') {
    return { level: Math.max(1, Math.round(Number(draftInfo.level ?? player.level) || 1)) };
  }
  return { eyebrow: 'BLESSING OF THE ARENA' };
}

// Upgrade drafts (level-up, mastery, dungeon and wave card picks), moved from boot(). S fields, app.hud and
// app.combatCtx are read when a function runs (both are created after this factory).
const buildDraftHeaderOptsOf = buildDraftHeaderOpts;

export function createDrafts(app) {
  const { S, audio, input, persistRunStats } = app;

  // Re-opens saved card picks, plus a mastery pick for each tier (5, 10) the hero reached without owning one
  // of its own class: the level-up offer fires only once, when the level is crossed.
  function reopenDrafts(saved = []) {
    const drafts = Array.isArray(saved) ? [...saved] : [];
    for (const tier of [5, 10]) {
      if (S.player.level >= tier && !ownsMasteryTier(S.player, tier) && !drafts.some((d) => d.isMastery && d.level === tier)) {
        drafts.push({ reason: 'mastery', isMastery: true, level: tier });
      }
    }
    for (const d of drafts) openUpgradeDraft(d);
  }

  function buildDraftHeaderOpts(draftInfo) {
    return buildDraftHeaderOptsOf(draftInfo, S.player);
  }

  function openUpgradeDraft(draftInfo) {
    if (S.activeDraft) {
      S.pendingDrafts.push(draftInfo);
      app.hud.showUpgrades(S.activeDraft.cards, {
        ...S.activeDraft.headerOpts,
        queuedCount: S.pendingDrafts.length,
      });
      return;
    }
    const isMastery = Boolean(draftInfo?.isMastery || draftInfo?.reason === 'mastery');
    const cards = Array.isArray(draftInfo?.cards) && draftInfo.cards.length > 0
      ? draftInfo.cards
      : isMastery
        ? S.player.rollMasteries(draftInfo.level || S.player.level)
        : S.player.rollUpgrades(3);
    const headerOpts = buildDraftHeaderOpts(draftInfo);
    S.activeDraft = {
      reason: draftInfo?.reason || (isMastery ? 'mastery' : 'levelup'),
      isMastery,
      level: draftInfo?.level ?? S.player.level,
      dungeonId: draftInfo?.dungeonId || null,
      cards,
      headerOpts,
    };
    audio.play(isMastery ? 'quest' : 'cardDeal');
    app.hud.showUpgrades(cards, {
      ...headerOpts,
      queuedCount: S.pendingDrafts.length,
    });
  }

  // the body of the createHUD callback onPickUpgrade(card)
  function pickUpgrade(card) {
    audio.unlock();
    const draft = S.activeDraft;
    S.activeDraft = null;
    const isMastery = Boolean(draft?.isMastery || draft?.reason === 'mastery');
    if (card) {
      if (isMastery) {
        S.player.applyMastery(card, app.combatCtx);
        input.rumble(0.55, 0.4, 150);
      } else {
        S.player.applyUpgrade(card, app.combatCtx);
      }
    }
    persistRunStats({ force: true });

    if (draft?.reason === 'dungeon') {
      app.hud.showBanner('EXIT PORTAL OPEN — PRESS [E] TO RETURN', 2200);
    } else if (isMastery && card) {
      app.hud.showBanner(`${card.name.toUpperCase()} MASTERED!`, 1800);
    } else if (card) {
      app.hud.showBanner(`${card.name.toUpperCase()} ACQUIRED`, 1300);
    }

    if (S.pendingDrafts.length > 0) {
      const nextDraft = S.pendingDrafts.shift();
      openUpgradeDraft(nextDraft);
      return;
    }

    app.hud.hideUpgrades();
  }

  return { reopenDrafts, openUpgradeDraft, pickUpgrade };
}
