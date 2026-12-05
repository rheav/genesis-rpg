export function buildDraftHeaderOpts(draftInfo, player) {
  if (draftInfo?.isMastery || draftInfo?.reason === 'mastery') {
    const lvl = Math.max(1, Math.round(Number(draftInfo.level ?? player.level) || 5));
    return {
      eyebrow: `SKILL MASTERY · LVL ${lvl}!`,
      level: lvl,
      isMastery: true,
    };
  }
  if (draftInfo?.reason === 'dungeon') {
    return { eyebrow: 'DUNGEON BLESSING' };
  }
  if (draftInfo?.reason === 'levelup') {
    return { level: Math.max(1, Math.round(Number(draftInfo.level ?? player.level) || 1)) };
  }
  return { eyebrow: 'BLESSING OF THE ARENA' };
}
