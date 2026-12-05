// updateState sections for the hud-top-center region: zone banner / dungeon metrics, combo badge, boss HUD and
// target panel, env pills. createHUD's updateState calls them in the original order.
import { setText, setAttr } from '../../dom-set.js';
import { clamp, formatHpInt, formatDuration, normalizeClearedCount, TORMENT_NAMES } from '../format.js';
import { renderStatusTagsHtml, resolveDayPhaseFromSnapshot } from '../hudMarkup.js';

// Zone banner, dungeon metrics, kills, zone name and dungeons progress.
export function updateZonePanels(dom, snapshot) {
  const zi = snapshot.zoneInfo && typeof snapshot.zoneInfo === 'object' ? snapshot.zoneInfo : null;
  const isBossRush = Boolean(snapshot.bossRushActive);
  const inOverworld =
    zi && zi.isOverworld !== undefined
      ? Boolean(zi.isOverworld) && !isBossRush
      : !isBossRush && (!snapshot.biomeId || snapshot.biomeId === 'courtyard');

  const zoneTitle = String(zi?.zoneName || snapshot.zoneName || snapshot.biomeName || 'Bastion Haven').trim();
  if (dom.zoneBannerPill) {
    dom.zoneBannerPill.classList.toggle('is-hidden', !inOverworld);
  }
  if (dom.dungeonHudMetrics) {
    dom.dungeonHudMetrics.classList.toggle('is-hidden', inOverworld);
  }

  if (inOverworld) {
    if (dom.zoneBannerName && dom.zoneBannerName.textContent !== zoneTitle) {
      setText(dom.zoneBannerName, zoneTitle);
    }
    if (dom.zoneLevelBadge) {
      const isSafe = Boolean(
        zi?.safeZone ?? (!zi?.levelRange && zoneTitle.toLowerCase().includes('bastion'))
      );
      const levelText = isSafe ? 'Cidade Segura' : String(zi?.levelRange || 'Nv. 1–4');
      if (dom.zoneLevelBadge.textContent !== levelText) {
        setText(dom.zoneLevelBadge, levelText);
      }
      dom.zoneLevelBadge.classList.toggle('is-safe', isSafe);
      dom.zoneLevelBadge.classList.toggle('is-danger', !isSafe);
    }
  } else {
    if (dom.biomeWrap && dom.biomeValue) {
      const prefixLabel = isBossRush ? 'Boss Rush' : (zi?.zoneName || snapshot.zoneName || 'Dungeon');
      dom.biomeWrap.classList.toggle('is-hidden', false);
      if (dom.biomeValue.textContent !== prefixLabel) {
        setText(dom.biomeValue, prefixLabel);
      }
    }
    if (dom.dungeonRoomLabel) {
      const rLabel = isBossRush ? 'Onda' : 'Sala';
      if (dom.dungeonRoomLabel.textContent !== rLabel) {
        setText(dom.dungeonRoomLabel, rLabel);
      }
    }
    const roomNum = zi?.waveLabel ?? snapshot.bossRushWave ?? snapshot.wave ?? 1;
    if (dom.waveValue) {
      const roomStr = String(roomNum);
      if (dom.waveValue.textContent !== roomStr) dom.waveValue.textContent = roomStr;
    }
    const remaining = zi?.enemyCount ?? snapshot.aliveEnemies ?? 0;
    if (dom.aliveWrap && dom.aliveValue) {
      dom.aliveWrap.classList.toggle('is-hidden', false);
      if (dom.aliveLabel && dom.aliveLabel.textContent !== 'Restantes') {
        setText(dom.aliveLabel, 'Restantes');
      }
      const remStr = String(Math.max(0, Math.round(Number(remaining) || 0)));
      if (dom.aliveValue.textContent !== remStr) dom.aliveValue.textContent = remStr;
    }
    if (dom.killsWrap) {
      dom.killsWrap.classList.toggle('is-hidden', true);
    }
    if (dom.timeWrap && dom.runTimeValue) {
      const showTime = isBossRush && typeof snapshot.bossRushTimeSec === 'number';
      dom.timeWrap.classList.toggle('is-hidden', !showTime);
      if (showTime) {
        const formatted = formatDuration(snapshot.bossRushTimeSec, false);
        if (dom.runTimeValue.textContent !== formatted) dom.runTimeValue.textContent = formatted;
      }
    }
  }
  if (dom.killsValue && snapshot.kills != null) {
    setText(dom.killsValue, String(snapshot.kills));
  }

  if (dom.zoneName) {
    const zName = String(zi?.zoneName || snapshot.zoneName || snapshot.biomeName || 'Overworld').trim();
    if (dom.zoneName.textContent !== zName) {
      setText(dom.zoneName, zName);
    }
  }

  if (dom.dungeonsProgress) {
    const cleared = normalizeClearedCount(snapshot.dungeonsCleared);
    const total = Math.max(1, Number(snapshot.totalDungeons) || 3);
    const dgText = `DUNGEONS ${cleared}/${total}`;
    if (dom.dungeonsProgress.textContent !== dgText) {
      setText(dom.dungeonsProgress, dgText);
    }
  }
}

// Combo badge. Returns the next combo pop timer (the createHUD let comboPopTimer).
export function updateCombo(dom, cache, snapshot, comboPopTimer) {
  const combo = Math.max(0, Math.round(Number(snapshot.combo) || 0));
  if (dom.comboBadge) {
    if (combo > 0) {
      dom.comboBadge.classList.toggle('is-hidden', false);
      setText(dom.comboBadge, `x${combo} COMBO`);
      dom.comboBadge.classList.toggle('is-hot', combo >= 5 && combo < 10);
      dom.comboBadge.classList.toggle('is-blazing', combo >= 10);
      if (combo > cache.combo) {
        dom.comboBadge.classList.remove('is-pop');
        void dom.comboBadge.offsetWidth;
        dom.comboBadge.classList.add('is-pop');
        clearTimeout(comboPopTimer);
        comboPopTimer = setTimeout(() => {
          dom.comboBadge?.classList.remove('is-pop');
        }, 180);
      }
    } else {
      // toggle() leaves the class attribute alone when nothing changes; add()/remove() always rewrite it
      for (const c of ['is-hidden', 'is-hot', 'is-blazing', 'is-pop']) dom.comboBadge.classList.toggle(c, c === 'is-hidden');
    }
  }
  cache.combo = combo;

  return comboPopTimer;
}

// Boss HUD and target panel (status tags diffed through cache).
export function updateBossAndTarget(dom, cache, snapshot) {
  const boss = snapshot.boss;
  const hasBoss = Boolean(boss && Number(boss.maxHp) > 0);
  if (dom.bossHud) {
    if (hasBoss) {
      dom.bossHud.classList.toggle('is-hidden', false);
      setAttr(dom.bossHud, 'aria-hidden', 'false');
      const bMax = Math.max(1, Number(boss.maxHp) || 1);
      const bHp = clamp(Number(boss.hp) || 0, 0, bMax);
      const bPct = (bHp / bMax) * 100;

      setText(dom.bossName, boss.name || 'Guardian');
      if (dom.bossTitle) {
        const bTitle = boss.title ? String(boss.title).trim() : '';
        dom.bossTitle.classList.toggle('is-hidden', !bTitle);
        if (bTitle) dom.bossTitle.textContent = bTitle;
      }
      setText(dom.bossHpText, `${formatHpInt(bHp)} / ${Math.round(bMax)}`);
      if (dom.bossHpFill) dom.bossHpFill.style.width = `${bPct.toFixed(1)}%`;

      const rawStatuses = Array.isArray(boss.statuses)
        ? boss.statuses.map((s) => String(s).trim()).filter(Boolean)
        : [];
      const hasEnragedTag = rawStatuses.some((s) => s.toUpperCase() === 'ENRAGED');
      const hasStaggeredTag = rawStatuses.some((s) => s.toUpperCase() === 'STAGGERED');
      const isEnraged = Boolean(boss.enraged) || hasEnragedTag;
      const isStaggered = Boolean(boss.staggered) || hasStaggeredTag;
      dom.bossHud.classList.toggle('is-enraged', isEnraged);
      dom.bossHud.classList.toggle('is-staggered', isStaggered);
      if (dom.bossEnragedBadge) dom.bossEnragedBadge.classList.toggle('is-hidden', !isEnraged);
      if (dom.bossStaggeredBadge) dom.bossStaggeredBadge.classList.toggle('is-hidden', !isStaggered);

      if (dom.bossPostureWrap && dom.bossPostureFill) {
        const pMax = Number(boss.maxPosture) || 0;
        dom.bossPostureWrap.classList.toggle('is-hidden', pMax <= 0);
        if (pMax > 0) {
          const pCur = clamp(Number(boss.posture) || 0, 0, pMax);
          const pPct = (pCur / pMax) * 100;
          dom.bossPostureFill.style.width = `${pPct.toFixed(1)}%`;
          if (dom.bossPostureText) {
            setText(dom.bossPostureText, isStaggered ? 'STAGGERED' : `POSTURE ${Math.round(pCur)}/${Math.round(pMax)}`);
          }
        }
      }

      if (dom.bossStatuses) {
        const bStatuses = rawStatuses.filter((s) => {
          const upper = s.toUpperCase();
          return !(isEnraged && upper === 'ENRAGED') && !(isStaggered && upper === 'STAGGERED');
        });
        const serialized = bStatuses.join('|');
        if (serialized !== cache.bossStatusesKey) {
          cache.bossStatusesKey = serialized;
          dom.bossStatuses.innerHTML = renderStatusTagsHtml(bStatuses);
        }
      }
    } else {
      dom.bossHud.classList.toggle('is-hidden', true);
      setAttr(dom.bossHud, 'aria-hidden', 'true');
    }
  }

  const target = snapshot.targetEnemy;
  const isSameBossTarget =
    hasBoss &&
    target &&
    (Boolean(target.isBoss) ||
      (target.id && boss.id && target.id === boss.id) ||
      String(target.name || '').trim().toLowerCase() === String(boss.name || '').trim().toLowerCase());

  if (dom.targetPanel) {
    if (target && Number(target.maxHp) > 0 && !isSameBossTarget) {
      dom.targetPanel.classList.toggle('is-hidden', false);
      setAttr(dom.targetPanel, 'aria-hidden', 'false');

      const tMax = Math.max(1, Number(target.maxHp) || 1);
      const tHp = clamp(Number(target.hp) || 0, 0, tMax);
      const tPct = (tHp / tMax) * 100;

      setText(dom.targetName, target.name || 'Monster');
      setText(dom.targetHpText, `${formatHpInt(tHp)} / ${Math.round(tMax)}`);
      if (dom.targetHpFill) dom.targetHpFill.style.width = `${tPct.toFixed(1)}%`;

      if (dom.targetKind) {
        const kind = target.kind ? String(target.kind).trim() : '';
        dom.targetKind.classList.toggle('is-hidden', !kind);
        if (kind) {
          setText(dom.targetKind, kind.toUpperCase());
          dom.targetKind.classList.toggle('kind-boss', /boss/i.test(kind));
        }
      }

      if (dom.targetPostureWrap && dom.targetPostureFill) {
        const tpMax = Number(target.maxPosture) || 0;
        dom.targetPostureWrap.classList.toggle('is-hidden', tpMax <= 0);
        if (tpMax > 0) {
          const tpCur = clamp(Number(target.posture) || 0, 0, tpMax);
          dom.targetPostureFill.style.width = `${((tpCur / tpMax) * 100).toFixed(1)}%`;
        }
      }

      if (dom.targetStatuses) {
        const statuses = Array.isArray(target.statuses)
          ? target.statuses.map((s) => String(s).trim()).filter(Boolean)
          : [];
        const serialized = statuses.join('|');
        if (serialized !== cache.targetStatusesKey) {
          cache.targetStatusesKey = serialized;
          dom.targetStatuses.innerHTML = renderStatusTagsHtml(statuses);
        }
      }
    } else {
      dom.targetPanel.classList.toggle('is-hidden', true);
      setAttr(dom.targetPanel, 'aria-hidden', 'true');
    }
  }
}

// Day phase, torment and boss rush pills; syncs the torment/boss rush selectors.
export function updateEnvPills(dom, snapshot, syncTormentAndBossRushUi) {
  const dayPhase = resolveDayPhaseFromSnapshot(snapshot);
  const tormentVal =
    snapshot.tormentLevel != null ? clamp(Math.round(Number(snapshot.tormentLevel) || 0), 0, 3) : null;
  const bossRushSec = snapshot.bossRushTimeSec ?? snapshot.bossRushElapsedSec;
  const bossRushActive = Boolean(snapshot.bossRushActive || bossRushSec != null);

  if (snapshot.tormentLevel != null || snapshot.unlockedTorment != null || snapshot.bossRushUnlocked != null) {
    syncTormentAndBossRushUi({
      tormentLevel: snapshot.tormentLevel,
      unlockedTorment: snapshot.unlockedTorment,
      bossRushUnlocked: snapshot.bossRushUnlocked,
      dungeonsCleared: snapshot.dungeonsCleared,
    });
  }

  if (dom.dayPhasePill) {
    const showDay = Boolean(dayPhase);
    dom.dayPhasePill.classList.toggle('is-hidden', !showDay);
    if (showDay) {
      const slug = dayPhase.toLowerCase();
      for (const ph of ['dawn', 'day', 'dusk', 'night']) dom.dayPhasePill.classList.toggle(`phase-${ph}`, slug === ph);
      if (dom.dayPhasePill.textContent !== dayPhase) {
        setText(dom.dayPhasePill, dayPhase);
      }
    }
  }

  const showTormentPill = tormentVal != null && tormentVal > 0;
  if (dom.tormentPill) {
    dom.tormentPill.classList.toggle('is-hidden', !showTormentPill);
    if (showTormentPill) {
      const tLabel = TORMENT_NAMES[tormentVal] || `TORMENT ${tormentVal}`;
      if (dom.tormentPill.textContent !== tLabel) dom.tormentPill.textContent = tLabel;
    }
  }

  if (dom.bossRushPill) {
    dom.bossRushPill.classList.toggle('is-hidden', !bossRushActive);
    if (bossRushActive) {
      const wavePart = snapshot.bossRushWave ? `${snapshot.bossRushWave}/${snapshot.bossRushTotal || 3} · ` : '';
      const brText = `BOSS RUSH ${wavePart}${formatDuration(bossRushSec ?? 0, false)}`;
      if (dom.bossRushPill.textContent !== brText) dom.bossRushPill.textContent = brText;
    }
  }

  if (dom.hudEnvPills) {
    const anyEnv = Boolean(dayPhase) || showTormentPill || bossRushActive;
    dom.hudEnvPills.classList.toggle('is-hidden', !anyEnv);
  }
}
