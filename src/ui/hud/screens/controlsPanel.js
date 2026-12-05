import { DEFAULT_MOUSE_BINDS, MOUSE_BUTTON_ROWS, VALID_BIND_VALUES, FALLBACK_GAMEPAD_BINDS, FALLBACK_GAMEPAD_BUTTON_LABELS, XBOX_CHIP_LABELS, XBOX_ACTION_ROWS, XBOX_ACTION_KEY_SET, normalizeMouseBinds } from '../bindsConfig.js';
import { escapeHtml } from '../format.js';
import { SLOT_KEYS } from '../heroMeta.js';

// Controls overlay (mouse binds and Xbox gamepad binds/capture), the action-bar mouse badges and the gamepad status pills.
export function createControlsPanel({ dom, callbacks, listen, actionSlots, getActiveSlotsMeta, getStorageMod, ensureExternalUiModules, hideTitle, hideSelect, closeMenu, closeWorldMap, closeInventory, closeNpcModal, closeStashModal }) {
  let currentMouseBinds = { ...DEFAULT_MOUSE_BINDS };
  let activeControlsTab = 'mouse';
  let currentGamepadBinds = { ...FALLBACK_GAMEPAD_BINDS };
  let currentGamepadStatus = { connected: false, name: '' };
  let capturingXboxAction = null;
  let lastXboxCaptureFeedback = '';

  function applyMouseBadgesToActionBar() {
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      if (!slotDom.mouseBadgeEl) continue;
      const slotKey = String(slotDom.el.dataset.actionKey || getActiveSlotsMeta()[i]?.key || SLOT_KEYS[i]);
      const matched = MOUSE_BUTTON_ROWS
        .filter((row) => currentMouseBinds[row.key] === slotKey)
        .map((row) => row.badge);
      const text = matched.join('/');
      if (slotDom.mouseBadgeEl.textContent !== text) {
        slotDom.mouseBadgeEl.textContent = text;
      }
    }
  }

  function normalizeGamepadBindsLocal(raw) {
    if (typeof getStorageMod()?.sanitizeGamepadBinds === 'function') {
      return getStorageMod().sanitizeGamepadBinds(raw);
    }
    const base = getStorageMod()?.DEFAULT_GAMEPAD_BINDS || FALLBACK_GAMEPAD_BINDS;
    const next = { ...base };
    if (raw && typeof raw === 'object') {
      for (const { key } of XBOX_ACTION_ROWS) {
        const v = raw[key];
        if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 15) {
          next[key] = v;
        } else if (typeof v === 'string' && v.trim() !== '') {
          const n = Number(v.trim());
          if (Number.isInteger(n) && n >= 0 && n <= 15) {
            next[key] = n;
          }
        }
      }
    }
    return next;
  }

  function formatXboxButtonText(btnIndex) {
    if (typeof getStorageMod()?.formatGamepadButton === 'function') {
      return getStorageMod().formatGamepadButton(btnIndex);
    }
    if (typeof btnIndex === 'number' && Number.isInteger(btnIndex) && btnIndex >= 0 && btnIndex <= 15) {
      const labels = getStorageMod()?.GAMEPAD_BUTTON_LABELS || FALLBACK_GAMEPAD_BUTTON_LABELS;
      return labels[btnIndex] || `Btn ${btnIndex}`;
    }
    return '—';
  }

  function renderGamepadStatusUI() {
    const connected = Boolean(currentGamepadStatus.connected);
    const padName = currentGamepadStatus.name || 'Xbox Wireless Controller';
    if (dom.gamepadPill) {
      dom.gamepadPill.classList.toggle('is-hidden', !connected);
      if (connected && currentGamepadStatus.name) {
        const pillTitle = `Xbox Controller: ${currentGamepadStatus.name}`;
        if (dom.gamepadPill.title !== pillTitle) dom.gamepadPill.title = pillTitle;
      }
    }
    if (dom.gamepadStatusPill) {
      dom.gamepadStatusPill.classList.toggle('is-connected', connected);
      const nextText = connected
        ? `Xbox conectado: ${padName}`
        : 'Nenhum controle detectado — conecte e aperte um botão';
      if (dom.gamepadStatusPill.textContent !== nextText) {
        dom.gamepadStatusPill.textContent = nextText;
      }
    }
  }

  function setGamepadStatus(status) {
    const nextConnected = Boolean(status && status.connected);
    const nextName = status && status.name ? String(status.name).trim() : '';
    if (
      nextConnected === currentGamepadStatus.connected &&
      nextName === currentGamepadStatus.name
    ) {
      return;
    }
    currentGamepadStatus = { connected: nextConnected, name: nextName };
    renderGamepadStatusUI();
  }

  function renderXboxCaptureSection() {
    const capturing = Boolean(capturingXboxAction);
    const activeActionMeta = capturing
      ? XBOX_ACTION_ROWS.find((r) => r.key === capturingXboxAction)
      : null;

    if (dom.xboxCaptureBox) {
      dom.xboxCaptureBox.classList.toggle('is-capturing', capturing);
    }
    if (dom.btnXboxCancelCapture) {
      dom.btnXboxCancelCapture.classList.toggle('is-hidden', !capturing);
    }
    if (dom.xboxCapturePrompt) {
      if (capturing && activeActionMeta) {
        dom.xboxCapturePrompt.textContent =
          `[${activeActionMeta.label}] Aperte um botão no controle Xbox (ou escolha abaixo / Esc cancela)...`;
      } else {
        dom.xboxCapturePrompt.textContent =
          lastXboxCaptureFeedback ||
          'Clique em uma ação acima para remapear no controle Xbox ou selecionar um botão.';
      }
    }
    if (dom.xboxButtonChips) {
      dom.xboxButtonChips.classList.toggle('is-hidden', !capturing);
      if (capturing) {
        const currentBtnIdx = currentGamepadBinds[capturingXboxAction];
        const btnOwners = new Map();
        for (const row of XBOX_ACTION_ROWS) {
          btnOwners.set(currentGamepadBinds[row.key], row.label);
        }
        dom.xboxButtonChips.innerHTML = XBOX_CHIP_LABELS.map((chipLabel, idx) => {
          const ownerLabel = btnOwners.get(idx);
          const isCurrent = idx === currentBtnIdx;
          const isInUse = !isCurrent && Boolean(ownerLabel);
          const cls = `xbox-chip-btn${isCurrent ? ' is-current' : isInUse ? ' is-in-use' : ''}`;
          const fullLabel = formatXboxButtonText(idx);
          const title = isCurrent
            ? `${fullLabel} (atual)`
            : isInUse
              ? `${fullLabel} — atribuído a ${ownerLabel} (irá trocar)`
              : `Atribuir ${fullLabel}`;
          return `
            <button
              type="button"
              class="${cls}"
              data-xbox-chip="${idx}"
              title="${escapeHtml(title)}"
            >
              ${escapeHtml(chipLabel)}
            </button>
          `;
        }).join('');
      } else {
        dom.xboxButtonChips.innerHTML = '';
      }
    }
  }

  function renderXboxBindRows() {
    renderGamepadStatusUI();
    if (dom.xboxBindRows) {
      dom.xboxBindRows.innerHTML = XBOX_ACTION_ROWS.map((row) => {
        const btnIdx = currentGamepadBinds[row.key];
        const isCapturing = capturingXboxAction === row.key;
        const btnLabel = isCapturing ? 'APERTE...' : formatXboxButtonText(btnIdx);
        return `
          <button
            type="button"
            class="xbox-row${isCapturing ? ' is-capturing' : ''}"
            data-xbox-action="${escapeHtml(row.key)}"
            role="listitem"
            aria-pressed="${isCapturing ? 'true' : 'false'}"
            title="Clique para remapear ${escapeHtml(row.label)}"
          >
            <span class="xbox-row-meta">
              <span class="xbox-row-label">${escapeHtml(row.label)}</span>
              <span class="xbox-row-sub">${escapeHtml(row.sub)}</span>
            </span>
            <span class="xbox-btn-pill">${escapeHtml(btnLabel)}</span>
          </button>
        `;
      }).join('');
    }
    renderXboxCaptureSection();
  }

  function assignXboxButton(actionKey, rawBtnIndex) {
    if (!XBOX_ACTION_KEY_SET.has(actionKey)) return false;
    const btnIndex = Number(rawBtnIndex);
    if (!Number.isInteger(btnIndex) || btnIndex < 0 || btnIndex > 15) return false;

    const actionMeta = XBOX_ACTION_ROWS.find((r) => r.key === actionKey);
    const prevBtn = currentGamepadBinds[actionKey];
    const next = { ...currentGamepadBinds };
    let swappedLabel = '';
    for (const row of XBOX_ACTION_ROWS) {
      if (row.key !== actionKey && next[row.key] === btnIndex) {
        next[row.key] = prevBtn;
        swappedLabel = row.label;
        break;
      }
    }
    next[actionKey] = btnIndex;
    currentGamepadBinds = normalizeGamepadBindsLocal(next);
    capturingXboxAction = null;

    const newBtnLabel = formatXboxButtonText(btnIndex);
    if (swappedLabel) {
      lastXboxCaptureFeedback = `Trocado: ${actionMeta?.label || actionKey} → ${newBtnLabel} (${swappedLabel} → ${formatXboxButtonText(prevBtn)})`;
    } else {
      lastXboxCaptureFeedback = `Atribuído: ${actionMeta?.label || actionKey} → ${newBtnLabel}`;
    }

    renderXboxBindRows();
    callbacks.onChangeGamepadBinds?.({ ...currentGamepadBinds });
    return true;
  }

  function setGamepadBinds(binds) {
    currentGamepadBinds = normalizeGamepadBindsLocal(binds);
    if (dom.mouseOverlay?.classList.contains('is-open') && activeControlsTab === 'xbox') {
      renderXboxBindRows();
    }
  }

  function isGamepadCapturing() {
    return Boolean(
      dom.mouseOverlay?.classList.contains('is-open') &&
      activeControlsTab === 'xbox' &&
      capturingXboxAction
    );
  }

  function applyCapturedGamepadButton(buttonIndex) {
    if (!isGamepadCapturing()) return false;
    return assignXboxButton(capturingXboxAction, buttonIndex);
  }

  function setControlsTab(tabId) {
    const nextTab = tabId === 'xbox' ? 'xbox' : 'mouse';
    if (nextTab !== 'xbox') {
      capturingXboxAction = null;
      lastXboxCaptureFeedback = '';
    }
    activeControlsTab = nextTab;

    if (dom.tabControlsMouse) {
      const active = nextTab === 'mouse';
      dom.tabControlsMouse.classList.toggle('is-active', active);
      dom.tabControlsMouse.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (dom.tabControlsXbox) {
      const active = nextTab === 'xbox';
      dom.tabControlsXbox.classList.toggle('is-active', active);
      dom.tabControlsXbox.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (dom.controlsPanelMouse) {
      dom.controlsPanelMouse.classList.toggle('is-hidden', nextTab !== 'mouse');
    }
    if (dom.controlsPanelXbox) {
      dom.controlsPanelXbox.classList.toggle('is-hidden', nextTab !== 'xbox');
    }
    if (dom.controlsFooterHint) {
      dom.controlsFooterHint.textContent =
        nextTab === 'xbox'
          ? 'Esc cancela captura · Done fecha e salva'
          : 'Escape or Done saves and returns to arena';
    }
    if (nextTab === 'xbox') {
      renderXboxBindRows();
    } else {
      renderMouseBindRows();
    }
  }

  function renderMouseBindRows() {
    if (!dom.mouseBindRows) return;
    const options = [
      ...getActiveSlotsMeta().map((slot, idx) => ({
        value: String(slot.key || idx + 1),
        label: `${slot.key || idx + 1} · ${slot.name}`,
      })),
      { value: 'none', label: 'Off' },
    ];

    dom.mouseBindRows.innerHTML = MOUSE_BUTTON_ROWS.map((row) => {
      const currentVal = currentMouseBinds[row.key] || 'none';
      const optsHtml = options
        .map(
          (opt) =>
            `<option value="${escapeHtml(opt.value)}"${currentVal === opt.value ? ' selected' : ''}>${escapeHtml(opt.label)}</option>`
        )
        .join('');
      return `
        <div class="mouse-row">
          <span class="mouse-btn-badge">${escapeHtml(row.badge)}</span>
          <div class="mouse-btn-meta">
            <span class="mouse-btn-label">${escapeHtml(row.label)}</span>
            <span class="mouse-btn-hint">${escapeHtml(row.hint)}</span>
          </div>
          <select class="mouse-select" data-mouse-button="${escapeHtml(row.key)}" aria-label="${escapeHtml(row.label)} skill binding">
            ${optsHtml}
          </select>
        </div>
      `;
    }).join('');
  }

  function setMouseBinds(binds) {
    currentMouseBinds = normalizeMouseBinds(binds);
    applyMouseBadgesToActionBar();
    if (dom.mouseOverlay?.classList.contains('is-open')) {
      renderMouseBindRows();
    }
  }

  function openMouseConfig(initialTab) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    capturingXboxAction = null;
    lastXboxCaptureFeedback = '';
    ensureExternalUiModules();
    setControlsTab(initialTab === 'xbox' ? 'xbox' : activeControlsTab);
    const wasOpen = Boolean(dom.mouseOverlay?.classList.contains('is-open'));
    if (dom.mouseOverlay) {
      dom.mouseOverlay.classList.add('is-open');
      dom.mouseOverlay.setAttribute('aria-hidden', 'false');
    }
    if (!wasOpen) {
      callbacks.onOpenMouseConfig?.(true);
    }
  }

  function closeMouseConfig() {
    capturingXboxAction = null;
    lastXboxCaptureFeedback = '';
    const wasOpen = Boolean(dom.mouseOverlay?.classList.contains('is-open'));
    if (dom.mouseOverlay) {
      dom.mouseOverlay.classList.remove('is-open');
      dom.mouseOverlay.setAttribute('aria-hidden', 'true');
    }
    if (wasOpen) {
      callbacks.onOpenMouseConfig?.(false);
    }
  }

  function handleControlsEscape() {
    if (activeControlsTab === 'xbox' && capturingXboxAction) {
      capturingXboxAction = null;
      renderXboxBindRows();
    } else {
      closeMouseConfig();
    }
  }

  function onStorageModReady() {
    if (dom.mouseOverlay?.classList.contains('is-open') && activeControlsTab === 'xbox') {
      currentGamepadBinds = normalizeGamepadBindsLocal(currentGamepadBinds);
      renderXboxBindRows();
    }
  }

  function syncGamepadFromSnapshot(snapshot) {
    if (snapshot.gamepadConnected !== undefined) {
      const nextConnected = Boolean(snapshot.gamepadConnected);
      const nextName =
        snapshot.gamepadName != null ? String(snapshot.gamepadName).trim() : currentGamepadStatus.name;
      if (
        nextConnected !== currentGamepadStatus.connected ||
        nextName !== currentGamepadStatus.name
      ) {
        currentGamepadStatus = { connected: nextConnected, name: nextName };
        renderGamepadStatusUI();
      } else if (dom.gamepadPill) {
        dom.gamepadPill.classList.toggle('is-hidden', !nextConnected);
      }
    }
  }

  if (dom.tabControlsMouse) {
    listen(dom.tabControlsMouse, 'click', () => {
      dom.tabControlsMouse.blur();
      setControlsTab('mouse');
    });
  }

  if (dom.tabControlsXbox) {
    listen(dom.tabControlsXbox, 'click', () => {
      dom.tabControlsXbox.blur();
      setControlsTab('xbox');
    });
  }

  if (dom.xboxBindRows) {
    listen(dom.xboxBindRows, 'click', (e) => {
      const rowBtn = e.target.closest?.('[data-xbox-action]');
      if (!rowBtn) return;
      rowBtn.blur();
      const actionKey = rowBtn.dataset.xboxAction;
      if (!XBOX_ACTION_KEY_SET.has(actionKey)) return;
      lastXboxCaptureFeedback = '';
      capturingXboxAction = capturingXboxAction === actionKey ? null : actionKey;
      renderXboxBindRows();
    });
  }

  if (dom.xboxButtonChips) {
    listen(dom.xboxButtonChips, 'click', (e) => {
      const chipBtn = e.target.closest?.('[data-xbox-chip]');
      if (!chipBtn || !capturingXboxAction) return;
      chipBtn.blur();
      const idx = Number(chipBtn.dataset.xboxChip);
      assignXboxButton(capturingXboxAction, idx);
    });
  }

  if (dom.btnXboxCancelCapture) {
    listen(dom.btnXboxCancelCapture, 'click', () => {
      dom.btnXboxCancelCapture.blur();
      capturingXboxAction = null;
      renderXboxBindRows();
    });
  }

  if (dom.mouseBindRows) {
    listen(dom.mouseBindRows, 'change', (e) => {
      const selectEl = e.target.closest?.('[data-mouse-button]');
      if (!selectEl) return;
      const btnKey = selectEl.dataset.mouseButton;
      const val = String(selectEl.value || 'none').toLowerCase();
      if (!btnKey || !VALID_BIND_VALUES.has(val)) return;
      currentMouseBinds = { ...currentMouseBinds, [btnKey]: val };
      applyMouseBadgesToActionBar();
      callbacks.onUpdateMouseBinds?.({ ...currentMouseBinds });
    });
  }

  listen(dom.btnMouse, 'click', () => {
    dom.btnMouse.blur();
    openMouseConfig();
  });

  listen(dom.btnMouseReset, 'click', () => {
    dom.btnMouseReset.blur();
    if (activeControlsTab === 'xbox') {
      capturingXboxAction = null;
      const defaultXbox = getStorageMod()?.DEFAULT_GAMEPAD_BINDS || FALLBACK_GAMEPAD_BINDS;
      currentGamepadBinds = normalizeGamepadBindsLocal(defaultXbox);
      lastXboxCaptureFeedback = 'Padrões do controle Xbox restaurados.';
      renderXboxBindRows();
      callbacks.onChangeGamepadBinds?.({ ...currentGamepadBinds });
    } else {
      setMouseBinds(DEFAULT_MOUSE_BINDS);
      renderMouseBindRows();
      callbacks.onUpdateMouseBinds?.({ ...currentMouseBinds });
    }
  });

  listen(dom.btnMouseDone, 'click', () => {
    dom.btnMouseDone.blur();
    closeMouseConfig();
  });

  if (dom.mouseOverlay) {
    listen(dom.mouseOverlay, 'click', (e) => {
      if (e.target === dom.mouseOverlay) {
        closeMouseConfig();
      }
    });
  }

  return {
    applyMouseBadgesToActionBar, renderMouseBindRows, setMouseBinds, openMouseConfig, closeMouseConfig,
    setGamepadBinds, setGamepadStatus, isGamepadCapturing, applyCapturedGamepadButton,
    handleControlsEscape, onStorageModReady, syncGamepadFromSnapshot,
  };
}
