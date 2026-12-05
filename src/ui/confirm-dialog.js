// In-game yes/no dialog drawn over the current screen (window.confirm is blocked in some browsers and
// looks foreign to the game). Resolves true on confirm, false on cancel or Escape. Cancel has the focus,
// so a stray Enter keeps things as they are. Styles: src/styles/confirm-dialog.css.
let openCount = 0;

export function isConfirmDialogOpen() {
  return openCount > 0;
}

export function confirmDialog({ title, message, confirmLabel = 'CONFIRM', cancelLabel = 'CANCEL', host = null } = {}) {
  return new Promise((resolve) => {
    const root = document.createElement('section');
    root.className = 'confirm-overlay';
    root.setAttribute('role', 'alertdialog');
    root.setAttribute('aria-modal', 'true');
    const modal = document.createElement('div');
    modal.className = 'title-modal confirm-modal';
    const heading = document.createElement('h2');
    heading.className = 'confirm-title';
    heading.textContent = title || '';
    const text = document.createElement('p');
    text.className = 'confirm-message';
    text.textContent = message || '';
    const actions = document.createElement('div');
    actions.className = 'confirm-actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'enter-arena-btn title-continue-btn';
    cancelBtn.dataset.confirm = 'cancel';
    cancelBtn.textContent = cancelLabel;
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'enter-arena-btn title-play-btn';
    okBtn.dataset.confirm = 'ok';
    okBtn.textContent = confirmLabel;
    actions.append(cancelBtn, okBtn);
    modal.append(heading, text, actions);
    root.append(modal);

    const done = (ok) => {
      window.removeEventListener('keydown', onKey, true);
      root.remove();
      openCount--;
      resolve(ok);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      done(e.key === 'Enter' && document.activeElement === okBtn);
    };
    cancelBtn.addEventListener('click', () => done(false));
    okBtn.addEventListener('click', () => done(true));
    window.addEventListener('keydown', onKey, true);

    openCount++;
    (host || document.body).append(root);
    cancelBtn.focus({ preventScroll: true });
  });
}
