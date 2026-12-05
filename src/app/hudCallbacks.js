import { saveRunProgress, saveMouseBinds, saveGamepadBinds } from '../game/storage.js';
import { createShopCallbacks } from './shopActions.js';

// The callbacks object passed to createHUD, moved from boot(), keys in the same order. The shop ones come from
// createShopCallbacks. S fields, app.hud and app.combatCtx are read when a callback runs.
export function createHudCallbacks(app) {
  const {
    S, sceneManager, audio, input, gamepad,
    openHeroSelect, continueSavedRun, selectVisualStyle, enterWithHero, pickUpgrade, toggleWorldMap, beginFastTravel,
    triggerQuickPotion, toggleInventory, closeNpcDialog, closeStashDialog, saveCurrentCampaign, updateHud,
    startBossRushFromMenu, toggleSprint, toggleWeaponStance, respawnCurrentZone, toggleFullscreen, toggleMenu,
    setMouseConfigOpen,
  } = app;
  const shop = createShopCallbacks(app);

  return {
    onStartGame() {
      audio.unlock();
      audio.play('select');
      openHeroSelect();
    },
    onContinueRun(savedRun) {
      continueSavedRun(savedRun);
    },
    onSelectVisualStyle(styleId, heroId) {
      selectVisualStyle(styleId, heroId);
    },
    onSelectHero(heroId, visualStyle) {
      enterWithHero(heroId, visualStyle ?? app.hud.getSelectedVisualStyle?.());
    },
    onPickUpgrade(card) {
      pickUpgrade(card);
    },
    onInteract() {
      audio.unlock();
      if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
      sceneManager.interact(S.player, app.combatCtx);
    },
    onToggleMap(forceState) {
      toggleWorldMap(forceState);
    },
    onFastTravel(campfire) {
      beginFastTravel(campfire);
    },
    onUsePotion(kind) {
      triggerQuickPotion(kind);
    },
    onToggleInventory(forceState) {
      toggleInventory(forceState);
    },
    onEquipItem: shop.onEquipItem,
    onSalvageItem: shop.onSalvageItem,
    onCloseNpc() {
      closeNpcDialog();
    },
    onBlacksmithUpgrade: shop.onBlacksmithUpgrade,
    onBlacksmithEnchant: shop.onBlacksmithEnchant,
    onBlacksmithFuse: shop.onBlacksmithFuse,
    onStashStore: shop.onStashStore,
    onStashTake: shop.onStashTake,
    onCloseStash() {
      closeStashDialog();
    },
    onSetTorment(tier) {
      audio.unlock();
      audio.play('select');
      const next = sceneManager.setTormentLevel(tier, app.combatCtx);
      S.records = saveRunProgress({
        unlockedTorment: Math.max(S.records.unlockedTorment || 0, sceneManager.unlockedTorment || 0),
        tormentLevel: next,
      });
      if (S.hasEnteredArena) {
        saveCurrentCampaign();
      }
      const tierNames = ['NORMAL', 'TORMENT I', 'TORMENT II', 'TORMENT III'];
      app.hud.showBanner(`DIFFICULTY: ${tierNames[next] || 'NORMAL'}`, 1400);
      updateHud();
    },
    onStartBossRush() {
      startBossRushFromMenu();
    },
    onToggleSprint() {
      toggleSprint();
    },
    onToggleStance() {
      toggleWeaponStance();
    },
    onAlchemistBuy: shop.onAlchemistBuy,
    onQuestAction: shop.onQuestAction,
    onTriggerAction(actionKey) {
      audio.unlock();
      if (S.mode !== 'playing' || S.transitionState) return;
      input.pushUiAction(actionKey);
    },
    onRespawnWave() {
      respawnCurrentZone();
    },
    onToggleMute() {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      if (!audio.isMuted()) {
        audio.play('select');
      }
    },
    onToggleFullscreen() {
      toggleFullscreen();
    },
    onOpenSelect() {
      audio.unlock();
      audio.play('select');
      openHeroSelect();
    },
    onUpdateMouseBinds(nextBinds) {
      audio.unlock();
      audio.play('select');
      S.mouseBinds = saveMouseBinds(nextBinds);
      input.setMouseBinds(S.mouseBinds);
      app.hud.setMouseBinds(S.mouseBinds);
    },
    onChangeGamepadBinds(nextBinds) {
      audio.unlock();
      audio.play('select');
      S.gamepadBinds = saveGamepadBinds(nextBinds);
      gamepad.setBinds(S.gamepadBinds);
      app.hud.setGamepadBinds(S.gamepadBinds);
    },
    onOpenMenu(isOpen) {
      toggleMenu(Boolean(isOpen));
    },
    onOpenMouseConfig(isOpen) {
      setMouseConfigOpen(isOpen);
    },
  };
}
