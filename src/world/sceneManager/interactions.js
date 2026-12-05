import * as healAoeMod from '../../../vendor/pixelfx/src/fx/holy/heal-aoe.js';
import { pushWorldFx, dist2D } from './sceneShared.js';
import { enterBossRush, enterDungeon, exitDungeon } from './travel.js';
import { openTreasureChest } from './chestActions.js';

export function findNearbyInteractable(scene, wx, wz) {
  if (!scene) return null;

  let best = null;
  let bestScore = Infinity;
  const consider = (kind, label, shortLabel, ix, iz, maxDist, priority, ref, extra = null) => {
    const d = dist2D(wx, wz, ix, iz);
    if (d > maxDist) return;
    const score = priority * 100 + d;
    if (score < bestScore) {
      bestScore = score;
      best = {
        kind,
        label,
        shortLabel,
        promptKey: 'E',
        interactRadius: 24,
        wx: ix,
        wz: iz,
        dist: d,
        ref,
        ...(extra || {}),
      };
    }
  };

  if (scene.exitPortal?.active) {
    const ep = scene.exitPortal;
    consider('exit', '[E] Return to Overworld', 'Return to Overworld', ep.wx, ep.wz, (ep.radius || 34) + 18, 0, ep);
  }

  if (Array.isArray(scene.dungeonEntrances)) {
    for (const ent of scene.dungeonEntrances) {
      consider(
        'dungeon',
        `[E] Enter ${ent.name}`,
        `Enter ${ent.name}`,
        ent.wx,
        ent.wz,
        (ent.radius || 34) + 20,
        1,
        ent
      );
    }
  }

  const shrines = Array.isArray(scene.bossShrines)
    ? scene.bossShrines
    : scene.bossShrine
      ? [scene.bossShrine]
      : [];
  for (const sh of shrines) {
    consider(
      'boss_shrine',
      '[E] Enter Boss Rush',
      'Enter Boss Rush',
      sh.wx,
      sh.wz,
      (sh.radius || 26) + 22,
      1,
      sh,
      { shrineId: sh.id }
    );
  }

  const stashes = Array.isArray(scene.stashes)
    ? scene.stashes
    : scene.stashChest
      ? [scene.stashChest]
      : [];
  for (const st of stashes) {
    consider(
      'stash',
      '[E] Open Account Stash',
      'Open Account Stash',
      st.wx,
      st.wz,
      (st.radius || 15) + 38,
      3, // below NPCs: the stash sits next to the blacksmith and must not steal his prompt
      st,
      { stashId: st.id }
    );
  }

  if (Array.isArray(scene.npcs)) {
    for (const npc of scene.npcs) {
      consider(
        'npc',
        `[E] Talk to ${npc.name}`,
        `Talk to ${npc.name}`,
        npc.wx,
        npc.wz,
        npc.interactRadius ?? (npc.radius || 32) + 22,
        2,
        npc,
        { npcId: npc.id, role: npc.role }
      );
    }
  }

  if (Array.isArray(scene.levers)) {
    for (const lv of scene.levers) {
      if (lv.pulled) continue;
      consider('lever', '[E] Pull Gate Lever', 'Pull Gate Lever', lv.wx, lv.wz, 54, 2, lv);
    }
  }

  if (Array.isArray(scene.chests)) {
    for (const ch of scene.chests) {
      if (ch.opened) continue;
      const text = ch.kind === 'mimic' ? 'Open Treasure Chest' : 'Open Treasure Chest';
      consider('chest', `[E] ${text}`, text, ch.wx, ch.wz, 54, 3, ch);
    }
  }

  if (Array.isArray(scene.campfires)) {
    for (const cf of scene.campfires) {
      consider(
        'campfire',
        `[E] Rest at ${cf.name}`,
        `Rest at ${cf.name}`,
        cf.wx,
        cf.wz,
        (cf.radius || 46) + 18,
        4,
        cf
      );
    }
  }

  return best;
}

export function unlockCampfire(W, campfireId) {
  const cf = W.overworld.campfires.find((c) => c.id === campfireId);
  if (!cf) return null;
  const wasNew = !W.unlockedCampfires.has(cf.id);
  W.unlockedCampfires.add(cf.id);
  cf.unlocked = true;
  return { campfire: cf, wasNew };
}

export function getActiveCampfireAt(W, wx, wz) {
  if (W.activeId !== 'overworld') return null;
  for (let i = 0; i < W.overworld.campfires.length; i++) {
    const cf = W.overworld.campfires[i];
    if (dist2D(wx, wz, cf.wx, cf.wz) <= (cf.healRadius || 80)) {
      return cf;
    }
  }
  return null;
}

export function interact(W, player, ctx) {
  if (!player) return { handled: false };
  const hit = findNearbyInteractable(W.activeScene, player.wx, player.wz);
  if (!hit) return { handled: false };

  if (hit.kind === 'dungeon') {
    if (typeof ctx?.requestEnterDungeon === 'function') {
      ctx.requestEnterDungeon(hit.ref.dungeonId, hit.ref);
      return { handled: true, kind: 'dungeon', deferred: true, dungeonId: hit.ref.dungeonId };
    }
    const res = enterDungeon(W, hit.ref.dungeonId, player, ctx);
    ctx?.onEnterDungeon?.(hit.ref.dungeonId, res.scene);
    return { handled: true, kind: 'dungeon', ...res };
  }

  if (hit.kind === 'exit') {
    if (typeof ctx?.requestExitDungeon === 'function') {
      ctx.requestExitDungeon(W.activeId, hit.ref);
      return { handled: true, kind: 'exit', deferred: true, dungeonId: W.activeId };
    }
    const res = exitDungeon(W, player, ctx);
    ctx?.onExitDungeon?.(res.exitedDungeonId, res.scene);
    return { handled: true, kind: 'exit', ...res };
  }

  if (hit.kind === 'boss_shrine') {
    if (typeof ctx?.requestEnterBossRush === 'function') {
      ctx.requestEnterBossRush(hit.ref);
      return { handled: true, kind: 'boss_shrine', deferred: true, shrine: hit.ref };
    }
    const res = enterBossRush(W, player, ctx);
    ctx?.onEnterBossRush?.(res.scene);
    return { handled: true, kind: 'boss_shrine', ...res };
  }

  if (hit.kind === 'stash') {
    const stash = hit.ref;
    if (typeof ctx?.openStashModal === 'function') {
      ctx.openStashModal(stash, player);
    } else {
      ctx?.onOpenStash?.(stash, player);
    }
    ctx?.playSfx?.('chestOpen', { wx: stash.wx });
    return { handled: true, kind: 'stash', stashId: stash.id, stash };
  }

  if (hit.kind === 'npc') {
    const npc = hit.ref;
    if (typeof ctx?.onTalkNpc === 'function') {
      ctx.onTalkNpc(npc, player);
    } else {
      ctx?.openNpcModal?.(npc);
    }
    ctx?.playSfx?.('event', { wx: npc.wx });
    return { handled: true, kind: 'npc', npcId: npc.id, role: npc.role, npc };
  }

  if (hit.kind === 'lever') {
    const opened = Boolean(W.activeScene.openGate?.(ctx));
    return { handled: opened, kind: 'lever', lever: hit.ref };
  }

  if (hit.kind === 'chest') {
    const isMimic = hit.ref.kind === 'mimic';
    const ok = openTreasureChest(W, hit.ref, player, ctx);
    return { handled: ok, kind: 'chest', chest: hit.ref, isMimic };
  }

  if (hit.kind === 'campfire') {
    const cf = hit.ref;
    unlockCampfire(W, cf.id);
    const safe = W.overworld.clampPos(cf.wx, cf.wz + 42, player.radius || 10);
    W.lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
    player.hp = player.maxHp;
    player.resource = player.maxResource;
    pushWorldFx(ctx, healAoeMod, cf.wx, cf.wz, 0, { reach: 64 });
    ctx?.playSfx?.('campfire', { wx: cf.wx });
    ctx?.playSfx?.('heal', { wx: cf.wx });
    ctx?.showBanner?.(`RESTED AT ${cf.name.toUpperCase()}`, 1500);
    return { handled: true, kind: 'campfire', campfire: cf };
  }

  return { handled: false };
}

export function updateCampfireProximity(W, player, ctx) {
  if (player && player.hp > 0) {
    for (let i = 0; i < W.overworld.campfires.length; i++) {
      const cf = W.overworld.campfires[i];
      if (dist2D(player.wx, player.wz, cf.wx, cf.wz) <= 98) {
        const res = unlockCampfire(W, cf.id);
        const safe = W.overworld.clampPos(cf.wx, cf.wz + 42, player.radius || 10);
        W.lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
        if (res?.wasNew) {
          ctx?.playSfx?.('powerup', { wx: cf.wx });
          ctx?.showBanner?.(`CHECKPOINT UNLOCKED: ${cf.name.toUpperCase()}`, 1700);
        }
      }
    }
  }
}
