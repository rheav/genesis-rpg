import { STAND } from '../../../../vendor/pixelfx/src/core/index.js';

// --- BASTION HAVEN VILLAGE NPCS (3) ---
const YAW_STEP = (Math.PI * 2) / 24;
const snapNpcYaw = (rad) => {
  if (!Number.isFinite(rad)) return Math.PI / 3;
  let a = rad % (Math.PI * 2);
  if (a <= -Math.PI) a += Math.PI * 2;
  else if (a > Math.PI) a -= Math.PI * 2;
  let snapped = Math.round(a / YAW_STEP) * YAW_STEP;
  if (snapped <= -Math.PI + 1e-6) snapped = Math.PI;
  else if (snapped > Math.PI) snapped -= Math.PI * 2;
  return snapped;
};

export const makeNpcIdlePose = (t, face, yaw = undefined) => {
  const b = Math.sin(t * 2.2);
  const hasYaw = typeof yaw === 'number' && Number.isFinite(yaw);
  return {
    ...STAND,
    face: hasYaw ? 1 : face,
    ...(hasYaw ? { yaw } : {}),
    crouch: 1.5 + b * 0.6,
    lean: 0.5 + b * 0.3,
    fx: 9,
    fy: -21 + b * 0.9,
    bx: 4,
    by: -19 - b * 0.6,
    ffx: 5,
    ffy: -4,
    fbx: -5,
    fby: -4,
    sa: -1.1 + b * 0.04,
  };
};

export function makeNpcs() {
  const garinYaw = snapNpcYaw(Math.PI * 0.35);
  const lyraYaw = snapNpcYaw(Math.PI * 0.65);
  const vaneYaw = snapNpcYaw(Math.PI * 0.35);

  const npcs = [
    {
      id: 'npc_blacksmith',
      role: 'blacksmith',
      name: 'Ferreiro Garin',
      title: 'Master Forger',
      wx: 416,
      wz: 1418,
      wy: 0,
      face: 1,
      yaw: garinYaw,
      defaultYaw: garinYaw,
      radius: 10,
      interactRadius: 48,
      questIcon: 'anvil',
      pose: makeNpcIdlePose(0, 1, garinYaw),
    },
    {
      id: 'npc_alchemist',
      role: 'alchemist',
      name: 'Alquimista Lyra',
      title: 'Potion Brewer',
      wx: 724,
      wz: 1418,
      wy: 0,
      face: -1,
      yaw: lyraYaw,
      defaultYaw: lyraYaw,
      radius: 10,
      interactRadius: 48,
      questIcon: 'potion',
      pose: makeNpcIdlePose(1.1, 1, lyraYaw),
    },
    {
      id: 'npc_commander',
      role: 'commander',
      name: 'Comandante Vane',
      title: 'Bastion Guard',
      wx: 576,
      wz: 1456,
      wy: 0,
      face: 1,
      yaw: vaneYaw,
      defaultYaw: vaneYaw,
      radius: 10,
      interactRadius: 48,
      questIcon: 'quest',
      pose: makeNpcIdlePose(2.3, 1, vaneYaw),
    },
  ];
  return npcs;
}
