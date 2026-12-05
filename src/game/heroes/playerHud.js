import { MAX_BACKPACK_SIZE, getQuestSnapshot, normalizeMaterials } from '../inventory.js';

export function getPlayerHudSnapshot(player, id, meta) {
  const shortActionCost = 0;
  const cdMult = (player.mods?.mobilityCdMult ?? 1) * (player.cooldownMult ?? 1);
  const costMult = player.mods?.mobilityCostMult ?? 1;
  const baseBlinkCost = id === 'necromancer' || id === 'cleric' ? 12 : 10;
  const baseBlinkCd = id === 'necromancer' || id === 'cleric' ? 0.9 : 0.85;
  const blinkCost = Math.max(4, Math.round(baseBlinkCost * costMult));
  const blinkCd = Number((baseBlinkCd * cdMult).toFixed(2));
  const isMobilityDef = id === 'mage' || id === 'ranger' || id === 'necromancer' || id === 'cleric';
  return {
    heroId: id,
    heroName: meta.name,
    subtitle: meta.subtitle,
    visualStyle: player.visualStyle || 'hd_tactics',
    animMode: player.animMode || 'idle',
    defenseLabel: meta.defenseLabel,
    hp: player.hp,
    maxHp: player.maxHp,
    resource: Math.round(player.resource),
    maxResource: player.maxResource,
    resourceLabel: meta.resourceLabel,
    level: player.level,
    xp: Math.round(player.xp),
    xpToNext: player.xpToNext,
    gold: player.gold,
    crystalCores: player.crystalCores,
    cores: player.crystalCores,
    materials: normalizeMaterials(player.materials),
    hpPotions: player.hpPotions,
    mpPotions: player.mpPotions,
    potions: {
      hp: player.hpPotions,
      mp: player.mpPotions,
    },
    blacksmithRanks: { ...player.blacksmithRanks },
    equipment: {
      weapon: player.equipment.weapon,
      helm: player.equipment.helm,
      ring: player.equipment.ring,
      rune: player.equipment.rune,
    },
    backpack: player.backpack.slice(),
    gearVisuals: { ...player.gearVisuals },
    quests: getQuestSnapshot(player.quests),
    quest: player.quests?.active ? { ...player.quests.active } : null,
    stats: {
      dmgMult: player.dmgMult,
      maxHp: player.maxHp,
      armor: Math.round((player.armorMitigation || 0) * 100),
      armorMitigation: player.armorMitigation,
      critChance: player.critBonus,
      critBonus: player.critBonus,
      cooldownMult: player.cooldownMult,
      lifesteal: player.lifesteal,
      speed: player.speed,
    },
    inventory: {
      equipped: {
        weapon: player.equipment.weapon,
        helm: player.equipment.helm,
        ring: player.equipment.ring,
        rune: player.equipment.rune,
      },
      equipment: {
        weapon: player.equipment.weapon,
        helm: player.equipment.helm,
        ring: player.equipment.ring,
        rune: player.equipment.rune,
      },
      backpack: player.backpack.slice(),
      capacity: MAX_BACKPACK_SIZE,
      gold: player.gold,
      crystalCores: player.crystalCores,
      materials: normalizeMaterials(player.materials),
      stats: {
        dmgMult: player.dmgMult,
        maxHp: player.maxHp,
        armor: Math.round((player.armorMitigation || 0) * 100),
        critChance: player.critBonus,
        speed: player.speed,
      },
    },
    upgrades: player.upgrades.map((u) => ({ ...u })),
    masteries: player.masteries ? { ...player.masteries } : {},
    weaponStance: player.weaponStance || null,
    sprinting: Boolean(player.sprinting),
    companion: player.companion
      ? {
          kind: player.companion.kind,
          name: player.companion.name,
          wx: player.companion.wx,
          wz: player.companion.wz,
        }
      : null,
    mods: { ...player.mods },
    yaw: player.yaw,
    aimAngle: player.aimAngle,
    isDefending: player.defending,
    combo: player.combo,
    skills: [
      {
        id: meta.attack.id,
        key: '1',
        name: meta.attack.name,
        desc: meta.attack.desc,
        cooldown: 0,
        maxCooldown: 0,
        cost: shortActionCost,
        ready: true,
        active: player.action?.kind === 'atk',
      },
      {
        id: meta.defense.id,
        key: '2',
        name: meta.defense.name,
        desc: meta.defense.desc,
        cooldown: isMobilityDef ? player.blinkCooldown : 0,
        maxCooldown: isMobilityDef ? blinkCd : 0,
        cost: isMobilityDef ? blinkCost : 0,
        ready: true,
        active: player.defending,
      },
      ...player.skills.map((s) => ({
        id: s.id,
        key: s.key,
        name: s.name,
        desc: s.desc,
        masteryId: s.masteryId || null,
        cooldown: Number(s.cooldown.toFixed(2)),
        maxCooldown: s.maxCooldown,
        cost: s.cost,
        ready: s.cooldown <= 0.01 && player.resource >= s.cost,
        active: player.action?.id === s.id,
      })),
    ],
  };
}
