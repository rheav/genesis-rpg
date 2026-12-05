// updateState sections for the hud-top-left region: vitals, gold/cores/upgrades pills, quest tracker + compass,
// defense badge, and the stance button. createHUD's updateState calls them in the original order.
import { setText, setAttr } from '../../dom-set.js';
import { clamp, formatHpInt } from '../format.js';
import { computeQuestCompassArrow } from '../hudMarkup.js';
import { formatQuestReward } from '../npcMarkup.js';

// Level, HP/resource/XP bars, gold, cores and upgrades pills. Returns the resource label of this frame.
export function updateVitals(dom, cache, snapshot, activeHeroMeta, rawCores) {
  if (dom.heroLevel) {
    const lvl = Math.max(1, Math.round(Number(snapshot.level) || 1));
    const lvlText = `LVL ${lvl}`;
    if (dom.heroLevel.textContent !== lvlText) dom.heroLevel.textContent = lvlText;
  }

  const maxHp = Math.max(1, Number(snapshot.maxHp) || activeHeroMeta.maxHp || 1);
  const hp = clamp(Number(snapshot.hp) || 0, 0, maxHp);
  const hpPct = (hp / maxHp) * 100;
  if (dom.hpFill) dom.hpFill.style.width = `${hpPct.toFixed(1)}%`;
  setText(dom.hpText, `${formatHpInt(hp)} / ${Math.round(maxHp)}`);
  if (dom.hpRow) dom.hpRow.classList.toggle('is-low-hp', hp > 0 && hp / maxHp <= 0.25);
  setAttr(dom.hpTrack, 'aria-valuemax', String(Math.round(maxHp)));
  setAttr(dom.hpTrack, 'aria-valuenow', String(formatHpInt(hp)));

  const resourceLabel = snapshot.resourceLabel
    ? String(snapshot.resourceLabel).toUpperCase()
    : cache.resourceLabel;
  if (resourceLabel !== cache.resourceLabel) {
    cache.resourceLabel = resourceLabel;
    setText(dom.resourceLabel, resourceLabel);
  }

  const maxRes = Math.max(1, Number(snapshot.maxResource) || activeHeroMeta.maxResource || 1);
  const res = clamp(Number(snapshot.resource) || 0, 0, maxRes);
  const resPct = (res / maxRes) * 100;
  if (dom.resourceFill) dom.resourceFill.style.width = `${resPct.toFixed(1)}%`;
  setText(dom.resourceText, `${Math.round(res)} / ${Math.round(maxRes)}`);
  setAttr(dom.resourceTrack, 'aria-valuemax', String(Math.round(maxRes)));
  setAttr(dom.resourceTrack, 'aria-valuenow', String(Math.round(res)));

  const xpToNext = Math.max(1, Number(snapshot.xpToNext ?? snapshot.maxXp) || 80);
  const xp = clamp(Number(snapshot.xp) || 0, 0, xpToNext);
  const xpPct = (xp / xpToNext) * 100;
  if (dom.xpFill) dom.xpFill.style.width = `${xpPct.toFixed(1)}%`;
  setText(dom.xpText, `${Math.floor(xp)} / ${Math.round(xpToNext)}`);
  setAttr(dom.xpTrack, 'aria-valuemax', String(Math.round(xpToNext)));
  setAttr(dom.xpTrack, 'aria-valuenow', String(Math.floor(xp)));

  if (dom.goldValue) {
    const goldText = String(Math.max(0, Math.round(Number(snapshot.gold) || 0)));
    if (dom.goldValue.textContent !== goldText) dom.goldValue.textContent = goldText;
  }

  if (dom.coresPill && dom.coresValue && rawCores !== undefined) {
    const coresNum = Math.max(0, Math.round(Number(rawCores) || 0));
    dom.coresPill.classList.toggle('is-hidden', false);
    const coresText = String(coresNum);
    if (dom.coresValue.textContent !== coresText) dom.coresValue.textContent = coresText;
  }

  if (dom.upgradesPill && dom.upgradesCount) {
    const upgList = Array.isArray(snapshot.upgrades) ? snapshot.upgrades : null;
    const upgCount = upgList ? upgList.length : Math.max(0, Math.round(Number(snapshot.upgradeCount) || 0));
    dom.upgradesPill.classList.toggle('is-hidden', upgCount <= 0);
    if (upgCount > 0) {
      const upgKey = upgList
        ? upgList.map((u) => (typeof u === 'string' ? u : u?.name || u?.title || u?.id || '')).join(', ')
        : `${upgCount} active`;
      if (upgKey !== cache.upgradesKey) {
        cache.upgradesKey = upgKey;
        setText(dom.upgradesCount, String(upgCount));
        dom.upgradesPill.title = `Active Upgrades: ${upgKey}`;
      }
    }
  }

  return resourceLabel;
}

// Quest tracker and compass. Returns the next minimap guide (the createHUD let latestMinimapGuide).
export function updateQuestTracker(dom, snapshot, latestMinimapGuide) {
  const qGuide = snapshot.questGuide ?? snapshot.minimapGuide ?? null;
  const rawQuest = snapshot.quest ?? snapshot.quests?.active ?? null;
  const px = Number(
    snapshot.playerPos?.wx ??
    snapshot.wx ??
    snapshot.playerWx ??
    snapshot.minimapData?.player?.wx
  );
  const pz = Number(
    snapshot.playerPos?.wz ??
    snapshot.wz ??
    snapshot.playerWz ??
    snapshot.minimapData?.player?.wz
  );
  // In a dungeon the quest's coordinates and directions are overworld ones: main's scene-aware
  // minimapGuide (the exit portal, or nothing) drives the marker and the compass there
  const inDungeon = Boolean(snapshot.minimapData?.inDungeon);
  const sceneGuide = inDungeon ? snapshot.minimapGuide ?? null : null;
  const guideWx = Number(inDungeon ? sceneGuide?.wx : rawQuest?.guideWx ?? qGuide?.wx ?? qGuide?.guideWx);
  const guideWz = Number(inDungeon ? sceneGuide?.wz : rawQuest?.guideWz ?? qGuide?.wz ?? qGuide?.guideWz);
  if (Number.isFinite(guideWx) && Number.isFinite(guideWz)) {
    latestMinimapGuide = {
      wx: guideWx,
      wz: guideWz,
      label: String(sceneGuide?.label || qGuide?.label || rawQuest?.zoneHint || rawQuest?.title || 'Objetivo'),
    };
  } else if (inDungeon || (qGuide === null && !rawQuest)) {
    latestMinimapGuide = null;
  }

  if (dom.questTracker) {
    const q = rawQuest;
    if (q && typeof q === 'object') {
      const prog = Math.max(0, Math.round(Number(q.progress ?? q.current) || 0));
      const target = Math.max(1, Math.round(Number(q.target ?? q.required ?? q.goal) || 1));
      const completed = Boolean(q.completed || q.readyToTurnIn || q.status === 'ready' || prog >= target);
      dom.questTracker.classList.toggle('is-hidden', false);
      setAttr(dom.questTracker, 'aria-hidden', 'false');
      dom.questTracker.classList.toggle('is-complete', completed);
      if (dom.questTag) {
        const tagTxt = completed ? 'ENTREGAR' : 'OBJETIVO';
        if (dom.questTag.textContent !== tagTxt) dom.questTag.textContent = tagTxt;
      }
      if (dom.questProgress) {
        const pText = completed ? `PRONTO (${Math.min(prog, target)}/${target})` : `${Math.min(prog, target)}/${target}`;
        if (dom.questProgress.textContent !== pText) dom.questProgress.textContent = pText;
      }
      if (dom.questTitle) {
        const qTitle = String(q.title || q.name || q.desc || 'Active Quest');
        if (dom.questTitle.textContent !== qTitle) dom.questTitle.textContent = qTitle;
      }
      // in a dungeon only the scene guide (the exit portal) has a meaningful direction
      const hintText = inDungeon ? String(sceneGuide?.label || '') : String(
        q.actionHint ||
          qGuide?.actionHint ||
          q.zoneHint ||
          qGuide?.zoneHint ||
          (completed ? 'Volte a Bastion Haven (Comandante Vane)' : '')
      ).trim();
      const compass = computeQuestCompassArrow(px, pz, guideWx, guideWz);
      if (dom.questGuideRow) {
        const showGuide = Boolean(hintText || compass);
        dom.questGuideRow.classList.toggle('is-hidden', !showGuide);
        if (showGuide) {
          if (dom.questDirArrow) {
            const arrowStr = compass ? compass.arrow : '→';
            if (dom.questDirArrow.textContent !== arrowStr) dom.questDirArrow.textContent = arrowStr;
          }
          if (dom.questGuideHint) {
            const finalHint = hintText || 'Siga o marcador dourado no mapa';
            if (dom.questGuideHint.textContent !== finalHint) dom.questGuideHint.textContent = finalHint;
          }
        }
      }
      if (dom.questReward) {
        const rStr = completed
          ? 'Recompensa: Comandante Vane'
          : formatQuestReward(q) || '';
        if (dom.questReward.textContent !== rStr) dom.questReward.textContent = rStr;
      }
    } else {
      dom.questTracker.classList.toggle('is-hidden', true);
      setAttr(dom.questTracker, 'aria-hidden', 'true');
      dom.questTracker.classList.toggle('is-complete', false);
    }
  }

  return latestMinimapGuide;
}

// Defense badge. Returns isDefending.
export function updateDefenseBadge(dom, snapshot, activeHeroMeta, resourceLabel) {
  const isDefending = Boolean(snapshot.isDefending);
  if (dom.defenseBadge) {
    setText(
      dom.defenseBadge,
      activeHeroMeta.defenseLabel ||
      (resourceLabel === 'MANA'
        ? 'ARCANE WARD'
        : resourceLabel === 'FOCUS'
          ? 'SHADOW EVASION'
          : resourceLabel === 'FAITH'
            ? 'SACRED AEGIS'
            : resourceLabel === 'SOUL'
              ? 'SOUL WARD'
              : resourceLabel === 'GRACE'
                ? 'SERAPHIC WARD'
                : 'SHIELD GUARD')
    );
    dom.defenseBadge.classList.toggle('is-active', isDefending);
    dom.defenseBadge.classList.toggle('is-idle', !isDefending);
    setAttr(dom.defenseBadge, 'aria-hidden', isDefending ? 'false' : 'true');
  }

  return isDefending;
}

// Stance button (createHUD keeps syncStanceButton(heroId, rawStance) as a wrapper).
export function renderStanceButton(dom, cache, heroId, rawStance) {
  if (!dom.btnStance) return;
  const hId = String(heroId || cache.heroId || 'knight').toLowerCase();
  const stanceVal = rawStance != null ? String(rawStance).toLowerCase() : '';
  const isStanceHero =
    hId === 'paladin' || hId === 'necromancer' || hId === 'cleric' || Boolean(stanceVal);

  dom.btnStance.classList.toggle('is-hidden', !isStanceHero);
  setAttr(dom.btnStance, 'aria-hidden', isStanceHero ? 'false' : 'true');
  if (!isStanceHero) return;

  let labelText = stanceVal ? stanceVal.toUpperCase().replace(/_/g, '+') : 'STANCE';
  let isAlt = false;
  let tooltip = 'Swap Weapon Stance (X)';
  let canonicalStance = stanceVal || 'default';

  if (hId === 'paladin') {
    isAlt = stanceVal === 'sword_shield' || stanceVal === 'sword-shield' || stanceVal === 'shield';
    canonicalStance = isAlt ? 'sword_shield' : 'hammer';
    labelText = isAlt ? 'SWORD+SHIELD' : '2H HAMMER';
    tooltip = isAlt
      ? 'Sword+Shield Stance (+15% Atk Spd, +12% Move, +15% Mitigation) · [X] 2H Hammer'
      : '2H Celestial Hammer Stance (+18% Melee Dmg, +30% Posture) · [X] Sword+Shield';
  } else if (hId === 'necromancer') {
    isAlt = stanceVal === 'staff';
    canonicalStance = isAlt ? 'staff' : 'scythe';
    labelText = isAlt ? 'STAFF+ORB' : '2H SCYTHE';
    tooltip = isAlt
      ? 'Ossuary Staff + Phylactery (+15% Bolt Speed, +2s Curse) · [X] 2H Scythe'
      : '2H Bone Scythe (+15% Soul Harvest Reach & Detonation) · [X] Staff+Orb';
  } else if (hId === 'cleric') {
    isAlt = stanceVal === 'censer';
    canonicalStance = isAlt ? 'censer' : 'holy_bow';
    labelText = isAlt ? 'SUN CENSER' : 'HOLY BOW';
    tooltip = isAlt
      ? 'Solar Sun-Censer + Chalice (+20% Sanctuary Heal) · [X] Holy Bow'
      : 'Hard-Light Holy Bow (+15% Solar Piercer Dmg & Fast Arrows) · [X] Sun Censer';
  }

  dom.btnStance.classList.remove(
    'stance-paladin',
    'stance-necromancer',
    'stance-cleric',
    'is-primary-stance',
    'is-alt-stance',
    'is-hammer',
    'is-sword-shield'
  );
  if (hId === 'paladin' || hId === 'necromancer' || hId === 'cleric') {
    dom.btnStance.classList.add(`stance-${hId}`);
  }
  dom.btnStance.classList.add(isAlt ? 'is-alt-stance' : 'is-primary-stance');
  if (hId === 'paladin') {
    dom.btnStance.classList.add(isAlt ? 'is-sword-shield' : 'is-hammer');
  }
  dom.btnStance.dataset.stance = canonicalStance;
  dom.btnStance.setAttribute('aria-pressed', isAlt ? 'true' : 'false');
  if (dom.btnStance.title !== tooltip) {
    dom.btnStance.title = tooltip;
  }
  if (dom.stanceLabel && dom.stanceLabel.textContent !== labelText) {
    dom.stanceLabel.textContent = labelText;
  }
}
