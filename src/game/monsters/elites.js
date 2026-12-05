import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as rageMod from '../../../vendor/pixelfx/src/fx/status/rage.js';
import * as statusFrozenMod from '../../../vendor/pixelfx/src/fx/status/frozen.js';
import * as burningMod from '../../../vendor/pixelfx/src/fx/status/burning.js';
import * as divineShieldMod from '../../../vendor/pixelfx/src/fx/holy/divine-shield.js';
import * as hasteMod from '../../../vendor/pixelfx/src/fx/status/haste.js';
import { buildActorFromPose, buildBoxActor } from '../skills.js';
import { mSeed } from './ids.js';

export const ELITE_AFFIXES = ['vampiric', 'frostbound', 'volatile', 'arcane_shield', 'swift'];

export const ELITE_TITLES = {
  vampiric: 'Bloodthirsty',
  frostbound: 'Frostbound',
  volatile: 'Volatile',
  arcane_shield: 'Shielded',
  swift: 'Swift',
};

export function getEnemyActorDesc(m) {
  if (m.pose) return buildActorFromPose(m.pose, m.paletteMap);
  if (m.kind === 'slime') return buildBoxActor(26, 22, -13, -22, '#47c752');
  if (m.kind === 'ghost') return buildBoxActor(22, 34, -11, -44, '#a3b8e2');
  if (m.kind === 'skull') return buildBoxActor(22, 22, -11, -48, '#efe2bf');
  return buildBoxActor(20, 38, -10, -38, '#b8a078');
}

export function attachSingleEliteAffix(m, affix) {
  if (!m || !affix) return;
  if (!Array.isArray(m.affixes)) m.affixes = [];
  if (m.affixes.includes(affix)) return;
  m.affixes.push(affix);

  const actor = getEnemyActorDesc(m);
  if (affix === 'vampiric') {
    const fx = createFx(rageMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  } else if (affix === 'frostbound') {
    const fx = createFx(statusFrozenMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  } else if (affix === 'volatile') {
    const fx = createFx(burningMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  } else if (affix === 'arcane_shield') {
    m.eliteShield = (m.eliteShield || 0) + Math.round(m.maxHp * 0.32);
    if (!m.fxList.some((e) => e.tag === 'elite-shield')) {
      const fx = createFx(divineShieldMod, {
        x: 0,
        y: 0,
        radius: 26,
        light: 0.72,
        palette: PAL.arcane,
        seed: mSeed(),
      });
      m.fxList.push({ fx, tag: 'elite-shield' });
    }
  } else if (affix === 'swift') {
    m.speed = Math.round((m.speed || 60) * 1.38);
    const fx = createFx(hasteMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  }
}

export function applyEliteAffix(m, affixHint = null, torment = 0) {
  if (!m || m.kind === 'dummy') return m;
  const affix =
    affixHint && ELITE_AFFIXES.includes(affixHint)
      ? affixHint
      : ELITE_AFFIXES[Math.floor(Math.random() * ELITE_AFFIXES.length)];
  m.isElite = true;
  m.affix = affix;
  m.affixes = [];
  m.showHpBar = true;
  m.maxHp = Math.round((m.maxHp || 80) * 1.72);
  m.hp = m.maxHp;
  if (m.maxPosture > 0) {
    m.maxPosture = Math.round(m.maxPosture * 1.45);
  }
  m.damageMult = Number(((m.damageMult || 1) * 1.22).toFixed(2));
  const prefix = ELITE_TITLES[affix] || 'Elite';
  if (!String(m.name || '').startsWith(prefix)) {
    m.name = `${prefix} ${m.name || 'Champion'}`;
  }

  attachSingleEliteAffix(m, affix);
  if (torment >= 1) {
    const others = ELITE_AFFIXES.filter((a) => a !== affix);
    const second = others[Math.floor(Math.random() * others.length)];
    attachSingleEliteAffix(m, second);
  }
  return m;
}

export function applyTormentScaling(m, torment = 0) {
  const t = Math.max(0, Math.min(3, Math.floor(torment || 0)));
  if (!m || m.kind === 'dummy' || t <= 0) return m;
  m.torment = t;
  m.maxHp = Math.round((m.maxHp || 80) * (1 + 0.45 * t));
  m.hp = m.maxHp;
  m.damageMult = Number(((m.damageMult || 1) * (1 + 0.3 * t)).toFixed(2));
  if (m.maxPosture > 0) {
    m.maxPosture = Math.round(m.maxPosture * (1 + 0.25 * t));
  }
  if (m.isElite && (!Array.isArray(m.affixes) || m.affixes.length < 2)) {
    const existing = m.affix || m.affixes?.[0];
    const others = ELITE_AFFIXES.filter((a) => a !== existing);
    const second = others[Math.floor(Math.random() * others.length)];
    attachSingleEliteAffix(m, second);
  }
  return m;
}
