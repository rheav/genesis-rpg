import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const s = JSON.parse(readFileSync('main.scan.json', 'utf8'));
const S = new Set('mouseBinds gamepadBinds heroVisualStyles player mode modeBeforeMenu modeBeforeMouse modeBeforeMap modeBeforeInventory modeBeforeNpc modeBeforeStash activeNpc hasEnteredArena dayTime hitstopTimer reviveTimer rafId lastTime records accountStash runTimeSec maxRunCombo persistedRunKills persistedRunGold lastPersistedLevel timePersistAcc activeDraft transitionState wasGamepadCapturing pendingDrafts overlayFx pendingCombatActions'.split(' '));
const SVC = new Set('canvas stageEl sceneManager initialScene camera renderer audio gamepad input monsterManager'.split(' '));
const mod = {
  platform: 'syncViewportSize toggleFullscreen resizeObserver onResize onFullscreenChange onGamepadChange unlockOnce',
  presenter: 'resolveDayPhase buildQuestGuideState buildZoneInfo updateHud renderCurrentFrame',
  persistence: 'buildCampaignSnapshot saveCurrentCampaign persistRunStats',
  modes: 'resolveDesiredMusicTheme syncAudioState toggleMenu openHeroSelect closeHeroSelect toggleWorldMap toggleInventory openNpcDialog closeNpcDialog openStashDialog closeStashDialog onEscapeCapture',
  sceneTransitions: 'startSceneTransition respawnCurrentZone',
  drafts: 'buildDraftHeaderOpts openUpgradeDraft',
  combatCtx: 'combatCtx', modalState: 'buildInventoryModalState buildNpcModalState buildStashModalState',
  inputActions: 'toggleSprint toggleWeaponStance triggerQuickPotion processSystemAndQueueActions flushCombatActions',
  heroSession: 'STANCE_CONFIG_BY_HERO resolveHeroStance enterWithHero continueSavedRun',
  collision: 'separateCircle separatePlayerFromWorld', gameLoop: 'tick', hud: 'hud',
  boot: 'initialSave bootUnlockedTorment bootTormentLevel',
};
const owner = {}; for (const [m, l] of Object.entries(mod)) for (const n of l.split(' ')) owner[n] = m;
const cb = { onSelectVisualStyle: 'heroSession', onPickUpgrade: 'drafts', onFastTravel: 'sceneTransitions', onStartBossRush: 'heroSession', onOpenMouseConfig: 'modes',
  onEquipItem: 'shopActions', onSalvageItem: 'shopActions', onBlacksmithUpgrade: 'shopActions', onBlacksmithEnchant: 'shopActions', onBlacksmithFuse: 'shopActions', onStashStore: 'shopActions', onStashTake: 'shopActions', onAlchemistBuy: 'shopActions', onQuestAction: 'shopActions' };
const unitModule = (u) => {
  if (u.label.startsWith('const hud .')) return cb[u.label.split(' . ')[1]] || 'hudCallbacks';
  if (u.label.startsWith('const combatCtx')) return 'combatCtx';
  const m = u.label.match(/^(?:function|const|let) (\w+)/); if (m && owner[m[1]]) return owner[m[1]];
  if (u.L >= 1280 && u.L <= 1302) return 'platform';
  if (u.L >= 1859 && u.L <= 1861) return 'gameLoop';
  return 'boot';
};
// tick sub-blocks by line (rough identifier scan within tick lines)
const code = readFileSync('main.js', 'utf8').split('\n');
const idsIn = (a, b) => { const set = new Set(); for (let i = a; i <= b; i++) for (const m of code[i - 1].replace(/\/\/.*$/, '').replace(/'[^']*'/g, '').matchAll(/(?<![.\w])([A-Za-z_$][\w$]*)/g)) set.add(m[1]); return set; };
const agg = {};
const add = (m, n, w) => { agg[m] ??= { S_r: new Set(), S_w: new Set(), svc: new Set(), fns: new Set(), app: new Set(), boot: new Set() }; const A = agg[m];
  if (S.has(n)) (w ? A.S_w : A.S_r).add(n); else if (SVC.has(n)) A.svc.add(n); else if (n === 'hud' || n === 'combatCtx') { if (m !== owner[n]) A.app.add(n); } else if (owner[n] && owner[n] !== m) A.fns.add(`${n}<${owner[n]}>`); else if (owner[n] === 'boot') A.boot.add(n); };
for (const u of s.units) {
  let m = unitModule(u);
  if (u.label === 'function tick') {
    const parts = [['inputActions', 1705, 1722], ['sceneTransitions', 1734, 1757]];
    for (const [pm, a, b] of parts) for (const n of idsIn(a, b)) if (S.has(n) || SVC.has(n) || owner[n]) add(pm, n, false);
    const rest = new Set([...idsIn(1700, 1704), ...idsIn(1723, 1733), ...idsIn(1758, 1856)]);
    for (const n of rest) if (S.has(n) || SVC.has(n) || owner[n]) add('gameLoop', n, u.writes.includes(n));
    continue;
  }
  for (const n of u.reads) add(m, n, false); for (const n of u.writes) add(m, n, true);
}
for (const [m, A] of Object.entries(agg)) { console.log(`\n## ${m}`); for (const [k, v] of Object.entries(A)) if (v.size) console.log(`  ${k}: ${[...v].sort().join(', ')}`); }
