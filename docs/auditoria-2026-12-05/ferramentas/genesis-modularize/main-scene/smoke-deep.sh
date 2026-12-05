#!/bin/zsh
# Deeper browser smoke: modals, NPC/stash via E, dungeon transition, Boss Rush, by seeding localStorage. usage: [ROOT=..] [PORT=..] smoke-deep.sh
ROOT=${ROOT:-/Users/rheavictor/Code/apps/genesis-rpg}; PORT=${PORT:-8733}; URL=http://127.0.0.1:$PORT/index.html
unset AGENT_BROWSER_AUTO_CONNECT; export AGENT_BROWSER_SESSION=genesis-deep-$$
python3 -m http.server $PORT --bind 127.0.0.1 --directory $ROOT >/dev/null 2>&1 & SRV=$!
trap 'agent-browser eval "localStorage.clear()" >/dev/null 2>&1; agent-browser close >/dev/null 2>&1; kill $SRV' EXIT
sleep 1
ab() { agent-browser "$@" >/dev/null; }
ev() { agent-browser eval "$1"; }
isopen() { ev "document.getElementById('$1')?.classList.contains('is-open')"; }
banners() { ev "[...document.querySelectorAll('[class*=banner]')].map(e=>e.textContent.trim()).filter(Boolean).join(' | ').slice(0,160)"; }
movesave() { ev "(() => { const k='genesis_rpg_run_save_v1'; const s=JSON.parse(localStorage.getItem(k)); s.playerPos={wx:$1,wz:$2}; if (s.worldState) s.worldState.playerPos={wx:$1,wz:$2}; localStorage.setItem(k, JSON.stringify(s)); return 'moved'; })()" >/dev/null; }
# seed from a title-screen page: an in-game page re-saves the run on beforeunload and would overwrite the seed
at() { ab open $URL; ab wait 1500; movesave $1 $2; ab open $URL; ab wait 1800; ab click "#btn-continue"; ab wait 600; }

ab open $URL; ab wait 2500
ab click "#btn-play"; ab wait 400; ab click '[data-hero-id="cleric"]'; ab wait 300; ab click "#btn-enter-arena"; ab wait 800
ab press m; ab wait 300; echo "map open:        $(isopen map-overlay)"; ab press m; ab wait 300; echo "map closed:      $(isopen map-overlay)"
ab press i; ab wait 300; echo "inventory open:  $(isopen inventory-overlay)"; ab press i; ab wait 300
ab wait 3300   # autosave tick (>=3 s)
at 416 1448; ab press e; ab wait 400; echo "npc (blacksmith): $(isopen npc-overlay)"
at 472 1482; ab press e; ab wait 400; echo "stash open:      $(isopen stash-overlay)"
at 420 470;  ab press e; ab wait 2500; echo "dungeon banner:  $(banners)"
ev "(() => { const k='genesis_rpg_records_v1'; const r=JSON.parse(localStorage.getItem(k)||'{}'); r.unlockedTorment=3; r.dungeonsCleared=3; localStorage.setItem(k, JSON.stringify(r)); return 1; })()" >/dev/null
ab open $URL; ab wait 1800; ab click '[data-torment-tier="1"]'; ab wait 300; echo "torment:         $(banners)"
ab click "#btn-boss-rush"; ab wait 3000; echo "boss rush:       $(banners)"
echo "--- page errors (must be empty):"; agent-browser errors
echo "--- console errors:"; agent-browser console | grep -iE "error|uncaught" || echo "(none)"
