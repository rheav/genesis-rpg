
import {
  PALETTE_MAPS,
  createPlayerCompanion,
  snapYaw,
} from './skills.js';
export { snapYaw };
import {
  createDefaultMods,
  recomputePlayerMods,
  applyUpgradeToPlayer,
  applyMasteryChoice,
  rollMasteryChoices,
  rollUpgradeChoices,
  grantPlayerXp,
  xpRequiredForLevel,
} from './upgrades.js';
import {
  addFarmMaterial,
  computeGearStats,
  createDefaultMaterials,
  createQuestState,
  giveItemToPlayer,
} from './inventory.js';
import { loadHeroVisualStyles } from './storage.js';
import { HERO_VISUAL_MODELS, VALID_VISUAL_MODEL_IDS } from '../data/visualModels.js';
import { HEROES } from '../data/heroClasses.js';
import { computeIdlePose } from './heroes/poses.js';
import { syncPlayerSkillStats, togglePlayerSprint, setPlayerVisualStyle, togglePlayerWeaponStance } from './heroes/playerStance.js';
import { usePlayerPotion, equipPlayerItem, unequipPlayerSlot, salvagePlayerItem } from './heroes/playerLoadout.js';
import { exportPlayerRunData, restorePlayerRunData } from './heroes/playerSave.js';
import { getPlayerHudSnapshot } from './heroes/playerHud.js';
import { triggerPlayerAction, updatePlayer, damagePlayer, revivePlayer } from './heroes/playerUpdate.js';
export { HEROES };
export { HERO_VISUAL_MODELS };

export function getHeroVisualStyle(heroId = 'knight') {
  const id = HEROES[heroId] ? heroId : 'knight';
  const styles = loadHeroVisualStyles();
  const raw = styles?.[id];
  return VALID_VISUAL_MODEL_IDS.has(raw) ? raw : 'hd_tactics';
}

export function createPlayer(heroId = 'knight', wxOrOpts = 580, wzArg = 220, optsArg = null) {
  let wx = 580;
  let wz = 220;
  let opts = {};
  if (wxOrOpts && typeof wxOrOpts === 'object') {
    opts = wxOrOpts;
    if (Number.isFinite(opts.wx)) wx = opts.wx;
    if (Number.isFinite(opts.wz)) wz = opts.wz;
  } else {
    if (Number.isFinite(wxOrOpts)) wx = wxOrOpts;
    if (Number.isFinite(wzArg)) wz = wzArg;
    if (optsArg && typeof optsArg === 'object') opts = optsArg;
  }

  const id = HEROES[heroId] ? heroId : 'knight';
  const meta = HEROES[id];
  const requestedStyle =
    typeof opts.visualStyle === 'string' ? opts.visualStyle.trim().toLowerCase() : '';
  const initialVisualStyle = VALID_VISUAL_MODEL_IDS.has(requestedStyle)
    ? requestedStyle
    : getHeroVisualStyle(id);

  const skillSlots = meta.skills.map((s) => ({
    id: s.id,
    origId: s.id,
    key: s.key,
    name: s.name,
    origName: s.name,
    desc: s.desc,
    origDesc: s.desc,
    cooldown: 0,
    baseCooldown: s.cooldown,
    origCooldown: s.cooldown,
    maxCooldown: s.cooldown,
    baseCost: s.cost,
    origCost: s.cost,
    cost: s.cost,
    masteryId: null,
  }));

  // Per-instance locomotion/animation state used by the player update (heroes/playerUpdate.js)
  const st = { animClock: 0, walkClock: 0, stepTimer: 0.08, campfireHealTimer: 0.25, lastInput: null, hurtElapsed: 0 };

  const player = {
    id,
    heroId: id,
    name: meta.name,
    visualStyle: initialVisualStyle,
    animMode: 'idle',
    resourceLabel: meta.resourceLabel,
    defenseName: meta.defenseName,
    baseMaxHp: meta.maxHp,
    baseMaxResource: meta.maxResource,
    baseSpeed: meta.speed,
    hp: meta.maxHp,
    maxHp: meta.maxHp,
    resource: meta.maxResource,
    maxResource: meta.maxResource,
    speed: meta.speed,
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    gold: 0,
    crystalCores: 0,
    materials: createDefaultMaterials(),
    kills: 0,
    maxCombo: 0,
    hpPotions: 2,
    mpPotions: 2,
    blacksmithRanks: { temper: 0, fortify: 0, celerity: 0 },
    equipment: { weapon: null, helm: null, ring: null, rune: null },
    backpack: [],
    quests: createQuestState(),
    upgrades: [],
    masteries: {},
    weaponStance:
      id === 'paladin'
        ? 'hammer'
        : id === 'necromancer'
        ? 'scythe'
        : id === 'cleric'
        ? 'holy_bow'
        : null,
    sprinting: false,
    companion: createPlayerCompanion(id, wx, wz),
    mods: createDefaultMods(),
    dmgMult: 1,
    critBonus: 0,
    cooldownMult: 1,
    armorMitigation: 0,
    lifesteal: 0,
    gearVisuals: { weaponTint: null, helmTint: null, capeTint: null, auraElement: null },
    radius: 10,
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: 1,
    yaw: 0,
    _rawYaw: 0,
    aimDirX: 1,
    aimDirZ: 0,
    aimAngle: 0,
    aimWorld: null,
    aimCursor: null,
    attachment: id,
    paletteMap: PALETTE_MAPS[id],
    pose: {
      ...computeIdlePose(
        id,
        0,
        1,
        id === 'paladin'
          ? 'hammer'
          : id === 'necromancer'
          ? 'scythe'
          : id === 'cleric'
          ? 'holy_bow'
          : null
      ),
      face: 1,
      yaw: 0,
    },
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    defending: false,
    parryWindow: 0,
    guardRearmCd: 0,
    blinkCooldown: 0,
    blinkHideTimer: 0,
    invulnTimer: 0,
    lichFormTimer: 0,
    ghosts: [],
    fxList: [],
    action: null,
    hurtTimer: 0,
    flashTimer: 0,
    lastAttackAge: 99,
    combo: 0,
    comboTimer: 0,
    skills: skillSlots,

    get potions() {
      return {
        get hp() {
          return player.hpPotions;
        },
        set hp(v) {
          player.hpPotions = Math.max(0, Math.round(v || 0));
        },
        get mp() {
          return player.mpPotions;
        },
        set mp(v) {
          player.mpPotions = Math.max(0, Math.round(v || 0));
        },
      };
    },
    set potions(obj) {
      if (obj && typeof obj === 'object') {
        player.hpPotions = Math.max(0, Math.round(obj.hp ?? player.hpPotions ?? 0));
        player.mpPotions = Math.max(0, Math.round(obj.mp ?? player.mpPotions ?? 0));
      }
    },

    _computeGearStats() {
      return computeGearStats(player.equipment, player.blacksmithRanks);
    },

    recomputeStats() {
      return recomputePlayerMods(player);
    },

    syncSkillStats() {
      return syncPlayerSkillStats(player);
    },

    toggleSprint(force, ctx) {
      return togglePlayerSprint(player, force, ctx);
    },

    setVisualStyle(styleId, persist) {
      return setPlayerVisualStyle(player, styleId, persist);
    },

    toggleWeaponStance(ctx) {
      return togglePlayerWeaponStance(player, ctx);
    },

    applyMastery(masteryOrId, ctx = {}) {
      const applied = applyMasteryChoice(player, masteryOrId, ctx);
      player.syncSkillStats();
      return applied;
    },

    rollMasteries(tier = 5) {
      return rollMasteryChoices(player.id, tier);
    },

    usePotion(kind, ctx) {
      return usePlayerPotion(player, meta, kind, ctx);
    },

    addGearItem(item, ctx = {}) {
      return giveItemToPlayer(player, item, ctx);
    },

    addMaterial(materialId, count = 1, ctx = null) {
      return addFarmMaterial(player, materialId, count, ctx);
    },

    equipItem(itemIdOrIdx, ctx) {
      return equipPlayerItem(player, itemIdOrIdx, ctx);
    },

    unequipSlot(slot, ctx) {
      return unequipPlayerSlot(player, slot, ctx);
    },

    salvageItem(itemIdOrIdx, ctx) {
      return salvagePlayerItem(player, itemIdOrIdx, ctx);
    },

    exportRunData() {
      return exportPlayerRunData(player);
    },

    restoreRunData(data) {
      return restorePlayerRunData(player, data);
    },

    applyUpgrade(upgradeOrId, ctx) {
      const applied = applyUpgradeToPlayer(player, upgradeOrId, ctx);
      player.syncSkillStats();
      return applied;
    },

    gainXp(amount, ctx) {
      const res = grantPlayerXp(player, amount, ctx);
      if (res.leveledUp) {
        player.syncSkillStats();
      }
      return res;
    },

    rollUpgrades(count = 3) {
      return rollUpgradeChoices(player, count);
    },

    triggerAction(key, ctx, inputArg) {
      return triggerPlayerAction(player, st, key, ctx, inputArg);
    },

    update(dt, input, ctx) {
      return updatePlayer(player, id, st, dt, input, ctx);
    },

    takeDamage(dmg, fromWx, fromWz, ctx, attacker) {
      return damagePlayer(player, st, dmg, fromWx, fromWz, ctx, attacker);
    },

    revive() {
      return revivePlayer(player);
    },

    getHudSnapshot() {
      return getPlayerHudSnapshot(player, id, meta);
    },
  };

  player.recomputeStats();
  return player;
}
