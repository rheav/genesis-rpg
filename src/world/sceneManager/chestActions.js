import { PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as chestOpenMod from '../../../vendor/pixelfx/src/fx/pickups/chest-open.js';
import * as darkExplosionMod from '../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import { pushWorldFx } from './sceneShared.js';

export function syncSceneChests(W, scene) {
  if (!scene || !Array.isArray(scene.chests)) return;
  for (const ch of scene.chests) {
    if (!ch) continue;
    if (ch.opened) {
      W.openedChests.add(ch.id);
    } else if (W.openedChests.has(ch.id)) {
      ch.opened = true;
      ch.frameIdx = 2;
      if (ch.kind === 'mimic') {
        ch.triggered = true;
        ch.spriteId = 'dungeon_chest_empty';
      }
    }
  }
}

export function triggerMimicChest(W, chest, player, ctx) {
  if (!chest || chest.opened) return false;
  chest.opened = true;
  chest.triggered = true;
  chest.frameIdx = 2;
  W.openedChests.add(chest.id);

  pushWorldFx(ctx, darkExplosionMod, chest.wx, chest.wz, 0, {});
  ctx?.playSfx?.('bossIntro', { wx: chest.wx });
  ctx?.addShake?.(3.2, 0.24);
  ctx?.showBanner?.('IT IS A MIMIC!', 1600);

  if (ctx?.monsterManager?.spawnMimicAmbush) {
    ctx.monsterManager.spawnMimicAmbush(chest, ctx, player);
    chest.spriteId = 'dungeon_chest_empty';
  } else if (ctx?.onMimicAmbush) {
    ctx.onMimicAmbush(chest, player);
    chest.spriteId = 'dungeon_chest_empty';
  }
  return true;
}

export function openTreasureChest(W, chest, player, ctx) {
  if (!chest || chest.opened) return false;
  if (chest.kind === 'mimic') {
    return triggerMimicChest(W, chest, player, ctx);
  }

  chest.opened = true;
  chest.frameIdx = 2;
  W.openedChests.add(chest.id);
  const loot = chest.loot || { coins: 50, xp: 60, heart: true, mana: false };

  pushWorldFx(ctx, chestOpenMod, chest.wx, chest.wz, 0, { palette: PAL.gold });
  ctx?.playSfx?.('chestOpen', { wx: chest.wx });
  ctx?.playSfx?.('coin', { wx: chest.wx });

  const mgr = ctx?.monsterManager;
  if (mgr?.spawnPickup) {
    const halfCoins = Math.max(10, Math.round((loot.coins || 50) * 0.5));
    mgr.spawnPickup('coin', chest.wx - 10, chest.wz + 4, halfCoins, ctx);
    mgr.spawnPickup('coin', chest.wx + 10, chest.wz + 4, halfCoins, ctx);
    mgr.spawnPickup('xp', chest.wx, chest.wz + 8, loot.xp || 60, ctx);
    if (loot.heart) mgr.spawnPickup('heart', chest.wx - 14, chest.wz + 10, 28, ctx);
    if (loot.mana) mgr.spawnPickup('mana', chest.wx + 14, chest.wz + 10, 28, ctx);
    if ((chest.secret || loot.gearRarity || chest.rarityHint) && typeof mgr.spawnGearDrop === 'function') {
      mgr.spawnGearDrop(chest.wx, chest.wz + 14, chest.rarityHint || loot.gearRarity || 'epic', ctx, player?.id);
    }
  } else if (player) {
    player.gold = (player.gold || 0) + (loot.coins || 50);
    if (typeof player.gainXp === 'function') {
      player.gainXp(loot.xp || 60, ctx);
    } else {
      player.xp = (player.xp || 0) + (loot.xp || 60);
    }
    if (loot.heart) {
      player.hp = Math.min(player.maxHp, player.hp + 28);
    }
    if (loot.mana) {
      player.resource = Math.min(player.maxResource, player.resource + 28);
    }
  }

  ctx?.onChestOpened?.(chest, loot, player);
  const bannerPrefix = chest.secret ? 'SECRET VAULT TREASURE FOUND' : 'TREASURE FOUND';
  ctx?.showBanner?.(`${bannerPrefix} (+${loot.coins || 50}G)!`, chest.secret ? 1900 : 1500);
  return true;
}
