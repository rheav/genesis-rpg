import { STAND, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as hasteMod from '../../../vendor/pixelfx/src/fx/status/haste.js';
import { buildActorFromPose } from './actors.js';
import { seed } from './world.js';

export function setPlayerSprint(player, active, ctx = null) {
  if (!player) return false;
  const next = Boolean(active);
  if (player.sprinting === next) return next;
  player.sprinting = next;
  if (!next && Array.isArray(player.fxList)) {
    for (const e of player.fxList) {
      if (e.tag === 'sprint-haste') e.fx?.stop?.();
    }
    player.fxList = player.fxList.filter((e) => e.tag !== 'sprint-haste');
  } else if (next && Array.isArray(player.fxList)) {
    const actor = buildActorFromPose(player.pose || STAND, player.paletteMap);
    const fx = createFx(hasteMod, { x: 0, y: 0, actor, light: 0.35, seed: seed() });
    player.fxList.push({ fx, tag: 'sprint-haste' });
    ctx?.playSfx?.('dash', { wx: player.wx });
  }
  return next;
}
