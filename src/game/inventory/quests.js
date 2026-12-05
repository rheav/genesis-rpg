import { grantPlayerXp } from '../upgrades.js';
import { VANE_COORDS, QUEST_CHAIN } from '../../data/questChain.js';
import { createItemFromTemplate, wouldAutoSalvage, giveItemToPlayer } from './gearItems.js';

// ================= QUEST CHAIN (Comandante Vane) =================

function resolveQuestGuideFields(def, status, clearedDungeons = null, level = null) {
  if (!def) {
    return {
      guideWx: VANE_COORDS.wx,
      guideWz: VANE_COORDS.wz,
      zoneHint: 'Bastion Haven',
      actionHint: 'Explore o mundo',
    };
  }
  if (status === 'ready') {
    return {
      guideWx: VANE_COORDS.wx,
      guideWz: VANE_COORDS.wz,
      zoneHint: 'Bastion Haven · Cidade Segura',
      actionHint: 'Retorne ao Comandante Vane [E] para resgatar!',
    };
  }
  // Under-level heroes are sent to train in the previous quest's zone first
  const prevDef = QUEST_CHAIN[QUEST_CHAIN.indexOf(def) - 1];
  if (def.minLevel && Number.isFinite(level) && level < def.minLevel && prevDef) {
    return {
      guideWx: prevDef.guideWx,
      guideWz: prevDef.guideWz,
      zoneHint: prevDef.zoneHint,
      actionHint: `Treine em ${prevDef.zoneHint.split(' · ')[0]} até o Nv. ${def.minLevel} (você: Nv. ${level})`,
    };
  }
  if (def.id === 'conqueror' && Array.isArray(clearedDungeons)) {
    if (!clearedDungeons.includes('crypt_courtyard')) {
      return {
        guideWx: 420,
        guideWz: 440,
        zoneHint: 'Ashen Outpost → Cripta',
        actionHint: 'Entre no Portal da Cripta (Noroeste)',
      };
    }
    if (!clearedDungeons.includes('frozen_catacombs')) {
      return {
        guideWx: 2580,
        guideWz: 400,
        zoneHint: 'Frostwatch Ridge · Nv. 9–12',
        actionHint: 'Siga para Catacumbas Congeladas (Nordeste)',
      };
    }
    if (!clearedDungeons.includes('storm_sanctum')) {
      return {
        guideWx: 1536,
        guideWz: 385,
        zoneHint: 'Storm Citadel · Nv. 13–16',
        actionHint: 'Entre no Santuário da Tempestade (Norte-Centro)',
      };
    }
  }
  return {
    guideWx: def.guideWx ?? VANE_COORDS.wx,
    guideWz: def.guideWz ?? VANE_COORDS.wz,
    zoneHint: def.zoneHint || 'Bastion Haven',
    actionHint: def.actionHint || def.desc,
  };
}

function makeActiveQuestFromDef(def, status = 'active', progress = 0, clearedDungeons = null) {
  if (!def) return null;
  const clampedProg = Math.min(def.target, Math.max(0, Math.floor(progress || 0)));
  const resolvedStatus = clampedProg >= def.target ? 'ready' : status;
  const guide = resolveQuestGuideFields(def, resolvedStatus, clearedDungeons);
  return {
    id: def.id,
    title: def.title,
    desc: def.desc,
    target: def.target,
    progress: clampedProg,
    status: resolvedStatus,
    completed: resolvedStatus === 'ready',
    rewardGold: def.rewardGold,
    rewardXp: def.rewardXp,
    rewardTemplateId: def.rewardTemplateId,
    rewardHint: def.rewardHint,
    ...guide,
  };
}

export function createQuestState() {
  return {
    index: 0,
    completedIds: [],
    allCompleted: false,
    active: makeActiveQuestFromDef(QUEST_CHAIN[0], 'active', 0),
  };
}

export function normalizeQuestState(raw) {
  if (!raw || typeof raw !== 'object') return createQuestState();
  const completedIds = Array.isArray(raw.completedIds) ? [...raw.completedIds] : [];
  let idx = Number.isFinite(raw.index) ? Math.max(0, Math.floor(raw.index)) : completedIds.length;
  if (idx >= QUEST_CHAIN.length || raw.allCompleted) {
    return {
      index: QUEST_CHAIN.length,
      completedIds,
      allCompleted: true,
      active: null,
    };
  }
  const def = QUEST_CHAIN[idx];
  const rawActive = raw.active && raw.active.id === def.id ? raw.active : null;
  const status = rawActive?.status === 'available' ? 'available' : 'active';
  const progress = rawActive?.progress ?? 0;
  return {
    index: idx,
    completedIds,
    allCompleted: false,
    active: makeActiveQuestFromDef(def, status, progress),
  };
}

export function getQuestSnapshot(quests, clearedDungeons = null, level = null) {
  const source = quests?.quests && typeof quests.quests === 'object' ? quests.quests : quests;
  const qState = source?.active !== undefined ? source : createQuestState();
  const def = qState.active
    ? QUEST_CHAIN.find((d) => d.id === qState.active.id) || QUEST_CHAIN[qState.index]
    : null;
  const guide = qState.active
    ? resolveQuestGuideFields(def, qState.active.status, clearedDungeons, level)
    : {
        guideWx: 1592,
        guideWz: 448,
        zoneHint: 'Storm Citadel',
        actionHint: 'Explore novos biomas ou desafie o Boss Rush!',
      };
  const enrichedActive = qState.active
    ? { ...qState.active, ...guide }
    : null;
  return {
    index: qState.index,
    totalQuests: QUEST_CHAIN.length,
    completedIds: [...(qState.completedIds || [])],
    allCompleted: Boolean(qState.allCompleted),
    active: enrichedActive,
    ...guide,
  };
}

export function acceptQuest(player, ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  if (!player.quests) player.quests = createQuestState();
  const q = player.quests.active;
  if (!q) return { ok: false, reason: 'all_completed' };
  if (q.status === 'available') {
    q.status = q.progress >= q.target ? 'ready' : 'active';
  }
  ctx?.playSfx?.('ui', { wx: player.wx });
  return { ok: true, quest: { ...q } };
}

/**
 * Advance the player's active quest on world/combat events.
 * Accepts both `(event, payload, ctx)` and `(player, event, payload, ctx)`.
 */
export function advanceQuests(arg1, arg2, arg3, arg4) {
  let player = null;
  let event = arg1;
  let payload = arg2;
  let ctx = arg3;
  if (arg1 && typeof arg1 === 'object' && typeof arg2 === 'string') {
    player = arg1;
    event = arg2;
    payload = arg3 || {};
    ctx = arg4 || {};
  } else {
    payload = arg2 || {};
    ctx = arg3 || {};
    player = payload.player || ctx.player || null;
  }

  if (!player) return null;
  if (!player.quests) player.quests = createQuestState();
  const q = player.quests.active;
  if (!q || q.status === 'ready' || player.quests.allCompleted) return q || null;

  let nextProgress = q.progress;
  const ev = String(event || '').toLowerCase();

  if (q.id === 'outskirts' && (ev === 'kill' || ev === 'kill_overworld')) {
    const isDummy = Boolean(payload.isDummy || payload.kind === 'dummy');
    const isOverworld =
      payload.isOverworld === true ||
      payload.sceneId === 'overworld' ||
      (!payload.sceneId && !payload.isDungeon);
    if (!isDummy && isOverworld) {
      nextProgress = Math.min(q.target, q.progress + (payload.amount || 1));
    }
  } else if (q.id === 'crystal_cores' && (ev === 'core_pickup' || ev === 'crystal_core' || ev === 'pickup_core')) {
    nextProgress = Math.min(q.target, q.progress + (payload.amount || 1));
  } else if (q.id === 'warden' && (ev === 'kill' || ev === 'boss_kill' || ev === 'kill_warden' || ev === 'dungeon_clear')) {
    const isWarden =
      payload.bossId === 'warden' ||
      payload.bossType === 'warden' ||
      payload.dungeonId === 'crypt_courtyard' ||
      /warden/i.test(String(payload.name || ''));
    if (isWarden || ev === 'kill_warden') {
      nextProgress = q.target;
    }
  } else if (q.id === 'conqueror' && (ev === 'dungeon_clear' || ev === 'clear_dungeons' || ev === 'scene_sync')) {
    const clearedList = Array.isArray(payload.clearedDungeons)
      ? payload.clearedDungeons
      : Array.isArray(ctx?.clearedDungeons)
      ? ctx.clearedDungeons
      : null;
    if (clearedList) {
      nextProgress = Math.min(q.target, clearedList.length);
    } else if (ev === 'dungeon_clear' || ev === 'clear_dungeons') {
      nextProgress = Math.min(q.target, q.progress + 1);
    }
  }

  if (nextProgress !== q.progress) {
    q.progress = nextProgress;
    const def = QUEST_CHAIN[player.quests.index] || QUEST_CHAIN.find((d) => d.id === q.id);
    if (q.progress >= q.target) {
      q.status = 'ready';
      q.completed = true;
      Object.assign(q, resolveQuestGuideFields(def, 'ready', payload.clearedDungeons || ctx?.clearedDungeons));
      ctx?.playSfx?.('quest', { wx: player.wx });
      ctx?.showBanner?.(`Missão Concluída: ${q.title}! Volte ao Comandante Vane`, 2200);
    } else if (def?.id === 'conqueror') {
      Object.assign(q, resolveQuestGuideFields(def, q.status, payload.clearedDungeons || ctx?.clearedDungeons));
    }
  }
  return { ...q };
}

export function claimQuest(player, ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  if (!player.quests) player.quests = createQuestState();
  const q = player.quests.active;
  if (!q) return { ok: false, reason: 'all_completed' };
  if (q.status !== 'ready' && q.progress < q.target) {
    return { ok: false, reason: 'incomplete', quest: { ...q } };
  }

  const def = QUEST_CHAIN[player.quests.index] || QUEST_CHAIN.find((d) => d.id === q.id);
  const gold = q.rewardGold ?? def?.rewardGold ?? 100;
  const xp = q.rewardXp ?? def?.rewardXp ?? 120;
  const tplId = q.rewardTemplateId ?? def?.rewardTemplateId ?? 'wardens_edge';

  const rewardItem = createItemFromTemplate(tplId);
  if (wouldAutoSalvage(player, rewardItem)) {
    ctx?.showBanner?.('Mochila cheia: libere 1 espaço para receber a recompensa', 1800);
    return { ok: false, reason: 'backpack_full', quest: { ...q } };
  }
  player.gold = (player.gold || 0) + gold;
  const itemRes = giveItemToPlayer(player, rewardItem, ctx);

  if (typeof player.gainXp === 'function') {
    player.gainXp(xp, ctx);
  } else {
    grantPlayerXp(player, xp, ctx);
  }

  player.quests.completedIds.push(q.id);
  player.quests.index += 1;

  if (player.quests.index >= QUEST_CHAIN.length) {
    player.quests.active = null;
    player.quests.allCompleted = true;
  } else {
    const nextDef = QUEST_CHAIN[player.quests.index];
    player.quests.active = makeActiveQuestFromDef(nextDef, 'active', 0);
    // Retroactively check if player already cleared Crypt or multiple Dungeons!
    const clearedList = ctx?.clearedDungeons || ctx?.sceneManager?.clearedDungeons;
    if (Array.isArray(clearedList)) {
      if (nextDef.id === 'warden' && clearedList.includes('crypt_courtyard')) {
        advanceQuests(player, 'kill_warden', { bossId: 'warden' }, ctx);
      } else if (nextDef.id === 'conqueror' && clearedList.length > 0) {
        advanceQuests(player, 'clear_dungeons', { clearedDungeons: clearedList }, ctx);
      }
    }
  }

  ctx?.playSfx?.('quest', { wx: player.wx });
  ctx?.showBanner?.(`Quest Claimed: +${gold}g, +${xp} XP & ${rewardItem.name}!`, 2200);

  return {
    ok: true,
    claimedId: q.id,
    goldReward: gold,
    xpReward: xp,
    rewardItem: itemRes.item,
    equipped: itemRes.equipped,
    nextQuest: player.quests.active ? { ...player.quests.active } : null,
    allCompleted: player.quests.allCompleted,
  };
}
