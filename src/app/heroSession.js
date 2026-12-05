import { HEROES, createPlayer, getHeroVisualStyle } from '../game/heroes.js';
import { loadCampaignRun, clearCampaignRun, saveHeroVisualStyle } from '../game/storage.js';
import { giveItemToPlayer, MAX_BACKPACK_SIZE } from '../game/inventory.js';

const STANCE_CONFIG_BY_HERO = {
  paladin: { valid: new Set(['hammer', 'sword_shield']), defaultStance: 'hammer' },
  necromancer: { valid: new Set(['scythe', 'staff']), defaultStance: 'scythe' },
  cleric: { valid: new Set(['holy_bow', 'censer']), defaultStance: 'holy_bow' },
};

export function resolveHeroStance(heroId, candidateStance) {
  const cfg = STANCE_CONFIG_BY_HERO[heroId];
  if (!cfg) return null;
  const normalized = String(candidateStance || '').trim().toLowerCase();
  return cfg.valid.has(normalized) ? normalized : cfg.defaultStance;
}

// Hero session moved from boot(): enter with a hero (new run or mid-run switch), continue a saved run, pick a visual
// style and start Boss Rush from the menu. S fields, app.hud and app.combatCtx are read when a function runs.
export function createHeroSession(app) {
  const {
    S, sceneManager, camera, audio, input, monsterManager,
    syncViewportSize, openHeroSelect, closeHeroSelect, saveCurrentCampaign, syncAudioState, updateHud, persistRunStats,
    reopenDrafts,
  } = app;

  function enterWithHero(heroId, requestedStyle = null) {
    audio.unlock();
    audio.play('select');

    const id = HEROES[heroId] ? heroId : 'knight';
    const isFirstEntry = !S.hasEnteredArena;
    const prevPlayer = S.player;
    if (!isFirstEntry && prevPlayer && prevPlayer.id !== id) {
      // Off-class gear goes to the backpack; a full pack would auto-salvage it into gold, so refuse instead
      const offClass = ['weapon', 'helm', 'ring', 'rune'].filter((slot) => {
        const eq = prevPlayer.equipment?.[slot];
        return eq && eq.hero && eq.hero !== 'all' && eq.hero !== id;
      }).length;
      const missing = offClass - (MAX_BACKPACK_SIZE - (prevPlayer.backpack?.length || 0));
      if (missing > 0) {
        closeHeroSelect();
        app.hud.showBanner(`FREE ${missing} BACKPACK SLOT${missing > 1 ? 'S' : ''} TO SWITCH HERO`, 2000);
        return;
      }
    }
    const spawnX = isFirstEntry ? sceneManager.overworld.spawnPoint.wx : prevPlayer.wx;
    const spawnZ = isFirstEntry ? sceneManager.overworld.spawnPoint.wz : prevPlayer.wz;
    const clamped = sceneManager.clampPos(spawnX, spawnZ, 10);

    const chosenStyle =
      typeof requestedStyle === 'string' && requestedStyle.trim()
        ? requestedStyle.trim().toLowerCase()
        : S.heroVisualStyles[id] || getHeroVisualStyle(id);
    S.heroVisualStyles = saveHeroVisualStyle(id, chosenStyle);
    const finalStyle = S.heroVisualStyles[id] || chosenStyle;

    S.player = createPlayer(id, {
      wx: clamped.wx,
      wz: clamped.wz,
      visualStyle: finalStyle,
    });
    S.player.weaponStance = resolveHeroStance(id, S.player.weaponStance);
    app.combatCtx.player = S.player;
    S.reviveTimer = 0;
    S.hitstopTimer = 0;
    S.activeNpc = null;
    S.activeDraft = null;
    S.pendingDrafts.length = 0;
    app.hud.hideUpgrades();
    app.hud.closeMenu?.(false);
    app.hud.closeInventory(false);
    app.hud.closeNpcModal(false);
    app.hud.closeStashModal(false);
    S.pendingCombatActions.length = 0;
    input.consumeActions();

    if (isFirstEntry) {
      S.runTimeSec = 0;
      S.maxRunCombo = 0;
      S.persistedRunKills = 0;
      S.persistedRunGold = 0;
      S.lastPersistedLevel = 1;
      clearCampaignRun();
      sceneManager.reset(app.combatCtx, S.player, {
        unlockedTorment: S.records.unlockedTorment || 0,
        tormentLevel: sceneManager.tormentLevel ?? S.records.tormentLevel ?? 0,
      });
      S.hasEnteredArena = true;
      persistRunStats({ force: true, runIncrement: 1 });
    } else if (prevPlayer) {
      // Preserve full Phase 6-13 run progression when switching champions or visual models mid-adventure
      const prevRun = prevPlayer.exportRunData();
      delete prevRun.wx;
      delete prevRun.wz;
      if (prevPlayer.id !== id) {
        delete prevRun.weaponStance;
      }
      prevRun.visualStyle = finalStyle;
      S.player.restoreRunData(prevRun);
      S.player.setVisualStyle?.(finalStyle, false);
      S.player.weaponStance = resolveHeroStance(id, S.player.weaponStance);
      for (const slot of ['weapon', 'helm', 'ring', 'rune']) {
        const eq = S.player.equipment?.[slot];
        if (eq && eq.hero && eq.hero !== 'all' && eq.hero !== id) {
          S.player.equipment[slot] = null;
          giveItemToPlayer(S.player, eq, app.combatCtx);
        }
      }
      S.player.recomputeStats();
      // Same HP/resource share and the same cooldowns as before the switch: switching is not a free heal
      S.player.hp = Math.max(1, Math.round(S.player.maxHp * (prevPlayer.hp / Math.max(1, prevPlayer.maxHp))));
      S.player.resource = Math.round(S.player.maxResource * (prevPlayer.resource / Math.max(1, prevPlayer.maxResource)));
      for (const s of S.player.skills) {
        const prevSkill = prevPlayer.skills?.find((p) => p.key === s.key);
        if (prevSkill) s.cooldown = Math.min(s.maxCooldown, prevSkill.cooldown);
      }
      S.player.blinkCooldown = prevPlayer.blinkCooldown || 0;
      persistRunStats({ force: true });
    }

    S.mode = 'playing';
    app.hud.setHeroMeta({ ...HEROES[id], visualStyle: S.player.visualStyle });
    app.hud.setSelectedVisualStyle?.(S.player.visualStyle, id);
    app.hud.hideSelect();
    camera.snap(S.player.wx, S.player.wz);
    syncAudioState();
    updateHud();
    if (!isFirstEntry) reopenDrafts();

    if (isFirstEntry) {
      audio.play('wave', { wx: S.player.wx });
      app.hud.showBanner(`BASTION HAVEN — ${HEROES[id].name.toUpperCase()}`, 1900);
    } else {
      app.hud.showBanner(`${HEROES[id].name.toUpperCase()} READY`, 1400);
    }
  }

  function continueSavedRun(runData = null) {
    const save = runData && typeof runData === 'object' ? runData : loadCampaignRun();
    if (!save) {
      openHeroSelect();
      return;
    }
    audio.unlock();
    audio.play('select');

    const heroId = HEROES[save.heroId] ? save.heroId : 'knight';
    const fallbackSpawn = sceneManager.overworld.spawnPoint;
    const wx = save.playerPos?.wx ?? save.worldState?.playerPos?.wx ?? fallbackSpawn.wx;
    const wz = save.playerPos?.wz ?? save.worldState?.playerPos?.wz ?? fallbackSpawn.wz;
    const styleForRun = save.visualStyle || S.heroVisualStyles[heroId] || getHeroVisualStyle(heroId);
    S.heroVisualStyles = saveHeroVisualStyle(heroId, styleForRun);
    const resolvedRunStyle = S.heroVisualStyles[heroId] || styleForRun;

    S.player = createPlayer(heroId, {
      wx,
      wz,
      visualStyle: resolvedRunStyle,
    });
    app.combatCtx.player = S.player;
    S.player.restoreRunData({ ...save, visualStyle: resolvedRunStyle });
    S.player.setVisualStyle?.(resolvedRunStyle, false);
    S.player.weaponStance = resolveHeroStance(heroId, save.weaponStance ?? S.player.weaponStance);
    S.player.recomputeStats?.();
    sceneManager.restoreWorldState(save.worldState || save, app.combatCtx, S.player);

    S.runTimeSec = Number.isFinite(save.runTimeSec) ? save.runTimeSec : 0;
    S.maxRunCombo = Math.max(0, save.maxCombo || 0);
    S.persistedRunKills = save.kills || 0;
    S.persistedRunGold = save.gold || 0;
    S.lastPersistedLevel = S.player.level || 1;
    monsterManager.kills = Math.max(monsterManager.kills || 0, S.persistedRunKills);

    S.reviveTimer = 0;
    S.hitstopTimer = 0;
    S.activeNpc = null;
    S.activeDraft = null;
    S.pendingDrafts.length = 0;
    app.hud.hideUpgrades();
    app.hud.closeMenu?.(false);
    app.hud.closeInventory(false);
    app.hud.closeNpcModal(false);
    app.hud.closeStashModal(false);
    app.hud.closeWorldMap(false);
    app.hud.closeMouseConfig();
    S.pendingCombatActions.length = 0;
    input.consumeActions();

    S.hasEnteredArena = true;
    S.mode = 'playing';
    app.hud.hideTitle();
    app.hud.hideSelect();
    app.hud.setHeroMeta({ ...HEROES[heroId], visualStyle: S.player.visualStyle });
    app.hud.setSelectedVisualStyle?.(S.player.visualStyle, heroId);
    syncViewportSize();
    camera.snap(S.player.wx, S.player.wz);
    syncAudioState();
    updateHud();

    reopenDrafts(save.pendingDrafts);

    const zone = sceneManager.getZoneName(S.player.wx, S.player.wz);
    app.hud.showBanner(`RESUMED AT ${zone.toUpperCase()} — LVL ${S.player.level}`, 1900);
  }

  function selectVisualStyle(styleId, heroId) {
    audio.unlock();
    audio.play('select', { volume: 0.72 });
    const targetId = HEROES[heroId] ? heroId : app.hud.getSelectedHeroId?.() || S.player.id;
    S.heroVisualStyles = saveHeroVisualStyle(targetId, styleId);
    if (S.player && S.player.id === targetId && typeof S.player.setVisualStyle === 'function') {
      S.player.setVisualStyle(S.heroVisualStyles[targetId] || styleId, false);
      updateHud();
      if (S.hasEnteredArena) {
        saveCurrentCampaign();
      }
    }
  }

  function startBossRushFromMenu() {
    audio.unlock();
    if (!S.hasEnteredArena) {
      const existing = loadCampaignRun();
      if (existing) {
        continueSavedRun(existing);
      } else {
        enterWithHero('knight');
      }
    } else {
      S.mode = 'playing';
      app.hud.closeMenu?.(false);
      app.hud.closeWorldMap(false);
      app.hud.closeInventory(false);
      app.hud.closeNpcModal(false);
      app.hud.closeStashModal(false);
      syncAudioState();
    }
    app.combatCtx.requestEnterBossRush();
  }

  return { enterWithHero, continueSavedRun, selectVisualStyle, startBossRushFromMenu };
}
