import { TOTAL_DUNGEONS } from './sceneShared.js';

export function getRegionAt(W, wx, wz) {
  if (W.activeId !== 'overworld') {
    return {
      id: W.activeScene.id,
      name: W.activeScene.name,
      subtitle: W.activeScene.subtitle,
      x0: 0,
      z0: 0,
      x1: W.activeScene.worldWidth,
      z1: W.activeScene.worldHeight,
      color: W.activeScene.isBossRush ? '#ff9f40' : '#b57aff',
      isDungeon: true,
      isBossRush: Boolean(W.activeScene.isBossRush),
      weather: W.activeScene.weather || 'clear',
      materialId: W.activeScene.materialId || null,
      poisonPools: [],
    };
  }
  const reg = W.overworld.getRegionAt(wx, wz);
  return {
    ...reg,
    poisonPools: reg?.id === 'toxic_mire' ? W.overworld.poisonPools : [],
  };
}

export function getMinimapData(W, player, monsters = []) {
  const region = player ? getRegionAt(W, player.wx, player.wz) : getRegionAt(W, W.activeScene.spawnPoint.wx, W.activeScene.spawnPoint.wz);
  const liveMonsters = [];
  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    if (!m || m.hp <= 0 || m.kind === 'dummy') continue;
    liveMonsters.push({
      wx: m.wx,
      wz: m.wz,
      isBoss: Boolean(m.isBoss),
      kind: m.kind,
    });
  }

  const dungeonList = W.overworld.dungeonEntrances.map((ent) => ({
    id: ent.dungeonId,
    dungeonId: ent.dungeonId,
    name: ent.name,
    biomeLabel: ent.biomeLabel,
    bossName: ent.bossName,
    wx: ent.wx,
    wz: ent.wz,
    cleared: W.clearedDungeons.has(ent.dungeonId),
  }));

  return {
    sceneId: W.activeId,
    isOverworld: W.activeId === 'overworld',
    inDungeon: W.activeId !== 'overworld',
    zoneName: W.activeId === 'overworld' ? (region?.name || 'Bastion Haven') : W.activeScene.name,
    regionId: region?.id || W.activeId,
    worldWidth: W.activeScene.worldWidth,
    worldHeight: W.activeScene.worldHeight,
    cols: W.activeScene.cols,
    rows: W.activeScene.rows,
    colors: W.activeScene.minimapColors,
    minimapColors: W.activeScene.minimapColors,
    player: player
      ? {
          wx: player.wx,
          wz: player.wz,
          hp: player.hp,
          maxHp: player.maxHp,
        }
      : null,
    monsters: liveMonsters,
    campfires: W.overworld.campfires.map((cf) => ({
      id: cf.id,
      name: cf.name,
      regionId: cf.regionId,
      wx: cf.wx,
      wz: cf.wz,
      unlocked: W.unlockedCampfires.has(cf.id),
    })),
    dungeons: dungeonList,
    dungeonEntrances: dungeonList,
    npcs: (W.activeScene.npcs || []).map((n) => ({
      id: n.id,
      role: n.role,
      name: n.name,
      title: n.title,
      wx: n.wx,
      wz: n.wz,
      yaw: n.yaw ?? n.defaultYaw ?? Math.PI * 0.35,
      face: n.face,
      questIcon: n.questIcon,
    })),
    events:
      W.activeId === 'overworld' && W.activeEvent && !W.activeEvent.completed
        ? [
            {
              id: W.activeEvent.id,
              kind: W.activeEvent.kind,
              title: W.activeEvent.title,
              desc: W.activeEvent.desc,
              regionId: W.activeEvent.regionId,
              wx: W.activeEvent.wx,
              wz: W.activeEvent.wz,
              radius: W.activeEvent.radius,
              timeLeft: W.activeEvent.timeLeft,
              maxTime: W.activeEvent.maxTime,
              spawned: W.activeEvent.spawned,
              completed: false,
            },
          ]
        : [],
    activeEvent:
      W.activeId === 'overworld' && W.activeEvent && !W.activeEvent.completed ? { ...W.activeEvent } : null,
    buttons: (W.activeScene.buttons || []).map((b) => ({
      id: b.id,
      color: b.color,
      wx: b.wx,
      wz: b.wz,
      pressed: Boolean(b.pressed),
    })),
    secretUnlocked: Boolean(W.activeScene.puzzleSolved),
    spikesDisabled: Boolean(W.activeScene.spikesDisabled),
    chests: (W.activeScene.chests || [])
      .filter((c) => !c.opened)
      .map((c) => ({ id: c.id, kind: c.kind, secret: Boolean(c.secret), wx: c.wx, wz: c.wz })),
    levers: (W.activeScene.levers || []).map((l) => ({
      id: l.id,
      wx: l.wx,
      wz: l.wz,
      pulled: Boolean(l.pulled),
    })),
    portal: W.activeScene.exitPortal?.active
      ? { wx: W.activeScene.exitPortal.wx, wz: W.activeScene.exitPortal.wz, active: true }
      : null,
    exitPortal: W.activeScene.exitPortal?.active
      ? { wx: W.activeScene.exitPortal.wx, wz: W.activeScene.exitPortal.wz }
      : null,
    regions: W.overworld.regions,
    weather: region?.weather || (W.activeId === 'overworld' ? 'clear' : W.activeScene.weather || 'clear'),
    poisonPools:
      W.activeId === 'overworld' && region?.id === 'toxic_mire'
        ? W.overworld.poisonPools.map((p) => ({ id: p.id, wx: p.wx, wz: p.wz, radius: p.radius, damage: p.damage }))
        : [],
    stash:
      W.activeId === 'overworld' && W.overworld.stashChest
        ? { id: W.overworld.stashChest.id, wx: W.overworld.stashChest.wx, wz: W.overworld.stashChest.wz }
        : null,
    bossShrine:
      W.activeId === 'overworld' && W.overworld.bossShrine
        ? { id: W.overworld.bossShrine.id, wx: W.overworld.bossShrine.wx, wz: W.overworld.bossShrine.wz }
        : null,
    stashes: (W.activeScene.stashes || (W.activeScene.stashChest ? [W.activeScene.stashChest] : [])).map((s) => ({
      id: s.id,
      wx: s.wx,
      wz: s.wz,
    })),
    bossShrines: (W.activeScene.bossShrines || (W.activeScene.bossShrine ? [W.activeScene.bossShrine] : [])).map((s) => ({
      id: s.id,
      wx: s.wx,
      wz: s.wz,
    })),
    tormentLevel: W.tormentLevel,
    unlockedTorment: W.unlockedTorment,
    isBossRush: Boolean(W.activeScene.isBossRush),
    bossRushCleared: W.bossRushCleared,
    dungeonsCleared: Array.from(W.clearedDungeons),
    clearedDungeons: Array.from(W.clearedDungeons),
    clearedCount: W.clearedDungeons.size,
    totalDungeons: TOTAL_DUNGEONS,
    lastCampfire: { ...W.lastCampfire },
  };
}

export function getWorldMapData(W, player, monsters = []) {
  const data = getMinimapData(W, player, monsters);
  return {
    ...data,
    overworldNpcs: W.overworld.npcs.map((n) => ({
      id: n.id,
      role: n.role,
      name: n.name,
      wx: n.wx,
      wz: n.wz,
      yaw: n.yaw ?? n.defaultYaw ?? Math.PI * 0.35,
      face: n.face,
      questIcon: n.questIcon,
    })),
    overworldEvents:
      W.activeEvent && !W.activeEvent.completed
        ? [{ id: W.activeEvent.id, kind: W.activeEvent.kind, title: W.activeEvent.title, wx: W.activeEvent.wx, wz: W.activeEvent.wz, timeLeft: W.activeEvent.timeLeft }]
        : [],
  };
}
