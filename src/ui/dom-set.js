// The HUD updates every frame: write to the DOM only when the value changed, so an idle HUD queues no
// mutations or style work.
export function setText(el, v) {
  if (el && el.textContent !== v) el.textContent = v;
}

export function setAttr(el, name, v) {
  if (el && el.getAttribute(name) !== v) el.setAttribute(name, v);
}
