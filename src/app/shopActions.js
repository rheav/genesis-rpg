import {
  applyBlacksmithUpgrade,
  buyAlchemistOffer,
  acceptQuest,
  claimQuest,
  enchantItem,
  fuseBackpackItems,
  stashStoreItem,
  stashTakeItem,
} from '../game/inventory.js';
import { saveAccountStash } from '../game/storage.js';

// HUD callbacks for equip, salvage, blacksmith, alchemist, quest and stash, moved from the createHUD call in boot().
// S fields, app.hud and app.combatCtx are read when a callback runs.
export function createShopCallbacks(app) {
  const { S, audio, input, persistRunStats, updateHud, buildInventoryModalState, buildNpcModalState, buildStashModalState } = app;

  return {
    onEquipItem(item, bagIndex) {
      audio.unlock();
      const res = S.player.equipItem(Number.isInteger(bagIndex) ? bagIndex : item, app.combatCtx);
      if (!res?.ok && res?.reason === 'wrong_hero') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildInventoryModalState();
    },
    onSalvageItem(item, bagIndex) {
      audio.unlock();
      const res = S.player.salvageItem(Number.isInteger(bagIndex) ? bagIndex : item, app.combatCtx);
      if (res?.ok) {
        app.hud.showBanner(`SALVAGED +${res.gold}G`, 1100);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildInventoryModalState();
    },
    onBlacksmithUpgrade(offerId) {
      audio.unlock();
      const res = applyBlacksmithUpgrade(S.player, offerId, app.combatCtx);
      if (!res?.ok && res?.reason === 'insufficient_gold') {
        audio.play('error');
        app.hud.showBanner('NOT ENOUGH GOLD', 1100);
      } else if (!res?.ok && res?.reason === 'insufficient_materials') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onBlacksmithEnchant(targetRef, element) {
      audio.unlock();
      const res = enchantItem(S.player, targetRef, element, app.combatCtx);
      if (!res?.ok) {
        audio.play('error');
        if (res?.reason === 'insufficient_gold') app.hud.showBanner('NEED 80 GOLD TO ENCHANT', 1200);
        else if (res?.reason === 'insufficient_cores') app.hud.showBanner('NEED 1 CRYSTAL CORE TO ENCHANT', 1400);
      } else {
        input.rumble(0.45, 0.35, 110);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onBlacksmithFuse(indices) {
      audio.unlock();
      const res = fuseBackpackItems(S.player, indices, app.combatCtx);
      if (!res?.ok) {
        audio.play('error');
        if (res?.reason === 'insufficient_gold') app.hud.showBanner('NEED 60 GOLD TO FUSE', 1200);
        else if (res?.reason === 'rarity_mismatch') app.hud.showBanner('SELECT 3 ITEMS OF SAME RARITY', 1300);
        else if (res?.reason === 'max_rarity') app.hud.showBanner('CANNOT FUSE LEGENDARY ITEMS', 1300);
      } else {
        input.rumble(0.6, 0.45, 150);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onStashStore(bagIdx, item) {
      audio.unlock();
      const res = stashStoreItem(S.player, Number.isInteger(bagIdx) ? bagIdx : item, S.accountStash, app.combatCtx);
      if (res?.ok) {
        S.accountStash = saveAccountStash(S.accountStash);
        persistRunStats({ force: true });
        updateHud();
      } else if (res?.reason === 'stash_full') {
        audio.play('error');
      }
      return buildStashModalState();
    },
    onStashTake(stashIdx, item) {
      audio.unlock();
      const res = stashTakeItem(S.player, Number.isInteger(stashIdx) ? stashIdx : item, S.accountStash, app.combatCtx);
      if (res?.ok) {
        S.accountStash = saveAccountStash(S.accountStash);
        persistRunStats({ force: true });
        updateHud();
      } else if (res?.reason === 'backpack_full') {
        audio.play('error');
      }
      return buildStashModalState();
    },
    onAlchemistBuy(offerId) {
      audio.unlock();
      const res = buyAlchemistOffer(S.player, offerId, app.combatCtx);
      if (!res?.ok && res?.reason === 'insufficient_gold') {
        audio.play('error');
        app.hud.showBanner('NOT ENOUGH GOLD', 1100);
      } else if (!res?.ok && res?.reason === 'insufficient_materials') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onQuestAction(action) {
      audio.unlock();
      if (action === 'claim') {
        const res = claimQuest(S.player, app.combatCtx);
        if (res?.ok) {
          persistRunStats({ force: true });
          updateHud();
        }
      } else if (action === 'accept') {
        const res = acceptQuest(S.player, app.combatCtx);
        if (res?.ok) {
          audio.play('select');
          persistRunStats({ force: true });
          updateHud();
        }
      }
      return buildNpcModalState(S.activeNpc);
    },
  };
}
