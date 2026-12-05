import { saveRunProgress } from '../game/storage.js';
import { PAL } from '../../vendor/pixelfx/src/core/index.js';

// The combat context handed to the player, monsters, skills and the scene manager, moved from boot(). A plain literal
// with own enumerable properties (monsters.js spreads it: { ...ctx, player }); scene and arena stay getters and player
// stays a data property (boot reassigns it on hero change). app.hud is read when a callback runs (created after this).
export function createCombatCtx(app) {
  const {
    S, sceneManager, camera, monsterManager, input, audio, isBossRushUnlocked, startSceneTransition, persistRunStats,
    openUpgradeDraft, openNpcDialog, openStashDialog,
  } = app;

  const combatCtx = {
    sceneManager,
    get scene() {
      return sceneManager.activeScene;
    },
    get arena() {
      return sceneManager.activeScene;
    },
    camera,
    monsterManager,
    mgr: monsterManager,
    player: S.player,
    monsters: monsterManager.monsters,
    projectiles: monsterManager.projectiles,
    destructibles: monsterManager.destructibles,
    pickups: monsterManager.pickups,
    worldFx: monsterManager.worldFx,
    floatingTexts: monsterManager.floatingTexts,
    addHitstop(dur, opts) {
      if (!dur || dur <= 0) return;
      // Boss kill, stagger and parry ({ major: true }) may freeze longer than ordinary hits
      S.hitstopTimer = Math.max(S.hitstopTimer, Math.min(opts?.major ? 0.14 : 0.065, dur));
      if (dur >= 0.06) {
        input.rumble(
          Math.min(0.85, 0.28 + dur * 3.8),
          Math.min(0.65, 0.18 + dur * 2.8),
          Math.round(70 + dur * 650)
        );
      }
    },
    addShake(amp, dur) {
      camera.addShake(amp, dur);
    },
    rumble(strong = 0.5, weak = 0.3, durationMs = 110) {
      input.rumble(strong, weak, durationMs);
    },
    playSfx(name, opts) {
      const resolved =
        name === 'step' && sceneManager.isOverworld
          ? 'stepGrass'
          : name === 'crystal'
            ? 'xp'
            : name;
      audio.play(resolved, opts);
    },
    showBanner(text, durationMs = 1500) {
      app.hud.showBanner(text, durationMs);
    },
    requestEnterDungeon(dungeonId) {
      if (dungeonId === 'boss_rush') {
        combatCtx.requestEnterBossRush();
        return;
      }
      const palette =
        dungeonId === 'frozen_catacombs'
          ? PAL.ice
          : dungeonId === 'crypt_courtyard'
            ? PAL.fire
            : PAL.arcane;
      audio.play('portal', { wx: S.player.wx });
      startSceneTransition({
        kind: 'enterDungeon',
        targetId: dungeonId,
        useBurn: false,
        palette,
      });
    },
    requestEnterBossRush() {
      // Same rule as the title and map buttons: the shrine and the menus must not open it early
      if (!isBossRushUnlocked()) {
        app.hud.showBanner('CLEAR ALL 3 DUNGEONS TO UNLOCK BOSS RUSH', 1700);
        return;
      }
      audio.play('portal', { wx: S.player.wx });
      startSceneTransition({
        kind: 'enterBossRush',
        useBurn: false,
        palette: PAL.lightning,
      });
    },
    requestExitDungeon() {
      audio.play('portal', { wx: S.player.wx });
      startSceneTransition({
        kind: 'exitDungeon',
        useBurn: false,
        palette: PAL.holy,
      });
    },
    onMasteryDraft(level, choices) {
      persistRunStats({ force: true });
      input.rumble(0.55, 0.45, 160);
      openUpgradeDraft({ reason: 'mastery', isMastery: true, level, cards: choices });
    },
    onLevelUpDraft(level) {
      persistRunStats({ force: true });
      openUpgradeDraft({ reason: 'levelup', level });
    },
    onDungeonCleared(dungeonId) {
      persistRunStats({ force: true });
      input.rumble(0.75, 0.6, 200);
      const clearedCount = sceneManager.clearedDungeons.size;
      if (clearedCount >= 3) {
        app.hud.showBanner('ALL 3 DUNGEONS CONQUERED! TORMENT & BOSS RUSH UNLOCKED!', 2400);
      }
      openUpgradeDraft({ reason: 'dungeon', dungeonId, level: S.player.level });
    },
    onBossRushCleared(elapsedSec) {
      const firstClear = S.records.bossRushBestSec == null;
      const sec = Math.max(1, Math.round(Number(elapsedSec) || 1));
      S.records = saveRunProgress({
        bossRushBestSec: sec,
        unlockedTorment: Math.max(3, sceneManager.unlockedTorment || 0),
        tormentLevel: sceneManager.tormentLevel || 0,
      });
      input.rumble(0.9, 0.75, 280);
      persistRunStats({ force: true });
      // The blessing pick is a one-time reward; repeat clears keep the legendary and cores drop
      if (firstClear) openUpgradeDraft({ reason: 'dungeon', dungeonId: 'boss_rush', level: S.player.level });
    },
    onWaveCleared(wave, wasBossWave) {
      persistRunStats({ force: true });
      openUpgradeDraft({ reason: 'wave', wave, wasBossWave, level: S.player.level });
    },
    onChestOpened() {
      persistRunStats({ force: true });
    },
    onDynamicEventCompleted() {
      persistRunStats({ force: true });
    },
    onTormentUnlocked() {
      persistRunStats({ force: true });
    },
    onTalkNpc(npc) {
      openNpcDialog(npc);
    },
    openNpcModal(npc) {
      openNpcDialog(npc);
    },
    openStashModal() {
      openStashDialog();
    },
    onOpenStash() {
      openStashDialog();
    },
  };
  return combatCtx;
}
