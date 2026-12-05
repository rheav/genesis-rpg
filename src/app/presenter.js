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

// createPresenter's boot-shaped wrappers below shadow these two names
const buildQuestGuideStateOf = buildQuestGuideState;
const buildZoneInfoOf = buildZoneInfo;

// Per-frame presentation, moved from boot(): the HUD state and the world render. S fields and app.hud are read
// when a function runs; isBossRushUnlocked and buildStashModalState are boot() functions put on app.
export function createPresenter(app) {
  const { S, sceneManager, monsterManager, renderer, camera, input, audio, isBossRushUnlocked, buildStashModalState } =
    app;

  function buildQuestGuideState() {
    return buildQuestGuideStateOf(S.player, sceneManager);
  }

  function buildZoneInfo(aliveEnemies = 0) {
    return buildZoneInfoOf(aliveEnemies, S.player, sceneManager, monsterManager);
  }

  function updateHud() {
    const minimapData = sceneManager.getMinimapData(S.player, monsterManager.monsters);
    const nearby =
      S.mode === 'playing' && !S.transitionState
        ? sceneManager.getNearbyInteractable(S.player.wx, S.player.wz)
        : null;
    const rawTarget = monsterManager.getTargetEnemy(S.player);
    const target =
      rawTarget &&
      rawTarget.kind === 'dummy' &&
      !(monsterManager.lastTargetId === rawTarget.id && monsterManager.lastTargetTimer > 0)
        ? null
        : rawTarget;
    const boss = monsterManager.getBossSnapshot?.() || null;

    let aliveEnemies = 0;
    const monsters = monsterManager.monsters;
    for (let i = 0; i < monsters.length; i++) {
      if (monsters[i].kind !== 'dummy' && monsters[i].hp > 0) {
        aliveEnemies++;
      }
    }

    const activeScene = sceneManager.activeScene;
    const isBossRush = Boolean(activeScene?.isBossRush);
    const zoneInfo = buildZoneInfo(aliveEnemies);
    const { questSnap, activeQuest, questGuide, minimapGuide } = buildQuestGuideState();
    const hudBiomeId = sceneManager.isOverworld
      ? 'courtyard'
      : activeScene?.id === 'frozen_catacombs'
        ? 'crypt'
        : activeScene?.id === 'storm_sanctum' || isBossRush
          ? 'sanctum'
          : 'courtyard';

    app.hud.updateState({
      ...S.player.getHudSnapshot(),
      quests: questSnap,
      quest: activeQuest,
      questGuide,
      minimapGuide,
      playerPos: { wx: S.player.wx, wz: S.player.wz },
      materials: { ...(S.player.materials || {}) },
      zoneInfo,
      wave: isBossRush ? monsterManager.bossRushWave || 1 : monsterManager.wave,
      kills: monsterManager.kills,
      aliveEnemies,
      biomeId: hudBiomeId,
      biomeName: zoneInfo.zoneName || minimapData.zoneName,
      zoneName: zoneInfo.zoneName || minimapData.zoneName,
      dungeonsCleared: minimapData.dungeonsCleared,
      totalDungeons: minimapData.totalDungeons,
      minimapData,
      interactPrompt: nearby ? nearby.label : null,
      runTimeSec: S.runTimeSec,
      dayTime: S.dayTime,
      dayPhase: resolveDayPhase(S.dayTime),
      tormentLevel: sceneManager.tormentLevel,
      unlockedTorment: sceneManager.unlockedTorment,
      bossRushUnlocked: isBossRushUnlocked(),
      bossRushActive: isBossRush,
      bossRushTimeSec: isBossRush ? Math.max(0, monsterManager.bossRushElapsed || 0) : null,
      bossRushWave: isBossRush ? monsterManager.bossRushWave || 1 : null,
      gamepadConnected: input.isGamepadConnected(),
      stashModal: S.mode === 'stash' ? buildStashModalState() : null,
      boss,
      targetEnemy: target
        ? {
            id: target.id,
            name: target.name,
            kind: target.kind,
            isBoss: Boolean(target.isBoss),
            hp: target.hp,
            maxHp: target.maxHp,
            posture: target.posture || 0,
            maxPosture: target.maxPosture || 0,
            statuses: target.statuses || [],
          }
        : null,
      muted: audio.isMuted(),
      fullscreen: Boolean(document.fullscreenElement),
    });
  }

  function renderCurrentFrame() {
    const activeScene = sceneManager.activeScene;
    const region = sceneManager.isOverworld
      ? sceneManager.getRegionAt?.(S.player.wx, S.player.wz)
      : null;
    const weather = sceneManager.isOverworld
      ? region?.weather ?? activeScene?.weather ?? 'clear'
      : activeScene?.weather ?? 'clear';
    const nearby =
      S.mode === 'playing' && !S.transitionState && S.player.hp > 0
        ? sceneManager.getNearbyInteractable(S.player.wx, S.player.wz)
        : null;
    const { minimapGuide } = buildQuestGuideState();

    renderer.render(
      {
        scene: activeScene,
        player: S.player,
        companion: S.player?.companion || null,
        monsters: monsterManager.monsters,
        destructibles: monsterManager.destructibles,
        pickups: monsterManager.pickups,
        npcs: activeScene?.npcs || [],
        buttons: activeScene?.buttons || [],
        activeEvent: sceneManager.activeEvent || activeScene?.activeEvent || null,
        stash: activeScene?.stash || activeScene?.stashChest || null,
        bossShrine: activeScene?.bossShrine || null,
        poisonPools: sceneManager.isOverworld ? activeScene?.poisonPools || [] : [],
        dayTime: S.dayTime,
        weather,
        chests: activeScene?.chests || [],
        levers: activeScene?.levers || [],
        doors: activeScene?.doors || [],
        traps: activeScene?.traps || activeScene?.spikes || [],
        portal: monsterManager.portal || activeScene?.portal || null,
        nearbyInteractable: nearby,
        minimapGuide,
        projectiles: monsterManager.projectiles,
        worldFx: monsterManager.worldFx,
        floatingTexts: monsterManager.floatingTexts,
        aimCursor: S.mode === 'playing' && !S.transitionState ? S.player.aimCursor : null,
        overlayFx: S.overlayFx,
        transitionFx: S.transitionState ? S.transitionState.fx : null,
      },
      camera,
      activeScene
    );
  }

  return { updateHud, renderCurrentFrame };
}
