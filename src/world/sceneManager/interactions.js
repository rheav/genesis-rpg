import { dist2D } from './sceneShared.js';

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
