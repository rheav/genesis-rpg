import {
  createFx,
  posed,
  PAL,
  hex,
} from '../../vendor/pixelfx/src/core/index.js';
import * as levelUpMod from '../../vendor/pixelfx/src/fx/ui/level-up.js';
import * as collectBurstMod from '../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { UPGRADE_POOL, UPGRADE_BY_ID } from '../data/upgradePool.js';
import { MASTERY_BRANCHES, MASTERY_BY_ID } from '../data/masteryBranches.js';
export { UPGRADE_POOL, UPGRADE_BY_ID, MASTERY_BRANCHES, MASTERY_BY_ID };

let upgradeSeed = 700;
const nextSeed = () => (upgradeSeed = (upgradeSeed + 13) % 99991);

export function rollMasteryChoices(heroId = 'knight', tier = 5) {
  const heroSet = MASTERY_BRANCHES[heroId] || MASTERY_BRANCHES.knight;
  const t = Number(tier) >= 10 ? 10 : 5;
  const list = heroSet[t] || heroSet[5] || [];
  return list.map((m) => ({
    ...m,
    isMastery: true,
    stacks: 0,
    nextStack: 1,
    maxStacks: 1,
  }));
}

export function getActiveMasteryForSkill(player, skillKey) {
  const mMap = player?.masteries;
  if (!mMap || typeof mMap !== 'object') return null;
  for (const val of Object.values(mMap)) {
    const id = typeof val === 'string' ? val : val?.id;
    const def = MASTERY_BY_ID[id];
    if (def && def.hero === player.id && def.skillKey === String(skillKey)) {
      return def;
    }
  }
  return null;
}

export function ownsMasteryTier(player, tier) {
  return Object.values(player?.masteries || {}).some((id) => {
    const def = MASTERY_BY_ID[typeof id === 'string' ? id : id?.id];
    return def?.hero === player.id && def.tier === tier;
  });
}

export function applyMasteryChoice(player, masteryOrId, ctx = {}) {
  if (!player) return null;
  const id = typeof masteryOrId === 'string' ? masteryOrId : masteryOrId?.id;
  const def = MASTERY_BY_ID[id];
  if (!def) return null;

  if (!player.masteries || typeof player.masteries !== 'object') {
    player.masteries = {};
  }
  // Keyed per class and tier so switching class never overwrites another class's pick (old saves use bare tiers).
  player.masteries[`${def.hero}:${def.tier}`] = def.id;

  player.syncSkillStats?.();

  if (Array.isArray(player.fxList)) {
    const fx = createFx(collectBurstMod, {
      x: 0,
      y: 0,
      palette: PAL.gold,
      seed: nextSeed(),
    });
    player.fxList.push({ fx, ox: 0, oz: 0, oy: 0 });
  }
  ctx?.playSfx?.('levelUp', { wx: player.wx });
  ctx?.showBanner?.(`MASTERY UNLOCKED: ${def.name.toUpperCase()}!`, 2200);
  return def;
}

export function xpRequiredForLevel(level = 1) {
  const lvl = Math.max(1, Math.floor(level));
  return 100 + (lvl - 1) * 65 + Math.floor((lvl - 1) * (lvl - 1) * 4);
}

export function createDefaultMods() {
  return {
    aoeRadiusMult: 1,
    aoeDamageMult: 1,
    scorchedEarth: 0,
    mirrorAegis: 0,
    mobilityCdMult: 1,
    mobilityCostMult: 1,
    elementalComboMult: 1,
    vampiricHeal: 0,
    stormConduitChance: 0,
    bonusMaxHp: 0,
    bonusMaxResource: 0,
    resourceRegenMult: 1,
    dmgMult: 1,
    meleeDamageMult: 1,
    spellDamageMult: 1,
    postureMult: 1,
    critChanceBonus: 0,
    speedMult: 1,
    cooldownMult: 1,
  };
}

function getUpgradeStacks(player, id) {
  if (!player || !Array.isArray(player.upgrades)) return 0;
  let total = 0;
  for (let i = 0; i < player.upgrades.length; i++) {
    const entry = player.upgrades[i];
    if (typeof entry === 'string') {
      if (entry === id) total += 1;
    } else if (entry && entry.id === id) {
      total += Math.max(1, Math.floor(entry.stacks || 1));
    }
  }
  return total;
}

export function recomputePlayerMods(player) {
  if (!player) return createDefaultMods();
  const mods = createDefaultMods();

  if (Array.isArray(player.upgrades)) {
    for (let i = 0; i < player.upgrades.length; i++) {
      const entry = player.upgrades[i];
      const id = typeof entry === 'string' ? entry : entry?.id;
      const stacks =
        typeof entry === 'string'
          ? 1
          : Math.max(1, Math.floor(entry?.stacks || 1));
      const def = UPGRADE_BY_ID[id];
      if (!def || typeof def.apply !== 'function') continue;
      // Another class's upgrades stay owned (switching back restores them) but do nothing for this hero
      if (def.hero && def.hero !== 'all' && def.hero !== player.id) continue;
      for (let s = 0; s < stacks; s++) {
        def.apply(mods, player);
      }
    }
  }

  player.mods = mods;

  const gear =
    typeof player._computeGearStats === 'function' ? player._computeGearStats() : null;
  if (gear) {
    player.gearStats = gear;
  }

  player.critBonus = Number(((mods.critChanceBonus || 0) + (gear?.critBonus ?? 0)).toFixed(3));
  player.cooldownMult = Number(Math.max(0.45, (gear?.cooldownMult ?? 1) * (mods.cooldownMult ?? 1)).toFixed(3));
  let armorMit = gear?.armorMitigation ?? 0;
  player.lifesteal = Number((gear?.lifesteal ?? 0).toFixed(3));
  player.gearVisuals = gear?.gearVisuals
    ? { ...gear.gearVisuals }
    : player.gearVisuals || {
        weaponTint: null,
        helmTint: null,
        capeTint: null,
        auraElement: null,
      };

  const baseHp = player.baseMaxHp ?? player.maxHp ?? 100;
  const levelHpBonus = Math.max(0, (player.level || 1) - 1) * 8;
  player.maxHp = Math.round(baseHp + levelHpBonus + mods.bonusMaxHp + (gear?.maxHp ?? 0));
  player.hp = Math.min(player.maxHp, player.hp ?? player.maxHp);

  const baseRes = player.baseMaxResource ?? player.maxResource ?? 100;
  player.maxResource = Math.round(baseRes + mods.bonusMaxResource + (gear?.maxResource ?? 0));
  player.resource = Math.min(
    player.maxResource,
    player.resource ?? player.maxResource
  );

  const baseSpd = player.baseSpeed ?? player.speed ?? 100;
  let speedVal = (baseSpd + (gear?.speed ?? 0)) * mods.speedMult;

  if (player.id === 'paladin') {
    if (player.weaponStance === 'sword_shield') {
      speedVal *= 1.12;
      armorMit += 0.15;
    } else {
      mods.meleeDamageMult *= 1.18;
      mods.postureMult *= 1.3;
    }
  } else if (player.id === 'necromancer') {
    if (player.weaponStance === 'scythe') {
      mods.meleeDamageMult *= 1.15;
      mods.aoeRadiusMult *= 1.15;
    } else {
      mods.spellDamageMult *= 1.12;
      speedVal *= 1.06;
    }
  } else if (player.id === 'cleric') {
    if (player.weaponStance === 'censer') {
      mods.aoeDamageMult *= 1.14;
      armorMit += 0.08;
    } else {
      mods.dmgMult *= 1.08;
      speedVal *= 1.06;
    }
  }

  // After the stance block: holy_bow's +8% lives in mods.dmgMult
  player.dmgMult = Number(((mods.dmgMult || 1) * (gear?.dmgMult ?? 1)).toFixed(3));
  player.armorMitigation = Number(Math.min(0.72, Math.max(0, armorMit)).toFixed(3));
  player.speed = Math.round(speedVal);

  if (typeof player.syncSkillStats === 'function') {
    player.syncSkillStats();
  }

  return mods;
}

function buildFallbackActor(player) {
  if (player?.pose) {
    const r = posed(player.pose);
    if (r && r.n) {
      const x0 = r.x0;
      const y0 = r.y0;
      const w = Math.max(1, r.x1 - x0 + 1);
      const h = Math.max(1, r.y1 - y0 + 1);
      const maskData = new Uint8Array(w * h);
      const pixels = new Uint32Array(w * h);
      const pmap = player.paletteMap;
      for (let i = 0; i < r.n; i++) {
        const lx = r.xs[i] - x0;
        const ly = r.ys[i] - y0;
        if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
        const idx = ly * w + lx;
        maskData[idx] = 1;
        const raw = r.color[i] >>> 0;
        pixels[idx] = pmap ? pmap.get(raw) ?? raw : raw;
      }
      return {
        mask: { w, h, data: maskData },
        pixels,
        x: x0,
        y: y0,
        w,
        h,
        k: 2,
        head: [0, y0],
        chest: [0, Math.round(y0 + h * 0.42)],
      };
    }
  }
  const w = 18;
  const h = 36;
  const maskData = new Uint8Array(w * h);
  const pixels = new Uint32Array(w * h);
  maskData.fill(1);
  pixels.fill(hex('#dbe4ff') >>> 0);
  return {
    mask: { w, h, data: maskData },
    pixels,
    x: -9,
    y: -36,
    w,
    h,
    k: 2,
    head: [0, -36],
    chest: [0, -20],
  };
}

/**
 * Sample `count` distinct hero-appropriate upgrade cards from UPGRADE_POOL.
 */
export function rollUpgradeChoices(player, count = 3) {
  const heroId = player?.id || 'knight';
  const eligible = UPGRADE_POOL.filter((u) => {
    if (u.hero !== 'all' && u.hero !== heroId) return false;
    const owned = getUpgradeStacks(player, u.id);
    return owned < (u.maxStacks ?? 3);
  });

  const pool =
    eligible.length >= count
      ? eligible
      : UPGRADE_POOL.filter((u) => u.hero === 'all' || u.hero === heroId);

  const scored = pool.map((u) => {
    const owned = getUpgradeStacks(player, u.id);
    const heroBonus = u.hero === heroId ? 0.28 : 0;
    const freshBonus = owned === 0 ? 0.16 : 0;
    return {
      u,
      owned,
      weight: Math.random() + heroBonus + freshBonus,
    };
  });

  scored.sort((a, b) => b.weight - a.weight);

  return scored.slice(0, Math.max(1, count)).map(({ u, owned }) => ({
    id: u.id,
    name: u.name,
    category: u.category,
    rarity: u.rarity,
    hero: u.hero,
    badge: u.badge,
    desc: u.desc,
    stacks: owned,
    nextStack: owned + 1,
    maxStacks: u.maxStacks ?? 3,
  }));
}

/**
 * Apply an upgrade card (object or id) to `player`, recomputing all modifiers
 * and triggering immediate HP/Mana grants + crisp pixel burst FX.
 */
export function applyUpgradeToPlayer(player, upgradeOrId, ctx = {}) {
  if (!player) return null;
  const id = typeof upgradeOrId === 'string' ? upgradeOrId : upgradeOrId?.id;
  const def = UPGRADE_BY_ID[id];
  if (!def) return null;

  if (!Array.isArray(player.upgrades)) player.upgrades = [];
  const prevMaxHp = player.maxHp || 100;
  const prevMaxRes = player.maxResource || 100;

  let existing = player.upgrades.find(
    (e) => e && typeof e === 'object' && e.id === def.id
  );
  if (existing) {
    existing.stacks = Math.min(
      def.maxStacks ?? 3,
      Math.max(1, (existing.stacks || 1) + 1)
    );
  } else {
    existing = {
      id: def.id,
      name: def.name,
      category: def.category,
      rarity: def.rarity,
      badge: def.badge,
      desc: def.desc,
      stacks: 1,
    };
    player.upgrades.push(existing);
  }

  recomputePlayerMods(player);

  const hpGain = Math.max(0, player.maxHp - prevMaxHp);
  if (hpGain > 0) {
    player.hp = Math.min(player.maxHp, player.hp + hpGain);
  }
  const resGain = Math.max(0, player.maxResource - prevMaxRes);
  if (resGain > 0) {
    player.resource = Math.min(player.maxResource, player.resource + resGain);
  }

  if (Array.isArray(player.fxList)) {
    const fx = createFx(collectBurstMod, {
      x: 0,
      y: 0,
      palette: def.category === 'Elemental' ? PAL.arcane : PAL.holy,
      seed: nextSeed(),
    });
    player.fxList.push({ fx, ox: 0, oz: 0, oy: 0 });
  }

  ctx?.playSfx?.('powerup', { wx: player.wx });
  return existing;
}

/**
 * Grant XP to the player, triggering level-ups along the `100 + (level-1)*65 + 4*(level-1)^2` curve,
 * spawning `ui/level-up` and playing the `levelUp` sound effect.
 */
export function grantPlayerXp(player, amount, ctx = {}) {
  if (!player || !Number.isFinite(amount) || amount <= 0) {
    return { gained: 0, leveledUp: false, levelsGained: 0, level: player?.level || 1 };
  }

  if (!Number.isFinite(player.level) || player.level < 1) player.level = 1;
  if (!Number.isFinite(player.xp) || player.xp < 0) player.xp = 0;
  if (!Number.isFinite(player.xpToNext) || player.xpToNext <= 0) {
    player.xpToNext = xpRequiredForLevel(player.level);
  }

  const gained = Math.round(amount);
  const prevLevel = player.level;
  player.xp += gained;

  let levelsGained = 0;
  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    player.xpToNext = xpRequiredForLevel(player.level);
    levelsGained += 1;
  }

  if (levelsGained > 0) {
    recomputePlayerMods(player);
    player.hp = Math.min(player.maxHp, Math.round(player.hp + player.maxHp * 0.2));
    player.resource = Math.min(
      player.maxResource,
      Math.round(player.resource + player.maxResource * 0.35)
    );

    if (Array.isArray(player.fxList)) {
      const actor = buildFallbackActor(player);
      const pal =
        player.id === 'mage'
          ? PAL.arcane
          : player.id === 'ranger'
          ? ['#0e2418', '#1d4a34', '#2f7852', '#4aa873', '#84d89e', '#c6f7cf', '#ffffff']
          : PAL.holy;
      const lvlFx = createFx(levelUpMod, {
        x: 0,
        y: 0,
        actor,
        palette: pal,
        light: 0.38,
        text: levelsGained > 1 ? `LEVEL ${player.level}!` : 'LEVEL UP!',
        seed: nextSeed(),
      });
      player.fxList.push({ fx: lvlFx, ox: 0, oz: 0, oy: 0 });
    }

    ctx?.playSfx?.('levelUp', { wx: player.wx });
    ctx?.addShake?.(1.3, 0.14);
    for (let lvl = prevLevel + 1; lvl <= player.level; lvl++) {
      if ((lvl === 5 || lvl === 10) && !ownsMasteryTier(player, lvl)) {
        const choices = rollMasteryChoices(player.id, lvl);
        if (typeof ctx?.onMasteryDraft === 'function') {
          ctx.onMasteryDraft(lvl, choices);
        }
      }
    }
    ctx?.onLevelUpDraft?.(player.level, levelsGained);
  }

  return {
    gained,
    leveledUp: levelsGained > 0,
    levelsGained,
    level: player.level,
  };
}
