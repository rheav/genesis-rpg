import {
  createFx,
  poseAt,
  STAND,
  READY,
  PAL,
  clamp,
} from '../../vendor/pixelfx/src/core/index.js';
import * as hitFlashMod from '../../vendor/pixelfx/src/fx/impacts/hit-flash.js';
import * as healMod from '../../vendor/pixelfx/src/fx/holy/heal.js';
import * as manaBurstMod from '../../vendor/pixelfx/src/fx/arcane/mana-burst.js';
import * as collectBurstMod from '../../vendor/pixelfx/src/fx/pickups/collect-burst.js';

import {
  PALETTE_MAPS,
  DEFENSE_POSES,
  HURT_POSE_TRACK,
  buildActorFromPose,
  clampPosSafe,
  createPlayerCompanion,
  normalizeYaw,
  resolvePlayerDefense,
  setPlayerSprint,
  snapYaw,
  spawnFloatingText,
  startPlayerAction,
  stopPlayerDefense,
  turnTowardYaw,
  updatePlayerAction,
  updatePlayerCompanion,
} from './skills.js';
export { snapYaw };
import {
  createDefaultMods,
  recomputePlayerMods,
  applyUpgradeToPlayer,
  applyMasteryChoice,
  getActiveMasteryForSkill,
  rollMasteryChoices,
  rollUpgradeChoices,
  grantPlayerXp,
  xpRequiredForLevel,
} from './upgrades.js';
import {
  GEAR_SLOTS,
  MAX_BACKPACK_SIZE,
  RARITY_META,
  addFarmMaterial,
  cloneGearItem,
  computeGearStats,
  createDefaultMaterials,
  createQuestState,
  getQuestSnapshot,
  giveItemToPlayer,
  normalizeMaterials,
  normalizeQuestState,
} from './inventory.js';
import { loadHeroVisualStyles, saveHeroVisualStyle } from './storage.js';
import { Z_SCALE } from '../engine/camera.js';
import { HERO_VISUAL_MODELS, VALID_VISUAL_MODEL_IDS } from '../data/visualModels.js';
import { HEROES } from '../data/heroClasses.js';
import { computeIdlePose, computeWalkPose } from './heroes/poses.js';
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

  let animClock = 0;
  let walkClock = 0;
  let stepTimer = 0.08;
  let campfireHealTimer = 0.25;
  let lastInput = null;
  let hurtElapsed = 0;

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
      const mobCdMult = player.mods?.mobilityCdMult ?? 1;
      const costMult = player.mods?.mobilityCostMult ?? 1;
      const gearCdMult = player.cooldownMult ?? 1;
      for (const s of player.skills) {
        const mastery = getActiveMasteryForSkill(player, s.key);
        if (mastery) {
          s.id = mastery.id;
          s.name = mastery.name;
          s.desc = mastery.desc;
          s.baseCooldown = mastery.cooldown;
          s.baseCost = mastery.cost;
          s.masteryId = mastery.id;
        } else {
          s.id = s.origId ?? s.id;
          s.name = s.origName ?? s.name;
          s.desc = s.origDesc ?? s.desc;
          s.baseCooldown = s.origCooldown ?? s.baseCooldown;
          s.baseCost = s.origCost ?? s.baseCost;
          s.masteryId = null;
        }
        const mobFactor = s.key === '4' || s.key === '5' ? mobCdMult : 1;
        const costFactor = s.key === '4' || s.key === '5' ? costMult : 1;
        s.maxCooldown = Number((s.baseCooldown * mobFactor * gearCdMult).toFixed(2));
        if (s.cooldown > s.maxCooldown) s.cooldown = s.maxCooldown;
        s.cost = Math.max(1, Math.round(s.baseCost * costFactor));
      }
    },

    toggleSprint(force = null, ctx = null) {
      if (player.hp <= 0) return false;
      const target = typeof force === 'boolean' ? force : !player.sprinting;
      return setPlayerSprint(player, target, ctx);
    },

    setVisualStyle(styleId, persist = true) {
      const s = String(styleId || '').trim().toLowerCase();
      if (!VALID_VISUAL_MODEL_IDS.has(s)) return player.visualStyle;
      player.visualStyle = s;
      if (persist) {
        saveHeroVisualStyle(player.id, s);
      }
      return player.visualStyle;
    },

    toggleWeaponStance(ctx = null) {
      if (player.hp <= 0) return null;
      if (player.id !== 'paladin' && player.id !== 'necromancer' && player.id !== 'cleric') {
        return null;
      }
      let label = '';
      let fxPal = PAL.gold;
      if (player.id === 'paladin') {
        player.weaponStance = player.weaponStance === 'hammer' ? 'sword_shield' : 'hammer';
        label = player.weaponStance === 'hammer' ? '2H HAMMER' : 'SWORD + SHIELD';
        fxPal = PAL.gold;
      } else if (player.id === 'necromancer') {
        player.weaponStance = player.weaponStance === 'scythe' ? 'staff' : 'scythe';
        label = player.weaponStance === 'scythe' ? '2H SCYTHE' : 'STAFF + ORB';
        fxPal = ['#090612', '#2d1a4a', '#5b3986', '#8d48e6', '#b678ff', '#6ae696', '#ffffff'];
      } else {
        player.weaponStance = player.weaponStance === 'holy_bow' ? 'censer' : 'holy_bow';
        label = player.weaponStance === 'holy_bow' ? 'HOLY BOW' : 'SUN CENSER';
        fxPal = PAL.gold;
      }
      player.recomputeStats();
      if (Array.isArray(player.fxList)) {
        player.fxList.push({
          fx: createFx(collectBurstMod, { x: 0, y: 0, palette: fxPal, light: 0.36 }),
          ox: 0,
          oz: 0,
          oy: 0,
        });
      }
      spawnFloatingText(ctx, player.wx, player.wz, 24, label, false, fxPal);
      ctx?.playSfx?.('stanceSwap', { wx: player.wx, stance: player.weaponStance });
      return player.weaponStance;
    },

    applyMastery(masteryOrId, ctx = {}) {
      const applied = applyMasteryChoice(player, masteryOrId, ctx);
      player.syncSkillStats();
      return applied;
    },

    rollMasteries(tier = 5) {
      return rollMasteryChoices(player.id, tier);
    },

    usePotion(kind = 'hp', ctx = {}) {
      if (player.hp <= 0) return { ok: false, reason: 'dead' };
      const k = String(kind || 'hp').toLowerCase();
      const isHp = k === 'hp' || k === 'health' || k === 'hp_potion';
      if (isHp) {
        if ((player.hpPotions || 0) <= 0) {
          return { ok: false, reason: 'empty', kind: 'hp' };
        }
        player.hpPotions -= 1;
        const prev = player.hp;
        player.hp = Math.min(player.maxHp, player.hp + 65);
        const healed = Math.max(0, Math.round(player.hp - prev));
        const healActor = buildActorFromPose(player.pose, player.paletteMap);
        player.fxList.push({
          fx: createFx(healMod, { x: 0, y: 0, actor: healActor, light: 0.36 }),
          ox: 0,
          oz: 0,
          oy: 0,
        });
        spawnFloatingText(ctx, player.wx, player.wz, 10, `+${healed || 65} HP`, false);
        ctx?.playSfx?.('potion', { wx: player.wx });
        return { ok: true, kind: 'hp', healed, remaining: player.hpPotions };
      }

      if ((player.mpPotions || 0) <= 0) {
        return { ok: false, reason: 'empty', kind: 'mp' };
      }
      player.mpPotions -= 1;
      const prevRes = player.resource;
      player.resource = Math.min(player.maxResource, player.resource + 65);
      const gained = Math.max(0, Math.round(player.resource - prevRes));
      player.fxList.push({
        fx: createFx(manaBurstMod, { x: 0, y: 0, light: 0.36 }),
        ox: 0,
        oz: 0,
        oy: 0,
      });
      spawnFloatingText(
        ctx,
        player.wx,
        player.wz,
        10,
        `+${gained || 65} ${meta.resourceLabel}`,
        false
      );
      ctx?.playSfx?.('potion', { wx: player.wx });
      return { ok: true, kind: 'mp', gained, remaining: player.mpPotions };
    },

    addGearItem(item, ctx = {}) {
      return giveItemToPlayer(player, item, ctx);
    },

    addMaterial(materialId, count = 1, ctx = null) {
      return addFarmMaterial(player, materialId, count, ctx);
    },

    equipItem(itemIdOrIdx, ctx = {}) {
      if (!Array.isArray(player.backpack)) player.backpack = [];
      let idx = -1;
      let item = null;
      if (typeof itemIdOrIdx === 'number') {
        idx = itemIdOrIdx;
        item = player.backpack[idx] || null;
      } else if (typeof itemIdOrIdx === 'string') {
        idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx);
        item = idx >= 0 ? player.backpack[idx] : null;
      } else if (itemIdOrIdx && typeof itemIdOrIdx === 'object') {
        idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx.id);
        item = idx >= 0 ? player.backpack[idx] : cloneGearItem(itemIdOrIdx);
      }
      if (!item) return { ok: false, reason: 'not_found' };
      if (item.hero && item.hero !== 'all' && item.hero !== player.id) {
        ctx?.showBanner?.(`Restricted to ${item.hero.toUpperCase()}`, 1400);
        return { ok: false, reason: 'wrong_hero', requiredHero: item.hero };
      }

      const slot = GEAR_SLOTS.includes(item.slot) ? item.slot : 'ring';
      if (idx >= 0) player.backpack.splice(idx, 1);

      const prev = player.equipment[slot] || null;
      if (prev) {
        if (idx >= 0 && idx <= player.backpack.length) {
          player.backpack.splice(idx, 0, prev);
        } else if (player.backpack.length < MAX_BACKPACK_SIZE) {
          player.backpack.push(prev);
        }
      }
      player.equipment[slot] = item;
      player.recomputeStats();

      player.fxList.push({
        fx: createFx(collectBurstMod, { x: 0, y: 0, light: 0.36 }),
        ox: 0,
        oz: 0,
        oy: 0,
      });
      ctx?.playSfx?.('equip', { wx: player.wx });
      return { ok: true, slot, item, replaced: prev };
    },

    unequipSlot(slot, ctx = {}) {
      if (!GEAR_SLOTS.includes(slot) || !player.equipment?.[slot]) {
        return { ok: false, reason: 'empty_slot' };
      }
      if (player.backpack.length >= MAX_BACKPACK_SIZE) {
        return { ok: false, reason: 'backpack_full' };
      }
      const item = player.equipment[slot];
      player.equipment[slot] = null;
      player.backpack.push(item);
      player.recomputeStats();
      ctx?.playSfx?.('ui', { wx: player.wx });
      return { ok: true, slot, item };
    },

    salvageItem(itemIdOrIdx, ctx = {}) {
      if (!Array.isArray(player.backpack)) return { ok: false, reason: 'empty' };
      let idx = -1;
      if (typeof itemIdOrIdx === 'number') {
        idx = itemIdOrIdx;
      } else if (typeof itemIdOrIdx === 'string') {
        idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx);
      } else if (itemIdOrIdx && typeof itemIdOrIdx === 'object') {
        idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx.id);
      }
      if (idx < 0 || idx >= player.backpack.length) {
        return { ok: false, reason: 'not_found' };
      }
      const [removed] = player.backpack.splice(idx, 1);
      const goldGain =
        removed?.sellGold ?? RARITY_META[removed?.rarity]?.sellGold ?? 18;
      player.gold = (player.gold || 0) + goldGain;
      ctx?.playSfx?.('coin', { wx: player.wx });
      return { ok: true, item: removed, gold: goldGain, totalGold: player.gold };
    },

    exportRunData() {
      return {
        heroId: player.id,
        level: player.level,
        xp: Math.round(player.xp),
        xpToNext: player.xpToNext,
        hp: Math.max(1, Math.round(player.hp)),
        maxHp: player.maxHp,
        resource: Math.round(player.resource),
        maxResource: player.maxResource,
        gold: Math.round(player.gold || 0),
        crystalCores: Math.max(0, Math.round(player.crystalCores || 0)),
        materials: normalizeMaterials(player.materials),
        kills: Math.max(0, Math.round(player.kills || 0)),
        maxCombo: Math.max(0, Math.round(player.maxCombo || 0)),
        potions: {
          hp: Math.max(0, Math.round(player.hpPotions || 0)),
          mp: Math.max(0, Math.round(player.mpPotions || 0)),
        },
        blacksmithRanks: {
          temper: player.blacksmithRanks?.temper || 0,
          fortify: player.blacksmithRanks?.fortify || 0,
          celerity: player.blacksmithRanks?.celerity || 0,
        },
        equipment: {
          weapon: cloneGearItem(player.equipment?.weapon),
          helm: cloneGearItem(player.equipment?.helm),
          ring: cloneGearItem(player.equipment?.ring),
          rune: cloneGearItem(player.equipment?.rune),
        },
        backpack: Array.isArray(player.backpack)
          ? player.backpack.slice(0, MAX_BACKPACK_SIZE).map(cloneGearItem).filter(Boolean)
          : [],
        upgrades: Array.isArray(player.upgrades)
          ? player.upgrades.map((u) => (typeof u === 'string' ? u : { ...u }))
          : [],
        masteries: player.masteries && typeof player.masteries === 'object' ? { ...player.masteries } : {},
        weaponStance: player.weaponStance || null,
        visualStyle: player.visualStyle || 'hd_tactics',
        quests: getQuestSnapshot(player.quests),
        wx: Math.round(player.wx),
        wz: Math.round(player.wz),
      };
    },

    restoreRunData(data) {
      if (!data || typeof data !== 'object') return false;
      player.level = Math.max(1, Math.floor(data.level || 1));
      player.xp = Math.max(0, Math.floor(data.xp || 0));
      // Always the current curve: saves from before a curve change keep their stale (cheaper) xpToNext otherwise
      player.xpToNext = xpRequiredForLevel(player.level);
      player.gold = Math.max(0, Math.floor(data.gold || 0));
      player.crystalCores = Math.max(0, Math.floor(data.crystalCores || 0));
      player.materials = normalizeMaterials(data.materials);
      player.kills = Math.max(0, Math.floor(data.kills || 0));
      player.maxCombo = Math.max(0, Math.floor(data.maxCombo || 0));

      const rawPot = data.potions && typeof data.potions === 'object' ? data.potions : {};
      player.hpPotions = Math.max(0, Math.floor(rawPot.hp ?? data.hpPotions ?? 2));
      player.mpPotions = Math.max(0, Math.floor(rawPot.mp ?? data.mpPotions ?? 2));

      const rawRanks =
        data.blacksmithRanks && typeof data.blacksmithRanks === 'object'
          ? data.blacksmithRanks
          : {};
      player.blacksmithRanks = {
        temper: Math.max(0, Math.floor(rawRanks.temper || 0)),
        fortify: Math.max(0, Math.floor(rawRanks.fortify || 0)),
        celerity: Math.max(0, Math.floor(rawRanks.celerity || 0)),
      };

      const rawEquip = data.equipment && typeof data.equipment === 'object' ? data.equipment : {};
      player.equipment = {
        weapon: cloneGearItem(rawEquip.weapon),
        helm: cloneGearItem(rawEquip.helm),
        ring: cloneGearItem(rawEquip.ring),
        rune: cloneGearItem(rawEquip.rune),
      };

      player.backpack = Array.isArray(data.backpack)
        ? data.backpack.slice(0, MAX_BACKPACK_SIZE).map(cloneGearItem).filter(Boolean)
        : [];
      player.upgrades = Array.isArray(data.upgrades)
        ? data.upgrades.map((u) => (typeof u === 'string' ? u : { ...u }))
        : [];
      player.masteries =
        data.masteries && typeof data.masteries === 'object' ? { ...data.masteries } : {};
      if (player.id === 'paladin') {
        player.weaponStance = data.weaponStance === 'sword_shield' ? 'sword_shield' : 'hammer';
      } else if (player.id === 'necromancer') {
        player.weaponStance = data.weaponStance === 'staff' ? 'staff' : 'scythe';
      } else if (player.id === 'cleric') {
        player.weaponStance = data.weaponStance === 'censer' ? 'censer' : 'holy_bow';
      }
      if (typeof data.visualStyle === 'string') {
        const savedStyle = data.visualStyle.trim().toLowerCase();
        if (VALID_VISUAL_MODEL_IDS.has(savedStyle)) {
          player.visualStyle = savedStyle;
        }
      }
      player.quests = normalizeQuestState(data.quests);

      player.recomputeStats();

      if (Number.isFinite(data.hp)) {
        player.hp = Math.min(player.maxHp, Math.max(1, Math.round(data.hp)));
      }
      if (Number.isFinite(data.resource)) {
        player.resource = Math.min(player.maxResource, Math.max(0, Math.round(data.resource)));
      }
      if (Number.isFinite(data.wx) && Number.isFinite(data.wz)) {
        player.wx = data.wx;
        player.wz = data.wz;
      } else if (data.playerPos && Number.isFinite(data.playerPos.wx) && Number.isFinite(data.playerPos.wz)) {
        player.wx = data.playerPos.wx;
        player.wz = data.playerPos.wz;
      }
      if (player.companion) {
        player.companion.wx = player.wx - 20;
        player.companion.wz = player.wz - 12;
      }
      return true;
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

    triggerAction(key, ctx, inputArg = null) {
      if (player.hp <= 0) return false;
      const k = String(key || '').trim().toLowerCase();
      if (k === 'stance' || k === 'togglestance' || k === 'x') {
        return Boolean(player.toggleWeaponStance(ctx));
      }
      const inp = inputArg || lastInput;
      return startPlayerAction(player, key, inp, ctx);
    },

    update(dt, input, ctx) {
      if (!dt || dt <= 0) return;
      lastInput = input;
      animClock += dt;

      // Cooldowns & timers
      for (const s of player.skills) {
        if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
      }
      if (player.parryWindow > 0) player.parryWindow = Math.max(0, player.parryWindow - dt);
      if (player.guardRearmCd > 0) player.guardRearmCd = Math.max(0, player.guardRearmCd - dt);
      if (player.blinkCooldown > 0) player.blinkCooldown = Math.max(0, player.blinkCooldown - dt);
      if (player.blinkHideTimer > 0) player.blinkHideTimer = Math.max(0, player.blinkHideTimer - dt);
      if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
      if (player.lichFormTimer > 0) player.lichFormTimer = Math.max(0, player.lichFormTimer - dt);
      player.lastAttackAge = Math.min(99, (player.lastAttackAge ?? 99) + dt);
      if (player.flashTimer > 0) player.flashTimer = Math.max(0, player.flashTimer - dt);
      if (player.hurtTimer > 0) {
        player.hurtTimer = Math.max(0, player.hurtTimer - dt);
        hurtElapsed += dt;
      }
      if (player.comboTimer > 0) {
        player.comboTimer -= dt;
        if (player.comboTimer <= 0) {
          player.comboTimer = 0;
          player.combo = 0;
        }
      }

      const zScale = ctx?.camera?.zScale ?? Z_SCALE;
      const zMoveFactor = zScale >= 0.9 ? 1.0 : 0.72;

      // Passive resource regeneration (deliberate RPG pace encouraging basic-attack weaving)
      const baseRegen =
        id === 'knight'
          ? player.defending
            ? 3.5
            : 8.5
          : id === 'paladin' || id === 'cleric'
          ? player.defending
            ? 3.5
            : 7.5
          : id === 'ranger'
          ? player.defending
            ? 4.0
            : 8.5
          : player.defending
          ? 3.0
          : 7.0;
      const regenRate = baseRegen * (player.mods?.resourceRegenMult || 1);
      player.resource = Math.min(player.maxResource, player.resource + regenRate * dt);

      // Overworld Campfire passive healing & resource warmth
      const activeCampfire =
        player.hp > 0 ? ctx?.sceneManager?.getActiveCampfireAt?.(player.wx, player.wz) : null;
      if (activeCampfire) {
        const hadMissing = player.hp < player.maxHp || player.resource < player.maxResource;
        player.hp = Math.min(player.maxHp, player.hp + 14 * dt);
        player.resource = Math.min(player.maxResource, player.resource + 18 * dt);
        campfireHealTimer -= dt;
        if (campfireHealTimer <= 0) {
          campfireHealTimer = 1.2;
          if (hadMissing) {
            const healActor = buildActorFromPose(player.pose, player.paletteMap);
            player.fxList.push({
              fx: createFx(healMod, { x: 0, y: 0, actor: healActor, light: 0.36 }),
              tag: 'campfire-heal',
            });
            ctx?.playSfx?.('heal', { wx: player.wx, combo: 0 });
          }
        }
      } else {
        campfireHealTimer = Math.min(campfireHealTimer, 0.25);
      }

      // Update 360-degree cursor/keyboard aim vector
      const move = input?.getMoveVector?.() || { moveX: 0, moveZ: 0 };
      const moveMag = Math.hypot(move.moveX, move.moveZ);
      const rawAim = input?.getAimWorld?.();
      const aimIsActive =
        rawAim &&
        Number.isFinite(rawAim.wx) &&
        Number.isFinite(rawAim.wz) &&
        (input?.isAimActive ? input.isAimActive() : true);
      if (aimIsActive) {
        player.aimWorld = { wx: rawAim.wx, wz: rawAim.wz };
        player.aimCursor = {
          wx: rawAim.wx,
          wz: rawAim.wz,
          color:
            id === 'mage'
              ? '#66ecff'
              : id === 'ranger'
              ? '#5cff96'
              : id === 'necromancer'
              ? '#b678ff'
              : id === 'cleric'
              ? '#ffe57a'
              : id === 'paladin'
              ? '#ffe57a'
              : '#ffd84a',
        };
        const adx = rawAim.wx - player.wx;
        const adz = rawAim.wz - player.wz;
        const dist = Math.hypot(adx, adz);
        if (dist > 6) {
          player.aimDirX = adx / dist;
          player.aimDirZ = adz / dist;
          player.aimAngle = Math.atan2(adz * zScale, adx);
        }
      } else {
        player.aimWorld = null;
        player.aimCursor = null;
        if (moveMag > 0.05) {
          player.aimDirX = move.moveX / moveMag;
          player.aimDirZ = move.moveZ / moveMag;
          player.aimAngle = Math.atan2(player.aimDirZ * zScale, player.aimDirX);
        }
      }

      // Update ghosts
      for (let i = player.ghosts.length - 1; i >= 0; i--) {
        const g = player.ghosts[i];
        g.life -= dt;
        g.alpha = Math.max(0, (g.life / g.maxLife) * 0.55);
        if (g.life <= 0) player.ghosts.splice(i, 1);
      }

      // Update attached FX
      for (let i = player.fxList.length - 1; i >= 0; i--) {
        const entry = player.fxList[i];
        entry.fx.update(dt);
        if (entry.fx.done?.()) {
          player.fxList.splice(i, 1);
        }
      }

      if (player.hp <= 0) {
        player.defending = false;
        player.action = null;
        player.wy = 0;
        player.alpha = 0.45;
        player.animMode = 'idle';
        const deadYaw = snapYaw(player.yaw ?? 0);
        player.yaw = deadYaw;
        player.face = Math.cos(deadYaw) >= -0.05 ? 1 : -1;
        player.pose = { ...STAND, face: 1, yaw: deadYaw, crouch: 9, lean: -7, hy: 3 };
        return;
      }

      // Held defend state synchronization
      const defHeld = Boolean(input?.isDefendHeld?.());
      if (
        defHeld &&
        !player.defending &&
        player.blinkHideTimer <= 0 &&
        (!player.action || player.action.kind === 'atk')
      ) {
        // Enter guard/ward stance smoothly without re-triggering Mage Blink
        if (id === 'mage') {
          player.action = null;
          player.defending = true;
          if (!player.fxList.some((e) => e.tag === 'ward-aura')) {
            startPlayerAction(player, 'def', { getMoveVector: () => ({ moveX: 0, moveZ: 0 }) }, ctx);
          }
        } else {
          startPlayerAction(player, 'def', input, ctx);
        }
      } else if (!defHeld && player.defending) {
        stopPlayerDefense(player);
      }

      // Update active attack/skill
      let actionPose = null;
      if (player.action) {
        actionPose = updatePlayerAction(player, dt, ctx);
      } else {
        player.wy = 0;
      }

      // Movement (allowed when idle, defending, or recovering)
      const lockedByAction = Boolean(player.action && player.action.elapsed < player.action.cancelAt);
      const canMove = !lockedByAction && player.hurtTimer <= 0;

      // Twin-stick 24-angle smooth yaw tracking (cursor aim always overrides movement heading)
      if (!player.action) {
        let targetYaw = null;
        if (aimIsActive) {
          targetYaw = player.aimAngle;
        } else if (canMove && moveMag > 0.05) {
          targetYaw = Math.atan2((move.moveZ / moveMag) * zScale, move.moveX / moveMag);
        }
        if (targetYaw !== null && Number.isFinite(targetYaw)) {
          const curRaw =
            Number.isFinite(player._rawYaw) &&
            Math.abs(normalizeYaw(player._rawYaw - (player.yaw ?? 0))) <= 0.32
              ? player._rawYaw
              : (player.yaw ?? 0);
          player._rawYaw = turnTowardYaw(curRaw, targetYaw, 18 * dt);
          player.yaw = snapYaw(player._rawYaw);
        } else {
          player.yaw = snapYaw(player.yaw ?? 0);
        }
      } else {
        player.yaw = snapYaw(player.yaw ?? 0);
      }
      player.face = Math.cos(player.yaw) >= -0.05 ? 1 : -1;

      if (canMove && moveMag > 0.05) {
        const sprintActive = Boolean(player.sprinting && !player.defending && !player.action);
        const speedMult = player.defending ? 0.48 : sprintActive ? 1.25 : 1.0;
        const stepX = move.moveX * player.speed * speedMult * dt;
        const stepZ = move.moveZ * player.speed * speedMult * zMoveFactor * dt;
        player.wx += stepX;
        player.wz += stepZ;
        const mvX = move.moveX / moveMag;
        const mvZ = move.moveZ / moveMag;
        const moveDot = mvX * Math.cos(player.yaw) + mvZ * Math.sin(player.yaw);
        const walkRate = player.defending ? 0.65 : sprintActive ? 1.22 : 1.0;
        walkClock += (moveDot < -0.25 ? -0.85 : 1.0) * dt * walkRate;
        if (player.wy <= 0) {
          stepTimer -= dt;
          if (stepTimer <= 0) {
            stepTimer = player.defending ? 0.44 : sprintActive ? 0.27 : 0.32;
            ctx?.playSfx?.('step', { wx: player.wx, combo: 0 });
          }
        }
      } else {
        stepTimer = Math.min(stepTimer, 0.08);
      }

      // Apply external knockback velocity
      if (Math.abs(player.vx) > 0.5 || Math.abs(player.vz) > 0.5) {
        player.wx += player.vx * dt;
        player.wz += player.vz * dt;
        const decay = Math.exp(-10 * dt);
        player.vx *= decay;
        player.vz *= decay;
      } else {
        player.vx = 0;
        player.vz = 0;
      }

      // Clamp to arena & pillars
      const clamped = clampPosSafe(player.wx, player.wz, player.radius, ctx);
      player.wx = clamped.wx;
      player.wz = clamped.wz;

      // Update Class Companion
      updatePlayerCompanion(player, dt, ctx);

      // Resolve pose (all poses carry face: 1, yaw: 24-angle snapped)
      const poseYaw = snapYaw(player.yaw ?? 0);
      if (actionPose) {
        player.pose = Number.isFinite(actionPose.yaw)
          ? { ...actionPose, face: 1, yaw: snapYaw(actionPose.yaw) }
          : { ...actionPose, face: 1, yaw: poseYaw };
        player.animMode = player.action?.kind === 'atk' ? 'attack' : 'cast';
      } else if (player.hurtTimer > 0) {
        const hp = poseAt(HURT_POSE_TRACK, Math.min(0.36, hurtElapsed));
        player.pose = { ...hp, weapon: undefined, x: 0, y: 0, face: 1, yaw: poseYaw };
        player.animMode = 'idle';
      } else if (player.defending) {
        player.pose = { ...DEFENSE_POSES[id], weapon: undefined, face: 1, yaw: poseYaw };
        player.animMode = 'guard';
      } else if (canMove && moveMag > 0.05) {
        player.pose = { ...computeWalkPose(id, walkClock, 1, player.weaponStance), face: 1, yaw: poseYaw };
        player.animMode = 'walk';
      } else {
        player.pose = { ...computeIdlePose(id, animClock, 1, player.weaponStance), face: 1, yaw: poseYaw };
        player.animMode = 'idle';
      }

      // Visibility & hit flash skin
      if (player.blinkHideTimer > 0) {
        player.alpha = 0;
      } else if (player.invulnTimer > 0 && player.hurtTimer <= 0 && !player.action) {
        player.alpha = Math.floor(animClock * 20) % 2 === 0 ? 0.6 : 1;
      } else {
        player.alpha = 1;
      }

      if (player.flashTimer > 0) {
        player.skin = 'flash';
        player.skinAlpha = 0.85;
      } else {
        player.skin = null;
        player.skinAlpha = 0;
      }
    },

    takeDamage(dmg, fromWx, fromWz, ctx, attacker = null) {
      if (player.hp <= 0 || player.invulnTimer > 0) return false;

      const armorMit = clamp(player.armorMitigation || 0, 0, 0.72);

      const defRes = resolvePlayerDefense(player, dmg, fromWx, fromWz, attacker, ctx);
      if (defRes.handled) {
        if (defRes.damage > 0) {
          const reducedDefDmg = Math.max(1, Math.round(defRes.damage * (1 - armorMit * 0.5)));
          player.hp = Math.max(0, player.hp - reducedDefDmg);
          const dir = player.wx >= fromWx ? 1 : -1;
          player.vx += dir * 65;
          player.invulnTimer = 0.25;
        }
        return defRes.damage > 0;
      }

      const finalDmg = Math.max(1, Math.round(dmg * (1 - armorMit)));
      player.hp = Math.max(0, player.hp - finalDmg);
      player.hurtTimer = 0.24;
      hurtElapsed = 0;
      player.flashTimer = 0.1;
      player.invulnTimer = 0.58;
      player.combo = 0;
      player.comboTimer = 0;

      // Cancel grounded non-leap attack when staggered
      if (player.action && player.action.id !== 'ground-pound') {
        player.action = null;
      }

      const dx = player.wx - fromWx;
      const dz = player.wz - fromWz;
      const d = Math.hypot(dx, dz) || 1;
      player.vx += (dx / d) * 135;
      player.vz += (dz / d) * 55;

      const side = fromWx <= player.wx ? -1 : 1;
      const actorDesc = buildActorFromPose(player.pose, player.paletteMap);
      player.fxList.push({ fx: createFx(hitFlashMod, { x: 0, y: 0, side, actor: actorDesc, light: 0.36 }) });

      spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, '#ff6b6b');
      ctx?.playSfx?.('hurt', { wx: player.wx, combo: 0 });
      ctx?.addHitstop?.(0.055);
      ctx?.addShake?.(1.4, 0.16);
      return true;
    },

    revive() {
      player.hp = player.maxHp;
      player.resource = player.maxResource;
      player.wy = 0;
      player.vx = 0;
      player.vz = 0;
      player.action = null;
      player.defending = false;
      setPlayerSprint(player, false, null);
      player.hurtTimer = 0;
      player.flashTimer = 0;
      player.blinkHideTimer = 0;
      player.invulnTimer = 1.6;
      player.lastAttackAge = 99;
      player.alpha = 1;
      if (player.companion) {
        player.companion.wx = player.wx - 20;
        player.companion.wz = player.wz - 12;
      }
    },

    getHudSnapshot() {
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
    },
  };

  player.recomputeStats();
  return player;
}
