import { getQuestSnapshot } from '../game/inventory.js';

export function resolveDayPhase(t) {
  const wrapped = ((Number(t) || 0) % 1 + 1) % 1;
  if (wrapped >= 0.92 || wrapped < 0.12) return 'DAWN';
  if (wrapped >= 0.12 && wrapped < 0.44) return 'DAY';
  if (wrapped >= 0.44 && wrapped < 0.60) return 'DUSK';
  return 'NIGHT';
}

export function buildQuestGuideState(player, sceneManager) {
  const questSnap = getQuestSnapshot(player.quests, sceneManager.clearedDungeons, player.level);
  const activeQuest = questSnap?.active || null;
  const hasCoords = Number.isFinite(questSnap?.guideWx) && Number.isFinite(questSnap?.guideWz);
  const questGuide = hasCoords
    ? {
        wx: questSnap.guideWx,
        wz: questSnap.guideWz,
        guideWx: questSnap.guideWx,
        guideWz: questSnap.guideWz,
        zoneHint: questSnap.zoneHint || '',
        actionHint: questSnap.actionHint || '',
        label: questSnap.zoneHint || activeQuest?.title || 'Objetivo',
      }
    : null;

  const activeScene = sceneManager.activeScene;
  let minimapGuide = null;
  if (sceneManager.isOverworld && !sceneManager.isBossRush) {
    minimapGuide = questGuide;
  } else if (activeScene?.exitPortal?.active && Number.isFinite(activeScene.exitPortal.wx)) {
    minimapGuide = {
      wx: activeScene.exitPortal.wx,
      wz: activeScene.exitPortal.wz,
      label: 'Portal de Saída',
    };
  }

  return { questSnap, activeQuest, questGuide, minimapGuide };
}

export function buildZoneInfo(aliveEnemies = 0, player, sceneManager, monsterManager) {
  const activeScene = sceneManager.activeScene;
  const isBossRush = Boolean(activeScene?.isBossRush || sceneManager.isBossRush);
  if (sceneManager.isOverworld && !isBossRush) {
    const region = sceneManager.getRegionAt?.(player.wx, player.wz);
    return {
      isOverworld: true,
      regionId: region?.id || 'bastion_haven',
      zoneName: region?.name || sceneManager.getZoneName(player.wx, player.wz) || 'Bastion Haven',
      levelRange: region?.levelRange || 'Cidade Segura',
      recommendedLevel: region?.recommendedLevel ?? 1,
      safeZone: Boolean(region?.safeZone),
      materialId: region?.materialId || null,
    };
  }
  const pendingVanguard = Array.isArray(monsterManager.timedEvents)
    ? monsterManager.timedEvents.filter((ev) => ev?.isVanguardWave).length
    : 0;
  const waveLabel = isBossRush
    ? monsterManager.bossRushWave || 1
    : activeScene?.gateUnlocked
      ? 2
      : 1;
  return {
    isOverworld: false,
    zoneName: activeScene?.name || 'Dungeon',
    levelRange: activeScene?.levelRange || 'Dungeon',
    recommendedLevel: activeScene?.recommendedLevel ?? 1,
    safeZone: false,
    materialId: activeScene?.materialId || null,
    waveLabel,
    enemyCount: aliveEnemies + pendingVanguard,
  };
}
