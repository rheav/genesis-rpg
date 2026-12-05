import { createFx } from '../../../vendor/pixelfx/src/core/index.js';
import { DUNGEON_DEFS } from '../dungeons.js';

const MAIN_DUNGEON_IDS = Object.keys(DUNGEON_DEFS).filter((id) => !DUNGEON_DEFS[id]?.isBossRush);
export const TOTAL_DUNGEONS = MAIN_DUNGEON_IDS.length;
export const DYNAMIC_EVENT_INTERVAL = 36;
export const DYNAMIC_EVENT_DURATION = 75;
export const DYNAMIC_EVENT_SPOTS = [
  {
    id: 'evt_emerald_rift',
    kind: 'unstable_rift',
    title: 'Unstable Arcane Rift',
    desc: 'Seal the arcane breach in Emerald Crossing!',
    regionId: 'emerald_crossing',
    wx: 1856,
    wz: 1504,
  },
  {
    id: 'evt_emerald_caravan',
    kind: 'caravan_ambush',
    title: 'Supply Caravan Ambush',
    desc: 'Rescue the trapped convoy east of the river!',
    regionId: 'emerald_crossing',
    wx: 2304,
    wz: 1472,
  },
  {
    id: 'evt_ashen_rift',
    kind: 'unstable_rift',
    title: 'Ashen Shadow Rift',
    desc: 'Close the shadow fissure tearing open Ashen Outpost!',
    regionId: 'ashen_outpost',
    wx: 608,
    wz: 864,
  },
  {
    id: 'evt_frost_caravan',
    kind: 'caravan_ambush',
    title: 'Frostwatch Caravan Ambush',
    desc: 'Shatter the ambush along Frostwatch Ridge!',
    regionId: 'frostwatch_ridge',
    wx: 2336,
    wz: 768,
  },
  {
    id: 'evt_dunes_caravan',
    kind: 'caravan_ambush',
    title: 'Scorched Dunes Caravan Ambush',
    desc: 'Defend the desert spice convoy near the oasis!',
    regionId: 'scorched_dunes',
    wx: 3360,
    wz: 896,
  },
  {
    id: 'evt_mire_rift',
    kind: 'unstable_rift',
    title: 'Toxic Mire Breach',
    desc: 'Purge the festering rift swelling in Toxic Mire!',
    regionId: 'toxic_mire',
    wx: 3360,
    wz: 1888,
  },
];
let fxSeed = 900;
const nextFxSeed = () => (fxSeed = (fxSeed + 17) % 99991);

export function pushWorldFx(ctx, mod, wx, wz, wy = 0, opts = {}, maxDuration = 0) {
  const list = ctx?.monsterManager?.worldFx || ctx?.worldFx;
  if (!Array.isArray(list)) return null;
  const fx = createFx(mod, { x: 0, y: 0, seed: nextFxSeed(), ...opts });
  if (maxDuration > 0 && fx) {
    let elapsed = 0;
    const origUpdate = typeof fx.update === 'function' ? fx.update.bind(fx) : null;
    fx.update = (dt) => {
      elapsed += dt;
      origUpdate?.(dt);
    };
    fx.done = () => elapsed >= maxDuration;
  }
  list.push({ wx, wz, wy, fx });
  return fx;
}

export function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

const YAW_STEP = (Math.PI * 2) / 24;

function snapYaw(rad) {
  if (!Number.isFinite(rad)) return 0;
  let a = rad % (Math.PI * 2);
  if (a <= -Math.PI) a += Math.PI * 2;
  else if (a > Math.PI) a -= Math.PI * 2;
  let snapped = Math.round(a / YAW_STEP) * YAW_STEP;
  if (snapped <= -Math.PI + 1e-6) snapped = Math.PI;
  else if (snapped > Math.PI) snapped -= Math.PI * 2;
  return snapped;
}

function shortestAngleDiff(target, cur) {
  let d = (target - cur) % (Math.PI * 2);
  if (d <= -Math.PI) d += Math.PI * 2;
  else if (d > Math.PI) d -= Math.PI * 2;
  return d;
}

export function updateNpcFacing(scene, player, dt) {
  if (Array.isArray(scene.npcs) && scene.npcs.length > 0) {
    const zScale = scene.zScale ?? 1.0;
    const maxTurnStep = Math.max(0.001, (dt || 0.016) * 10);
    for (let i = 0; i < scene.npcs.length; i++) {
      const npc = scene.npcs[i];
      const restYaw = snapYaw(npc.defaultYaw ?? Math.PI * 0.35);
      if (typeof npc._yawSmooth !== 'number' || !Number.isFinite(npc._yawSmooth)) {
        npc._yawSmooth = snapYaw(npc.yaw ?? restYaw);
      }
      const nearPlayer = player && (player.hp === undefined || player.hp > 0) && dist2D(player.wx, player.wz, npc.wx, npc.wz) <= 125;
      const targetYaw = nearPlayer
        ? Math.atan2((player.wz - npc.wz) * zScale, player.wx - npc.wx)
        : restYaw;
      const diff = shortestAngleDiff(targetYaw, npc._yawSmooth);
      if (Math.abs(diff) <= maxTurnStep) {
        npc._yawSmooth = targetYaw;
      } else {
        npc._yawSmooth += Math.sign(diff) * maxTurnStep;
      }
      npc.yaw = snapYaw(npc._yawSmooth);
      npc.face = Math.cos(npc.yaw) >= -0.05 ? 1 : -1;
      if (npc.pose) {
        npc.pose.yaw = npc.yaw;
        npc.pose.face = 1;
      }
    }
  }
}
