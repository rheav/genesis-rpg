// Gamepad menu navigation: the D-pad moves the focus through the topmost open overlay's buttons and A
// presses the focused one. Nothing is pressed before the D-pad has put the focus inside the overlay, so an
// A held over from combat never picks a card or a menu entry by accident.
import { cycleDialogFocus } from './dialog-focus.js';

// Same priority as hud.js's Escape handler; the confirm dialog sits above all of them
const OVERLAY_IDS = [
  'stash-overlay',
  'npc-overlay',
  'inventory-overlay',
  'map-overlay',
  'mouse-overlay',
  'menu-overlay',
  'select-overlay',
  'title-overlay',
  'upgrade-dock',
];

function topOverlay() {
  const confirm = document.querySelector('.confirm-overlay');
  if (confirm) return confirm;
  for (const id of OVERLAY_IDS) {
    const el = document.getElementById(id);
    if (el?.classList.contains('is-open')) return el;
  }
  return null;
}

// act: 'navUp' | 'navDown' | 'navLeft' | 'navRight' | 'navConfirm' (from gamepad.js)
export function padNavigate(act) {
  const root = topOverlay();
  if (!root) return;
  const focused = document.activeElement;
  if (act === 'navConfirm') {
    if (focused && focused !== root && root.contains(focused)) focused.click();
    return;
  }
  // Hero and model cards are tabindex articles, not buttons
  cycleDialogFocus(root, act === 'navUp' || act === 'navLeft', 'button:not([disabled]), [tabindex="0"]');
  document.activeElement?.scrollIntoView?.({ block: 'nearest' });
}
