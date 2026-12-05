// "In combat" for actions that must not be free escapes or heals (hero switch, fast travel, camp reset):
// a living monster that is chasing the player is close by. Distance-bounded because a monster that
// fails to leash home can keep aggroed=true for good, which would block these actions forever.
export const COMBAT_RADIUS = 420;

export function isPlayerInCombat(player, monsters, radius = COMBAT_RADIUS) {
  if (!player || !Array.isArray(monsters)) return false;
  return monsters.some(
    (m) => m && m.hp > 0 && m.aggroed && Math.hypot(m.wx - player.wx, m.wz - player.wz) < radius
  );
}
