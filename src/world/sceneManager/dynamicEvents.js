import * as healAoeMod from '../../../vendor/pixelfx/src/fx/holy/heal-aoe.js';
import * as portalMod from '../../../vendor/pixelfx/src/fx/arcane/portal.js';
import {
  DYNAMIC_EVENT_INTERVAL,
  DYNAMIC_EVENT_DURATION,
  DYNAMIC_EVENT_SPOTS,
  pushWorldFx,
  dist2D,
} from './sceneShared.js';

export function spawnDynamicEvent(W, ctx = null, forcedSpot = null) {
  const force = Boolean(forcedSpot?.force);
  if (W.activeEvent && !W.activeEvent.completed && !force) {
    return W.activeEvent;
  }

  let spot = null;
  if (forcedSpot?.spot) {
    spot = forcedSpot.spot;
  } else if (forcedSpot && Number.isFinite(forcedSpot.wx) && Number.isFinite(forcedSpot.wz)) {
    spot = forcedSpot;
  } else {
    spot = DYNAMIC_EVENT_SPOTS[W.eventSpotIdx % DYNAMIC_EVENT_SPOTS.length];
    W.eventSpotIdx = (W.eventSpotIdx + 1) % DYNAMIC_EVENT_SPOTS.length;
  }

  const safe = W.overworld.clampPos(spot.wx, spot.wz, 18);
  W.eventSeq += 1;
  const title = spot.title || 'World Anomaly';
  W.activeEvent = {
    id: `${spot.id || 'evt'}_${W.eventSeq}`,
    spotId: spot.id || 'evt_custom',
    kind: spot.kind || 'unstable_rift',
    title,
    desc: spot.desc || 'Investigate the sudden disturbance!',
    regionId: spot.regionId || W.overworld.getRegionAt(safe.wx, safe.wz)?.id || 'emerald_crossing',
    wx: safe.wx,
    wz: safe.wz,
    radius: 44,
    triggerRadius: 195,
    timeLeft: spot.duration || DYNAMIC_EVENT_DURATION,
    maxTime: spot.duration || DYNAMIC_EVENT_DURATION,
    spawned: false,
    completed: false,
    chestId: spot.chestId || null,
    _sawMonsters: false,
  };
  W.overworld.activeEvent = W.activeEvent;
  W.eventCooldown = DYNAMIC_EVENT_INTERVAL;

  if (W.activeId === 'overworld') {
    pushWorldFx(ctx, portalMod, safe.wx, safe.wz, 0, {}, 2.2);
    ctx?.playSfx?.('event', { wx: safe.wx });
    ctx?.showBanner?.(`WORLD EVENT: ${W.activeEvent.title.toUpperCase()}`, 2200);
  }
  ctx?.onDynamicEventSpawned?.(W.activeEvent);
  return W.activeEvent;
}

export function completeDynamicEvent(W, ctx = null, player = null) {
  if (!W.activeEvent || W.activeEvent.completed) return false;
  W.activeEvent.completed = true;
  const finished = { ...W.activeEvent };
  W.overworld.activeEvent = null;
  W.activeEvent = null;
  W.eventCooldown = DYNAMIC_EVENT_INTERVAL;

  if (W.activeId === 'overworld') {
    pushWorldFx(ctx, healAoeMod, finished.wx, finished.wz, 0, { reach: 64 });
    ctx?.playSfx?.('quest', { wx: finished.wx });
    ctx?.showBanner?.(`${finished.title.toUpperCase()} CLEARED!`, 2000);
  }
  ctx?.onDynamicEventCompleted?.(finished, player);
  return finished;
}

export function updateDynamicEvent(W, dt, player, ctx) {
  // No player means a paused frame (menu, map, transition, title): event timers wait
  if (player && !W.activeEvent) {
    W.eventCooldown -= dt;
    if (W.eventCooldown <= 0) {
      spawnDynamicEvent(W, ctx);
    }
  } else if (player && !W.activeEvent.completed) {
    W.activeEvent.timeLeft = Math.max(0, W.activeEvent.timeLeft - dt);

    if (
      player &&
      player.hp > 0 &&
      !W.activeEvent.spawned &&
      dist2D(player.wx, player.wz, W.activeEvent.wx, W.activeEvent.wz) <= (W.activeEvent.triggerRadius || 195)
    ) {
      // the spawner skips events already marked spawned, so it must run first
      ctx?.monsterManager?.spawnDynamicEventEncounters?.(W.activeEvent, ctx, player);
      W.activeEvent.spawned = true;
      ctx?.playSfx?.('bossIntro', { wx: W.activeEvent.wx });
      ctx?.showBanner?.(`${W.activeEvent.title.toUpperCase()} ENGAGED!`, 1800);
    }

    if (W.activeEvent.spawned && Array.isArray(ctx?.monsterManager?.monsters)) {
      let saw = false;
      let alive = 0;
      for (let i = 0; i < ctx.monsterManager.monsters.length; i++) {
        const m = ctx.monsterManager.monsters[i];
        if (!m) continue;
        if (m.eventId === W.activeEvent.id || m.dynamicEventId === W.activeEvent.id) {
          saw = true;
          if (m.hp > 0) alive += 1;
        }
      }
      if (saw) W.activeEvent._sawMonsters = true;
      if (W.activeEvent._sawMonsters && alive === 0) {
        completeDynamicEvent(W, ctx, player);
      }
    }

    if (W.activeEvent && !W.activeEvent.completed && W.activeEvent.timeLeft <= 0) {
      W.activeEvent.completed = true;
      W.overworld.activeEvent = null;
      W.activeEvent = null;
      W.eventCooldown = DYNAMIC_EVENT_INTERVAL;
    }
  }
}
