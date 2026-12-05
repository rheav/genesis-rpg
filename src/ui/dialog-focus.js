// Keyboard focus for a modal overlay: focus its first button on open, give the focus back on close,
// and keep Tab / Shift+Tab cycling through its buttons.
const returnFocus = new WeakMap();

const visibleButtons = (root, selector = 'button:not([disabled])') =>
  [...root.querySelectorAll(selector)].filter((b) => b.getClientRects().length > 0);

export function focusDialog(root) {
  if (!root || root.contains(document.activeElement)) return;
  returnFocus.set(root, document.activeElement);
  visibleButtons(root)[0]?.focus({ preventScroll: true });
}

// Call before hiding the overlay (a display:none parent drops the focus without telling us)
export function releaseDialogFocus(root) {
  if (!root || !root.contains(document.activeElement)) return;
  const prev = returnFocus.get(root);
  returnFocus.delete(root);
  if (prev && prev !== document.body && prev.isConnected) prev.focus({ preventScroll: true });
  else document.activeElement.blur();
}

export function cycleDialogFocus(root, backwards = false, selector = undefined) {
  const btns = visibleButtons(root, selector);
  if (!btns.length) return;
  const i = btns.indexOf(document.activeElement);
  const next = i < 0 ? 0 : (i + (backwards ? -1 : 1) + btns.length) % btns.length;
  btns[next].focus({ preventScroll: true });
}
