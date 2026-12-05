import { saveCampaignRun, saveRunProgress } from '../game/storage.js';

export function resolveBootTorment(records, initialSave) {
  const bootUnlockedTorment = Math.max(
    records.unlockedTorment || 0,
    initialSave?.unlockedTorment || 0,
    (records.dungeonsCleared || 0) >= 3 ? 3 : 0
  );
  const bootTormentLevel = Math.min(
    bootUnlockedTorment,
    records.tormentLevel ?? initialSave?.tormentLevel ?? 0
  );
  return { bootUnlockedTorment, bootTormentLevel };
}

// Campaign autosave and the run records, moved from boot(). S fields and app.hud are read when a function runs.
export function createPersistence(app) {
  const { S, sceneManager, monsterManager } = app;

  function buildCampaignSnapshot() {
    if (!S.hasEnteredArena || !S.player) return null;
    const runData = S.player.exportRunData();
    const worldState = sceneManager.exportWorldState(S.player);
    const zoneName = sceneManager.getZoneName(S.player.wx, S.player.wz);
    return {
      ...runData,
      zoneName,
      regionName: zoneName,
      activeScene: worldState.activeId,
      playerPos: worldState.playerPos,
      clearedDungeons: worldState.clearedDungeons,
      unlockedCampfires: worldState.unlockedCampfires,
      openedChests: worldState.openedChests,
      lastCampfire: worldState.lastCampfire,
      unlockedTorment: worldState.unlockedTorment ?? sceneManager.unlockedTorment,
      tormentLevel: worldState.tormentLevel ?? sceneManager.tormentLevel,
      worldState,
      runTimeSec: Math.floor(S.runTimeSec),
      pendingDrafts: [S.activeDraft, ...S.pendingDrafts].filter(Boolean).map((d) => ({
        reason: d.reason,
        level: d.level,
        isMastery: Boolean(d.isMastery || d.reason === 'mastery'),
        dungeonId: d.dungeonId || null,
        cards: Array.isArray(d.cards) ? d.cards : null,
      })),
    };
  }

  function saveCurrentCampaign() {
    const snap = buildCampaignSnapshot();
    if (!snap) return null;
    const saved = saveCampaignRun(snap);
    if (!saved && !S.saveFailureShown) {
      S.saveFailureShown = true; // once per session: the autosave retries every 3 s
      app.hud.showBanner('SAVE FAILED — BROWSER STORAGE IS FULL OR BLOCKED', 3200);
    }
    return saved;
  }

  function persistRunStats({ force = false, runIncrement = 0 } = {}) {
    const kills = monsterManager.kills || 0;
    const gold = S.player?.gold || 0;
    const level = S.player?.level || 1;
    const clearedList = Array.from(sceneManager.clearedDungeons);
    S.maxRunCombo = Math.max(S.maxRunCombo, S.player?.combo || 0);

    const killsDelta = Math.max(0, kills - S.persistedRunKills);
    const goldDelta = Math.max(0, gold - S.persistedRunGold);
    const changed =
      force ||
      runIncrement > 0 ||
      killsDelta > 0 ||
      goldDelta > 0 ||
      level > S.lastPersistedLevel ||
      S.maxRunCombo > S.records.maxCombo ||
      clearedList.length > (S.records.dungeonsCleared || 0);

    if (!changed) return false;

    S.persistedRunKills += killsDelta;
    S.persistedRunGold += goldDelta;
    S.lastPersistedLevel = Math.max(S.lastPersistedLevel, level);

    S.records = saveRunProgress({
      bestWave: Math.max(S.records.bestWave || 0, clearedList.length + 1),
      bestLevel: level,
      maxCombo: S.maxRunCombo,
      killsDelta,
      goldDelta,
      bestTimeSec: Math.floor(S.runTimeSec),
      dungeonsCleared: clearedList,
      clearedDungeons: clearedList,
      unlockedTorment: Math.max(S.records.unlockedTorment || 0, sceneManager.unlockedTorment || 0),
      tormentLevel: sceneManager.tormentLevel || 0,
      runIncrement,
    });

    if (S.hasEnteredArena) {
      saveCurrentCampaign();
    }
    return true;
  }

  return { saveCurrentCampaign, persistRunStats };
}
