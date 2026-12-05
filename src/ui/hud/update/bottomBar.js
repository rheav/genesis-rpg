// updateState sections for the bottom-row region: interact prompt, action bar (slot resolve + cooldowns), potions,
// sprint. createHUD's updateState calls them in the original order.
import { setText, setAttr } from '../../dom-set.js';
import { clamp } from '../format.js';
import { parseInteractPrompt } from '../hudMarkup.js';

// The 5 action slots of this frame (createHUD keeps resolveActionSlots(skills, isDefending) as a wrapper).
export function resolveActionSlotsFor(activeSlotsMeta, skills, isDefending) {
  const resolved = activeSlotsMeta.map((slot) => ({
    ...slot,
    cooldown: 0,
    maxCooldown: 0,
    ready: true,
    active: false,
  }));

  if (Array.isArray(skills) && skills.length > 0) {
    if (skills.length === 5) {
      for (let i = 0; i < 5; i++) {
        const s = skills[i];
        if (!s) continue;
        resolved[i] = {
          ...resolved[i],
          ...s,
          key: s.key != null ? String(s.key) : resolved[i].key,
          name: s.name || resolved[i].name,
          desc: s.desc ?? resolved[i].desc,
          cost: s.cost != null ? Number(s.cost) : resolved[i].cost,
          cooldown: Number(s.cooldown) || 0,
          maxCooldown: Number(s.maxCooldown) || 0,
          ready: s.ready !== undefined ? Boolean(s.ready) : !(Number(s.cooldown) > 0),
          active: Boolean(s.active),
        };
      }
    } else {
      let fallbackIdx = 2;
      for (const s of skills) {
        if (!s) continue;
        const k = s.key != null ? String(s.key).toUpperCase() : '';
        let targetIdx = resolved.findIndex((r) => r.key.toUpperCase() === k);
        if (targetIdx === -1 && s.id) {
          targetIdx = resolved.findIndex((r) => r.id === s.id);
        }
        if (targetIdx === -1 && fallbackIdx < 5) {
          targetIdx = fallbackIdx++;
        }
        if (targetIdx >= 0 && targetIdx < 5) {
          resolved[targetIdx] = {
            ...resolved[targetIdx],
            ...s,
            key: s.key != null ? String(s.key) : resolved[targetIdx].key,
            name: s.name || resolved[targetIdx].name,
            desc: s.desc ?? resolved[targetIdx].desc,
            cost: s.cost != null ? Number(s.cost) : resolved[targetIdx].cost,
            cooldown: Number(s.cooldown) || 0,
            maxCooldown: Number(s.maxCooldown) || 0,
            ready: s.ready !== undefined ? Boolean(s.ready) : !(Number(s.cooldown) > 0),
            active: Boolean(s.active),
          };
        }
      }
    }
  }

  if (isDefending && !resolved[1].active) {
    resolved[1].active = true;
  }

  return resolved;
}

// [E] interact prompt.
export function updateInteractPrompt(dom, snapshot) {
  if (dom.interactPrompt) {
    const parsedPrompt = parseInteractPrompt(snapshot.interactPrompt);
    if (parsedPrompt) {
      dom.interactPrompt.classList.toggle('is-hidden', false);
      setAttr(dom.interactPrompt, 'aria-hidden', 'false');
      if (dom.interactKey && dom.interactKey.textContent !== parsedPrompt.key) {
        setText(dom.interactKey, parsedPrompt.key);
      }
      if (dom.interactText && dom.interactText.textContent !== parsedPrompt.label) {
        setText(dom.interactText, parsedPrompt.label);
      }
    } else {
      dom.interactPrompt.classList.toggle('is-hidden', true);
      setAttr(dom.interactPrompt, 'aria-hidden', 'true');
    }
  }
}

// Action bar: key, name, cost and cooldown of each slot.
export function updateActionBar(actionSlots, resolvedSlots, shortRes) {
  for (let i = 0; i < actionSlots.length; i++) {
    const slotDom = actionSlots[i];
    const slot = resolvedSlots[i];
    if (!slot) continue;

    const cd = Math.max(0, Number(slot.cooldown) || 0);
    const maxCd = Math.max(0, Number(slot.maxCooldown) || 0);
    const onCooldown = cd > 0.01;
    const isActive = Boolean(slot.active);
    const isReady = Boolean(slot.ready) && !onCooldown;
    const isInsufficient = !onCooldown && !isReady;
    const cdPct = onCooldown ? (maxCd > 0 ? clamp((cd / maxCd) * 100, 0, 100) : 100) : 0;

    setAttr(slotDom.el, 'data-action-key', String(slot.key));
    setAttr(slotDom.el, 'title', String(slot.desc || slot.name));
    slotDom.el.classList.toggle('is-cooldown', onCooldown);
    slotDom.el.classList.toggle('is-active', isActive);
    slotDom.el.classList.toggle('is-ready', isReady);
    slotDom.el.classList.toggle('is-insufficient', isInsufficient);

    if (slotDom.keyEl && slotDom.keyEl.textContent !== slot.key) {
      slotDom.keyEl.textContent = slot.key;
    }
    if (slotDom.nameEl && slotDom.nameEl.textContent !== slot.name) {
      slotDom.nameEl.textContent = slot.name;
    }
    if (slotDom.costEl) {
      const costLabel = slot.cost > 0 ? `${slot.cost} ${shortRes}` : '';
      if (slotDom.costEl.textContent !== costLabel) {
        slotDom.costEl.textContent = costLabel;
      }
    }
    if (slotDom.cdFill) {
      slotDom.cdFill.style.setProperty('--cd-pct', `${cdPct.toFixed(1)}%`);
    }
    if (slotDom.cdTextEl) {
      const cdLabel = onCooldown ? (cd >= 10 ? `${Math.ceil(cd)}s` : `${cd.toFixed(1)}s`) : '';
      if (slotDom.cdTextEl.textContent !== cdLabel) {
        slotDom.cdTextEl.textContent = cdLabel;
      }
    }
  }
}

// HP and MP potion counters.
export function updatePotions(dom, snapshot) {
  const potObj = snapshot.potions && typeof snapshot.potions === 'object' ? snapshot.potions : null;
  const rawHpPots = potObj?.hp ?? potObj?.hpPotions ?? snapshot.hpPotions ?? snapshot.hpPotionCount;
  const rawMpPots = potObj?.mp ?? potObj?.elixir ?? potObj?.mpPotions ?? snapshot.mpPotions ?? snapshot.elixirCount;
  if (rawHpPots !== undefined && dom.btnPotionHp && dom.potionHpCount) {
    const hpPot = Math.max(0, Math.round(Number(rawHpPots) || 0));
    const label = `x${hpPot}`;
    if (dom.potionHpCount.textContent !== label) dom.potionHpCount.textContent = label;
    dom.btnPotionHp.classList.toggle('is-empty', hpPot <= 0);
    setAttr(dom.btnPotionHp, 'aria-disabled', hpPot <= 0 ? 'true' : 'false');
  }
  if (rawMpPots !== undefined && dom.btnPotionMp && dom.potionMpCount) {
    const mpPot = Math.max(0, Math.round(Number(rawMpPots) || 0));
    const label = `x${mpPot}`;
    if (dom.potionMpCount.textContent !== label) dom.potionMpCount.textContent = label;
    dom.btnPotionMp.classList.toggle('is-empty', mpPot <= 0);
    setAttr(dom.btnPotionMp, 'aria-disabled', mpPot <= 0 ? 'true' : 'false');
  }
}

// Sprint button.
export function updateSprint(dom, snapshot) {
  if (dom.btnSprint && snapshot.sprinting !== undefined) {
    const sprinting = Boolean(snapshot.sprinting);
    dom.btnSprint.classList.toggle('is-active', sprinting);
    setAttr(dom.btnSprint, 'aria-pressed', sprinting ? 'true' : 'false');
    const nextTitle = sprinting
      ? 'Sprint Active (+25% SPD · V / Shift)'
      : 'Toggle Out-of-Combat Sprint (+25% SPD · V / Shift)';
    if (dom.btnSprint.title !== nextTitle) dom.btnSprint.title = nextTitle;
    if (dom.sprintStateText) {
      const stLabel = sprinting ? 'ON' : 'OFF';
      if (dom.sprintStateText.textContent !== stLabel) dom.sprintStateText.textContent = stLabel;
    }
  }
}
