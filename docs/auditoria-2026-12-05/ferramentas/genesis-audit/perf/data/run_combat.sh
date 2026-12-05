#!/bin/bash
# usage: run_combat.sh <label> <n> <secs>
unset AGENT_BROWSER_AUTO_CONNECT; export AGENT_BROWSER_SESSION=genesis-audit-perf
S=/private/tmp/claude-501/s/584906860767/scratchpad/genesis-audit/perf
agent-browser eval "__clearMobs(); __spawn($2, 170); __BOT.walk=false; __BOT.skills=true; __BOT.casts=0; __startSample(); window.__peak={alive:0,proj:0,worldFx:0,ft:0,pickups:0}; window.__k0=__G.monsterManager.kills; window.__peakT=setInterval(()=>{const c=__counts(); for (const k in __peak) __peak[k]=Math.max(__peak[k], c[k]);},200); 'ok'" >/dev/null
sleep $(( $3 / 2 ))
agent-browser screenshot $S/shots/combat-$1.png >/dev/null
sleep $(( $3 - $3 / 2 ))
agent-browser eval "clearInterval(__peakT); __BOT.skills=false; JSON.stringify({label:'$1', vis: document.visibilityState, kills: __G.monsterManager.kills-__k0, c: __counts(), peak: __peak, casts: __BOT.casts, ...__stopSample()})" | tail -1 | tee -a $S/data/combat-results.jsonl
