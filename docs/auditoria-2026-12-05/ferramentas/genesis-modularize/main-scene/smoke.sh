#!/bin/zsh
# Browser smoke (headless, own Chrome; read-only on the project). usage: smoke.sh
ROOT=${ROOT:-/Users/rheavictor/Code/apps/genesis-rpg}; PORT=${PORT:-8731}
unset AGENT_BROWSER_AUTO_CONNECT; export AGENT_BROWSER_SESSION=genesis-smoke-$$
python3 -m http.server $PORT --bind 127.0.0.1 --directory $ROOT >/dev/null 2>&1 & SRV=$!
trap 'agent-browser eval "localStorage.clear()" >/dev/null 2>&1; agent-browser close >/dev/null 2>&1; kill $SRV' EXIT
sleep 1
ab() { agent-browser "$@" >/dev/null; }
ev() { agent-browser eval "$1"; }
ab open http://127.0.0.1:$PORT/index.html; ab wait 2500
echo "boot title:   $(ev "document.getElementById('title-overlay')?.className")"
ab click "#btn-play"; ab wait 400; ab click '[data-hero-id="paladin"]'; ab wait 300; ab click "#btn-enter-arena"; ab wait 800
echo "hero:         $(ev "document.getElementById('hero-name')?.textContent")"
for k in m m i i x v q e r; do ab press $k; ab wait 250; done   # map, inventory, stance, sprint, potion, interact, respawn
ab press Tab; ab wait 300; echo "select open:  $(ev "document.getElementById('select-overlay')?.className")"; ab press Tab; ab wait 300
ab wait 3500
echo "autosave:     $(ev "(() => { const s = JSON.parse(localStorage.getItem('genesis_rpg_run_save_v1')||'null'); return JSON.stringify({heroId: s?.heroId, scene: s?.activeScene, stance: s?.weaponStance, t: s?.runTimeSec}); })()")"
ab open http://127.0.0.1:$PORT/index.html; ab wait 2000
ab click "#btn-continue"; ab wait 700
echo "continue:     $(ev "[...document.querySelectorAll('[class*=banner]')].map(e=>e.textContent.trim()).filter(t=>t.startsWith('RESUMED')).join('|')")"
echo "--- page errors (must be empty):"; agent-browser errors
echo "--- console errors:"; agent-browser console | grep -iE "error|uncaught" || echo "(none)"
