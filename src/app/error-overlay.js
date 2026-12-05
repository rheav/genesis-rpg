// Classic (non-module) script, loaded before src/main.js: it must run even when a module fails to
// load or link, which no code inside the module graph can report. Shows a small dismissible box in
// the corner and exposes window.genesisShowError(key) for src/app/frame-guard.js.
(() => {
  const counts = new Map();
  let box = null;
  const hidden = new Set(); // every key the player clicked away, so two errors per frame can't alternate

  function show(key) {
    const count = (counts.get(key) || 0) + 1;
    counts.set(key, count);
    if (hidden.has(key)) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'genesis-error-overlay';
      box.setAttribute('role', 'alert');
      box.style.cssText =
        'position:fixed;left:12px;bottom:12px;z-index:2147483647;max-width:520px;padding:8px 10px;' +
        'background:rgba(40,8,8,0.92);border:1px solid #d04040;color:#ffd8d8;font:12px/1.4 monospace;' +
        'white-space:pre-wrap;cursor:pointer;';
      box.title = 'Click to hide';
      box.addEventListener('click', () => {
        hidden.add(box.dataset.key);
        box.style.display = 'none';
      });
      (document.body || document.documentElement).appendChild(box);
    }
    box.dataset.key = key;
    box.textContent = `Game error: ${key}${count > 1 ? ` (x${count})` : ''}\nDetails in the console (F12). Click to hide.`;
    box.style.display = '';
  }
  window.genesisShowError = show;

  // Capture phase: a module that fails to load fires 'error' on its <script>, which does not bubble.
  window.addEventListener(
    'error',
    (e) => {
      const el = e.target;
      if (el && el !== window) {
        if (el instanceof HTMLScriptElement) show(`failed to load ${el.src}`);
        return; // images/audio that fail to load are not crashes
      }
      if (/^ResizeObserver loop/.test(e.message || '')) return; // benign browser notice
      show(e.message || String(e.error));
    },
    true
  );
  window.addEventListener('unhandledrejection', (e) => show(String(e.reason?.message ?? e.reason)));
})();
