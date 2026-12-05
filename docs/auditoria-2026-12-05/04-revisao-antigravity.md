# Revisão da passada de ritmo RPG do Antigravity + reconferência da auditoria (05/12/2026)

> 14 agentes: 7 revisores (interface, mundo, economia/save, balanceamento, partida jogada, top-12 da auditoria, achados críticos/altos) e 7 verificadores que tentaram derrubar cada achado. Achados derrubados foram removidos.
> Diff analisado: `git diff 5eaedf2 67bd8fe`. Código do jogo em HEAD = 67bd8fe.

**92 achados mantidos** — críticos 3, altos 18, médios 41, baixos 30.

## Resumo por área

### ui-shell

The new HUD shell mostly works. I played it headless at 1280x720 on the source tree, plus a scratch copy with a read-only debug hook (the scratch copy was needed only to read game state). Esc opens the menu and Esc closes it. I/M/Tab are correctly blocked while the menu is open. The game really pauses behind the menu: enemy positions froze while it was open and moved again after it closed. Every button moved into #menu-overlay still works (switch hero, mouse config, SFX, fullscreen, respawn), and no ids are missing or duplicated. The region + level badge, dungeon "Sala/Restantes" and Boss Rush "Onda/Restantes/timer" labels all display correctly. The real problems are elsewhere. The objective guide (tracker arrow and minimap marker) keeps pointing at overworld quest coordinates inside dungeons and Boss Rush, and the exit-portal guide that was written for dungeons never reaches the screen. Clicking MENU during a scene transition shows the menu while combat keeps running. The R hotkey (now advertised as "Respawn Acampamentos [R]") instantly heals every enemy to full HP, overworld or dungeon boss, which works against the slower grind pacing. Smaller issues: timed world events vanished from the minimap, the "engaged target" HP bars never show, and the menu has no keyboard focus handling.

### world

The world changes are clean where they can be measured: the overworld really has 28 mobs in 13 camps plus the dummy, every spawn tile is walkable, and every camp and dungeon entrance can be reached from the spawn point (flood fill on solidGrid: 0 unreachable tiles). Every monster kind used still exists, and quest 1 ('derrote 6 inimigos') can always be finished. The real problems are about pacing and placement. The R key / Respawn button wipes every camp timer and refills the whole map at once, and mobs respawn 60 px from a player standing in the camp. Storm Citadel's mostly-elite Nv. 13-16 camps sit on the Ashen→Frostwatch avenue that the quest arrow sends a level ~9 player through. The new dungeon level labels sit one band above the dungeon's actual stats (the Crypt 'Nv. 6-9' mobs have fewer HP than Emerald 'Nv. 1-4' ones). Smaller items: XP per clear stays flat while XP needed per band nearly triples, the quest-2 core hunt now hangs on one elite, the dungeon 'wave' pacing is just a timer plus dead config, and Boss Rush drops starter material. All measurements came from node scripts that import the HEAD world and monster modules, in /private/tmp/claude-501/s/584906860767/scratchpad/review-world/. No browser or server was used and nothing in the project was modified. Not play-tested in the browser: combat feel and real kill times are inferred, not measured.

### data-economy

The new material layer is built defensively. I loaded an old pre-change save (no `materials` field) through the real code (storage.loadCampaignRun, then createPlayer and restoreRunData in node, and CONTINUE in headless Chrome). It loaded with all four materials at 0: no crash, no NaN, no lost items. Junk values ("x", -5, NaN, 1.9) are cleaned up, a material cannot go below zero, and the forge/brew buttons are disabled when you can't afford them. Materials survive saves, hero switches and reloads, and NEW RUN resets them to 0. The real problems are economy design. Materials drop on 72% of normal kills, but maxing all three forge lines needs only 63 materials in total against 7,575 gold, so the 'farm materials' loop is never the bottleneck. Bone shards and ember dust become dead currency, and Temper (the main damage line) jumps straight to a level-12+ material at rank 5. Two findings from the earlier audit are still present after the pass: the XP-to-next-level value from old saves is out of date (PG17), and brewed HP potions make the 40 g potion pointless (PG20).

### combat-balance

The pacing pass did slow combat, but too much. Three changes multiply together: monster HP went up 2.3x, basic attacks got 20% slower (Knight 2.87 to 2.32 swings/s) and kill XP went down 45%. Measured with the real heroes.js, skills.js and monsters.js at 67bd8fe against 5eaedf2: a level-1 Knight, Mage, Ranger or Cleric now needs 23-26 basic hits for an Emerald slime (10-11 before) and 33-37 for a skeleton. Farming the Emerald camps to level 5 went from about 3 min to 9-15 min per hero. Bosses became damage sponges: the Overlord takes 109 s of perfect uptime for a Knight (42 s before). Monster damage and heart drops did not change while fights got about 3x longer, so HP lost per camp rose 3-4x. Resources are fine: basic attacks are free and a greedy 180 s rotation never ran out of resource (lowest 13-20), so no hero can get stuck. No changed constant produced NaN, Infinity or a negative number. The cap of 10 floating texts evicted only 14 of about 6,500 texts. The merge rule added next to the cap hides 67% of '+XP' and 72% of '+G' pickup texts. The known Necromancer Contagion crash (audit SK1) still reproduces and freezes the game.

### playtest

I played the new loop headless at 1280x720 with knight, mage, necromancer and cleric. Ranger and paladin only got a training-dummy DPS test. The knight got the full route: guided quest, two Emerald Crossing camps, level up, turn-in to Vane, inventory, a blacksmith forge, an alchemist distill with Gel, the ESC menu, map fast travel, the Crypt (room 1 cleared later by the necro), three deaths, then CONTINUE after a reload. No console errors appeared at any point, including on the unmodified source tree. The owner's goal is mostly met. The HUD is clean (only GEAR/MAP/MENU, the region and level band, the objective with its arrow). Fights stayed small: at most 2 enemies at once in Emerald Crossing and 4-6 at Ashen, at most 10 floating texts and 14 world FX. Level 2 took about 1.7 to 4 minutes depending on the hero. The material loop works end to end: Gel drops in EC and Bone in Ashen, both persist through a reload, the blacksmith greys out rank 3 Temper with '+ 2 Osso (0)', and distilling turned 1 Gel + 15g into 2 HP potions. Fast travel, the quest turn-in, dungeon room progress and continue all worked. The real problems are in progression flow rather than clutter: a pending level-up choice is lost on reload, NEW RUN silently wipes the save, NPCs are hard to interact with, quest 2 sends a level-2 player into the level 5-8 zone, the necromancer is about 2.7x stronger than the others, and dying is a free full heal while instant camp respawn sits in the menu. Some debug teleports were used only to reach the dungeon quickly and are not judged as gameplay.

### audit-top

I re-checked the audit's 12 top actions and 36 quick wins against HEAD 7e26bf1 (game code is the same as 67bd8fe). The Antigravity pacing pass fixed almost none of them, and it made a few worse. Measured on HEAD: the Necromancer Contagion crash still happens (TypeError at monsters.js:2778, 3.52 s in), and NEW RUN still wipes a level-7 save with no confirmation and no backup. Tab followed by reconfirming the hero still heals 12/188 to 188/188. R still prints 'WORLD CAMPS RESPAWNED', and the respawn button is now inside the ESC menu, where more players will find it. Zones still do damage while paused (Consecration: 273 damage and +22 HP in 3 s). Since ESC now opens the menu, the most common pause runs into that bug. AoE double scaling (110 to 410 px), cooldownMult NaN, and the 52.6% legendary rate at T3 all give the same numbers as in the audit. Some items changed: git and the v1.0.0 tag now exist; a per-file build check exists, but it is uncommitted (another job's working tree); ESC no longer opens hero select; the torment UI no longer rewrites every frame (HUD mutations went from 66 to 39 per frame); the 'crystal' cue now plays through an alias; and main.js now builds a guide that knows about dungeons, but hud.js ignores it. Every other item is still present at the same spot, so the audit's fixes still apply almost line for line.

### audit-high

Only 7 of the audit's 48 critical and high findings fall outside the top-12 actions and quick wins: SK3, SK4, SK8, GF3, UX4, UX8 and WD05. I checked all 7 and skipped none. All 7 are still present in HEAD (7e26bf1, which has the same game code as 67bd8fe), and I reproduced each one by running code. The audit had already measured SK3 on the post-Antigravity code: the audit's own sim on HEAD gives exactly its numbers (Necro 127.2 vs median 55.8 single-target). The same sim on 5eaedf2 gives 2.12x, so the pacing pass made the Necro outlier slightly worse (now 2.28x), because cooldowns and attack speed changed evenly across heroes while the fixed DoTs did not. Antigravity did touch two of these areas without fixing them: the smaller leash radius (460 to 310) makes monsters fall into the stuck return-home branch sooner, and the new MENU overlay holds hero switch and controls, but no gamepad button can open it. A gamepad-only player who presses A at an NPC is soft-locked: I pressed all 14 buttons and none closed the modal. The UI text is still tiny at 1280x720: 39 of 55 HUD text elements are below 10px, and 27 of 30 skill descriptions are cut off on hero select with no tooltip. Scratch probes are in /private/tmp/claude-501/s/584906860767/scratchpad/review-audit-high/. Nothing under the project was modified, and the browser and server (PID 86545) are both closed.

## Achados

| Sev | Id | Origem | Arquivo | Título | h |
|---|---|---|---|---|---|
| critical | AUDIT-TOP-A02 | audit-revalidated/still_present PL1/SK1/PL2/AR2 | `src/game/monsters.js:2778` | Top action 2: Necromancer Contagion still freezes the game for good, and tick() is still unprotected | 2 |
| critical | AUDIT-TOP-Q03 | audit-revalidated/still_present PL1/SK1 | `src/game/monsters.js:2778` | Quick win: fx?.stop in the 5 status expirations | 0.25 |
| critical | COMBAT-BALANCE-7 | audit-revalidated/still_present SK1/PL1 | `src/game/monsters.js:2778` | Necromancer Contagion still freezes the game (poisoned status with fx: null) | 0.2 |
| high | AUDIT-HIGH-SK8 | audit-revalidated/still_present SK8 | `src/game/skills.js:4971` | Archangel Descent always crosses the closed boss door; Dash Strike and Storm Dash cross it at low FPS | 2 |
| high | AUDIT-HIGH-WD05 | audit-revalidated/still_present WD05 | `src/game/monsters.js:2922` | Leashed monsters walk home in a straight line, stick on walls and regenerate forever; the smaller leash makes it trigger sooner | 1.5 |
| high | AUDIT-TOP-A03 | audit-revalidated/changed PG4/GF4/UX2/PGM2/GFM2/PG1/PG2/PGM1 | `src/main.js:858` | Top action 3: hero select still heals for free and throws away drafts (ESC moved to the menu, but Tab and 'Switch Hero' still reach it) | 6 |
| high | AUDIT-TOP-A04 | audit-revalidated/still_present PS1/SK2/PSM1/PSM2/PS6/UX3 | `src/main.js:1767` | Top action 4: pause does not really pause (zones, events, blur, draft), and ESC now goes straight into that branch | 4.5 |
| high | AUDIT-TOP-A05 | audit-revalidated/changed EN2/WD01/WDM1/PG5/GF5/UXM1/EN5/PG15/WD13/PG6 | `src/main.js:450` | Top action 5: infinite farms (R key, summoner, Boss Rush shrine) and the legendary shortcut are all still open | 5 |
| high | AUDIT-TOP-A06 | audit-revalidated/still_present WD03/AR3/PG3/AR16/PG7/UX6 | `src/main.js:831` | Top action 6: progress is still erased silently (NEW RUN, failed saves, auto-salvage of rewards) | 5 |
| high | AUDIT-TOP-Q04 | audit-revalidated/still_present PL2/AR2 | `src/main.js:1700` | Quick win: guard each tick phase with try/catch and reschedule the rAF in finally; add an error overlay and boot().catch | 1.5 |
| high | AUDIT-TOP-Q05 | audit-revalidated/changed EN2/WD01/WDM1/PG5/GF5/UXM1 | `src/main.js:1478` | Quick win: R key and btn-respawn only with ?debug | 1 |
| high | AUDIT-TOP-Q06 | audit-revalidated/still_present PS1/SK2 | `src/main.js:1771` | Quick win: remove the worldFx loop from the pause branch | 0.5 |
| high | AUDIT-TOP-Q09 | audit-revalidated/changed PG4/GF4/UX2 | `src/main.js:858` | Quick win: hero select keeps the HP/resource ratio and cooldowns, and is blocked when dead or in combat | 1 |
| high | AUDIT-TOP-Q10 | audit-revalidated/still_present PGM2/GFM2 | `src/main.js:815` | Quick win: do not discard activeDraft/pendingDrafts on hero select or continue | 2 |
| high | AUDIT-TOP-Q11 | audit-revalidated/still_present PG1 | `src/game/upgrades.js:1049` | Quick win: save pending drafts, plus a safety net for masteries 5/10 | 1.5 |
| high | AUDIT-TOP-Q13 | audit-revalidated/still_present WD03/AR3 | `src/main.js:831` | Quick win: confirm NEW RUN, copy the save to _prev before erasing, and make Enter focus Continue | 1.5 |
| high | COMBAT-BALANCE-1 | antigravity-change/new  | `src/game/monsters.js:595` | Trash mobs became damage sponges: 23-26 basic hits per level-1 slime for 4 of 6 heroes | 0.5 |
| high | PLAYTEST-3 | antigravity-change/new  | `src/game/inventory.js:1188` | Quest 2 guides a level-2 hero straight into the Nv. 5-8 zone; repeated deaths | 1.5 |
| high | UI-SHELL-1 | antigravity-change/new  | `src/ui/hud.js:4271` | Quest guide arrow and minimap marker point at overworld coordinates while inside dungeons and Boss Rush; exit-portal guide never displayed | 0.5 |
| high | WORLD-1 | pre-existing/new  | `src/main.js:455` | R key / Respawn button instantly refills every camp, which defeats the new 36-44 s respawn timers | 0.25 |
| high | WORLD-M1 | pre-existing/new  | `src/world/sceneManager.js:864` | World events (Unstable Rift / Ambush) never spawn their monsters: the 'ENGAGED!' banner shows and nothing happens | 0.25 |
| medium | AUDIT-HIGH-GF3 | audit-revalidated/still_present GF3 | `src/ui/hud.js:4920` | Level-up and mastery cards can only be picked with the mouse; a pad player's draft queue never clears | 2 |
| medium | AUDIT-HIGH-SK3 | audit-revalidated/still_present SK3 | `src/game/skills.js:5021` | Necromancer still deals about 2.3x the median DPS; the pacing pass slightly widened the gap | 2 |
| medium | AUDIT-HIGH-SK4 | audit-revalidated/still_present SK4 | `src/game/skills.js:1312` | DoT ticks ignore every damage upgrade; the Plague Apothecary text promises Blight damage it never adds | 1.5 |
| medium | AUDIT-HIGH-UX4 | audit-revalidated/still_present UX4 | `src/main.js:1455` | Gamepad cannot close or navigate any menu; pressing A at an NPC soft-locks a pad-only player | 3 |
| medium | AUDIT-HIGH-UX8 | audit-revalidated/still_present UX8 | `styles.css:2262` | UI text is still 7-10px at 1280x720, and 27 of 30 skill descriptions on hero select are cut off with no tooltip | 2.5 |
| medium | AUDIT-TOP-A01 | audit-revalidated/changed AR1/ARM1 | `scripts/build.mjs:380` | Top action 1: git and the baseline tag now exist; the build-check fix is uncommitted and there are still no tests | 3.5 |
| medium | AUDIT-TOP-A07 | audit-revalidated/still_present SK5/SK11/PG11/PG10/SK15/SK17/PG18/AN1/EN7/EN16/UX5 | `src/game/skills.js:1584` | Top action 7: modifiers, AoE, clones and items still mislead the player | 7 |
| medium | AUDIT-TOP-A08 | audit-revalidated/still_present PR3/PL5/PR10/PR17/PRM1/PR2/PR4/PL6/PR6/PR11/PLM1/PS4/PR5/PL13 | `src/engine/renderer.js:5197` | Top action 8: render fixed cost and spike caps are untouched | 11 |
| medium | AUDIT-TOP-A09 | audit-revalidated/still_present GF1/GF13/GF6/GF2/GF7/GF17/GF8/ANM1 | `src/main.js:1488` | Top action 9: no input buffer, no refusal feedback, silent cues | 9 |
| medium | AUDIT-TOP-A10 | audit-revalidated/still_present PR1/PL3/PL4/PR12/PR8/PL10/AN19 | `src/engine/renderer.js:4103` | Top action 10: looping effects are still recomputed per pixel every frame (no bake) | 14 |
| medium | AUDIT-TOP-A11 | audit-revalidated/still_present EN1/EN3/EN4/EN8/GFM1/SK9/SK6/EN11/SK7/SK10 | `src/game/monsters.js:3413` | Top action 11: combat risk is still hollow (enemies aim at the current position) and the unfair penalties remain | 15 |
| medium | AUDIT-TOP-M1 | audit-revalidated/still_present WD02 | `src/world/sceneManager.js:604` | Fast travel heals to full mid-fight, so fixing hero select alone leaves the free-heal path open | 0.5 |
| medium | AUDIT-TOP-Q02 | audit-revalidated/changed ARM1 | `scripts/build.mjs:380` | Quick win: node --check file by file in build.mjs | 0.25 |
| medium | AUDIT-TOP-Q07 | audit-revalidated/still_present PSM1 | `src/world/sceneManager.js:850` | Quick win: dynamic event timers advance only when a player is passed | 0.5 |
| medium | AUDIT-TOP-Q08 | audit-revalidated/still_present PSM2/PS6 | `src/game/input.js:351` | Quick win: blur → toggleMenu(true); visibilitychange mutes music and ambience | 1 |
| medium | AUDIT-TOP-Q12 | audit-revalidated/still_present PGM1/PG2 | `src/main.js:850` | Quick win: switching hero does not sell class gear when the backpack is full | 1 |
| medium | AUDIT-TOP-Q14 | audit-revalidated/still_present PG7/UX6 | `src/game/inventory.js:846` | Quick win: opts.noSalvage for quests and the Mystery Box, plus a 2-click confirm on Salvage for rare+ | 2 |
| medium | AUDIT-TOP-Q15 | audit-revalidated/still_present SK5 | `src/game/skills.js:1584` | Quick win: remove the duplicated `* aoeRad` from the radius arguments | 1 |
| medium | AUDIT-TOP-Q16 | audit-revalidated/still_present SK11/PG11/PG10 | `src/game/upgrades.js:773` | Quick win: cooldownMult: 1 in createDefaultMods, dmgMult recomputed after stances, maxResource applied from gear | 1 |
| medium | AUDIT-TOP-Q18 | audit-revalidated/still_present AN1 | `src/engine/renderer.js:2160` | Quick win: remove the ORGANIC_HERO_IDS fallback on attachment in blitPosed | 0.5 |
| medium | AUDIT-TOP-Q19 | audit-revalidated/still_present PG15/WD13 | `src/world/sceneManager.js:643` | Quick win: gate the Boss Rush shrine with the title's rule, and give the draft only on the first clear | 1 |
| medium | AUDIT-TOP-Q20 | audit-revalidated/still_present EN5 | `src/game/monsters.js:2342` | Quick win: summoner minions give XP and coins ×0.15, no hearts or mana, and summoning is capped at 6 | 1 |
| medium | AUDIT-TOP-Q21 | audit-revalidated/still_present PG6 | `src/game/inventory.js:691` | Quick win: replace the 0.12*t legendary shortcut with weights | 1.5 |
| medium | AUDIT-TOP-Q22 | audit-revalidated/still_present PR3/PL5 | `src/engine/renderer.js:5197` | Quick win: local Uint32 composite in renderer.js | 1.5 |
| medium | AUDIT-TOP-Q31 | audit-revalidated/still_present SK10/SK7 | `src/game/skills.js:1848` | Quick win: blink respects cancelAt, and getting hit before the effect refunds CD and cost | 0.75 |
| medium | AUDIT-TOP-Q32 | audit-revalidated/still_present GFM1 | `src/game/skills.js:1978` | Quick win: guardRearmCd of 0.5-0.7 s for parry and reflect | 1 |
| medium | COMBAT-BALANCE-2 | antigravity-change/new  | `src/game/monsters.js:2344` | Damage taken per camp up 3-4x while healing per kill did not change | 0.5 |
| medium | COMBAT-BALANCE-3 | antigravity-change/new  | `src/game/monsters.js:892` | Dungeon bosses became damage sponges (Overlord: 109 s of perfect uptime for a Knight) | 0.3 |
| medium | COMBAT-BALANCE-5 | antigravity-change/new  | `src/game/monsters.js:2334` | Farming XP rate fell about 3.5x, and one-time chest and quest XP now carries progression | 0.5 |
| medium | COMBAT-BALANCE-6 | audit-revalidated/still_present SK3/SK14 | `src/game/heroes.js:114` | Hero balance gap got wider: Knight skills add +5% DPS and Necro clears 3x faster | 1 |
| medium | DATA-ECONOMY-1 | antigravity-change/new  | `src/game/monsters.js:2361` | Material sinks are tiny against a 72% drop rate: materials never gate anything, and bone_shard/ember_dust become dead currency | 0.75 |
| medium | PLAYTEST-1 | pre-existing/new  | `src/main.js:155` | Pending level-up blessing is lost on reload / CONTINUE | 1 |
| medium | PLAYTEST-2 | pre-existing/new  | `src/main.js:831` | NEW RUN silently overwrites the existing save (no confirmation) | 0.5 |
| medium | PLAYTEST-4 | pre-existing/new  | `src/game/monsters.js:2790` | Necromancer basic attack does ~2.7x the DPS of other heroes; mage lags far behind | 1 |
| medium | PLAYTEST-5 | pre-existing/new  | `src/world/sceneManager.js:376` | NPC interact range is 32px (ignores interactRadius 48); stash steals the prompt next to the blacksmith | 0.2 |
| medium | PLAYTEST-7 | pre-existing/new  | `src/main.js:450` | 'RESPAWN ACAMPAMENTOS [R]' in the menu instantly resets all camp timers | 0.3 |
| medium | UI-SHELL-2 | pre-existing/new  | `src/game/input.js:266` | R hotkey (and menu button) instantly heals all enemies to full HP, including a dungeon boss mid-fight | 0.3 |
| medium | UI-SHELL-4 | antigravity-change/new  | `src/engine/renderer.js:4266` | Timed world events disappeared from the minimap | 0.3 |
| medium | WORLD-3 | antigravity-change/new  | `src/world/dungeons.js:35` | Dungeon level labels are one band above their monster stats; the Crypt (Nv. 6-9) is weaker than Emerald (Nv. 1-4) | 1 |
| medium | WORLD-4 | pre-existing/new  | `src/game/monsters.js:1756` | Camp mobs respawn inside aggro range (42 px guard), so a camp refills on top of the player mid-farm | 0.5 |
| medium | WORLD-5 | antigravity-change/new  | `src/game/monsters.js:2333` | XP per camp clear barely grows across bands while XP needed per band nearly triples | 1 |
| low | AUDIT-TOP-A12 | audit-revalidated/still_present AN2/AN10/AN9/AN8/AN3/AN6 | `src/engine/organicSprites.js:984` | Top action 12: the hero still ignores the authored poses | 17 |
| low | AUDIT-TOP-Q01 | audit-revalidated/fixed AR1 | `.gitignore:1` | Quick win: git init + .gitignore + baseline commit + annotated tag v1.0.0 | 0 |
| low | AUDIT-TOP-Q17 | audit-revalidated/still_present PG18/SK15/EN16 | `src/world/sceneManager.js:463` | Quick win: dungeon chest uses player.id; Constellation shares one hit Set; Swift checks hasAffix | 1 |
| low | AUDIT-TOP-Q23 | audit-revalidated/still_present PR6 | `src/engine/renderer.js:2721` | Quick win: Math.sqrt, cosHalf and a per-row x interval in telegraphs | 1 |
| low | AUDIT-TOP-Q24 | audit-revalidated/still_present PR2 | `src/game/skills.js:520` | Quick win: cap dark-explosion at 2 and small-explosion at 4 in spawnWorldFx | 2 |
| low | AUDIT-TOP-Q25 | audit-revalidated/still_present PR11/PLM1 | `src/game/skills.js:1453` | Quick win: one hit-flash per monster and a per-frame hit-spark budget | 1.5 |
| low | AUDIT-TOP-Q26 | audit-revalidated/still_present PS4/PRM1 | `src/game/monsters.js:1227` | Quick win: end the rift portal with its event; render the world at ~15 Hz behind opaque menus | 1 |
| low | AUDIT-TOP-Q27 | audit-revalidated/still_present PL8/PG22/PS11/AR17 | `src/main.js:1843` | Quick win: no double save write, and a 1 s debounced dirty flag | 1.5 |
| low | AUDIT-TOP-Q28 | audit-revalidated/changed PS2/PL9/UX20/PS12/PS5 | `src/ui/hud.js:4639` | Quick win: setText/setAttr with diff and classList.toggle in the HUD; drop the combatCtx spread | 2 |
| low | AUDIT-TOP-Q29 | audit-revalidated/changed GF6/GF17/GF20 | `src/game/audio.js:290` | Quick win: add the missing cues with a one-time warning, a cooldown per cue, and an 'error' cue | 1.3 |
| low | AUDIT-TOP-Q30 | audit-revalidated/still_present GF2 | `src/game/input.js:428` | Quick win: gamepad aim does not fall back to a parked mouse cursor | 1 |
| low | AUDIT-TOP-Q33 | audit-revalidated/still_present GF8/ANM1 | `src/main.js:332` | Quick win: addHitstop with a major flag, up to 0.14 s for boss kill, stagger and parry | 1 |
| low | AUDIT-TOP-Q34 | audit-revalidated/still_present AN16 | `src/engine/renderer.js:2638` | Quick win: telegraphs stay visible on bridges and spikes | 0.5 |
| low | AUDIT-TOP-Q35 | audit-revalidated/still_present AN9/AN10 | `src/engine/organicSprites.js:984` | Quick win: the idle breathes, and directions use 8 equal sectors | 1.25 |
| low | AUDIT-TOP-Q36 | audit-revalidated/changed WD14/WD10 | `src/ui/hud.js:4271` | Quick win: block fast travel and the map while dead; no overworld data on the HUD inside dungeons | 1.5 |
| low | COMBAT-BALANCE-4 | antigravity-change/new  | `src/game/skills.js:561` | Floating-text merge hides most XP, gold and heal pickup numbers | 0.5 |
| low | COMBAT-BALANCE-8 | antigravity-change/new  | `src/game/skills.js:1024` | Companions now do almost nothing and show nothing (0.14 DPS, no hit effects) | 1 |
| low | DATA-ECONOMY-2 | antigravity-change/new  | `src/game/inventory.js:898` | Temper (main damage line) needs ember_dust from rank 5, which only drops in level 12-18 zones and the Storm Sanctum | 0.25 |
| low | DATA-ECONOMY-3 | audit-revalidated/still_present PG17 | `src/game/heroes.js:1093` | Old saves keep the old xpToNext; restore trusts the saved value instead of the new curve | 0.1 |
| low | DATA-ECONOMY-4 | audit-revalidated/still_present PG20 | `src/game/inventory.js:1020` | Brew recipe makes the 40 g HP potion pointless: 7.5 g per potion plus 1 cheap gel, and no potion cap | 0.25 |
| low | DATA-ECONOMY-5 | antigravity-change/new  | `src/game/monsters.js:1910` | Every material pickup fires a center-screen banner on top of the floating text | 0.05 |
| low | DATA-ECONOMY-M1 | antigravity-change/new  | `src/world/sceneManager.js:262` | Boss Rush (Nv. 15-18, materialId ember_dust) drops Slime Gel instead of Ember Dust: dungeon getRegionAt drops materialId | 0.1 |
| low | PLAYTEST-6 | pre-existing/new  | `src/main.js:1814` | Dying is a free full heal + teleport; no HP regen and no death penalty | 1 |
| low | PLAYTEST-8 | pre-existing/new  | `src/game/monsters.js:1547` | Top target panel shows idle, full-HP enemies up to 360px away | 0.2 |
| low | UI-SHELL-3 | antigravity-change/new  | `src/ui/hud.js:3076` | Clicking MENU during a scene transition opens the menu while combat keeps running | 0.3 |
| low | UI-SHELL-5 | antigravity-change/new  | `src/engine/renderer.js:4106` | World HP bars for 'engaged' enemies never appear: showHpBar:false gates them out | 0.2 |
| low | UI-SHELL-6 | antigravity-change/new  | `index.html:1346` | Menu dialog has no keyboard focus handling and Tab is swallowed | 0.3 |
| low | WORLD-6 | antigravity-change/new  | `src/world/overworld.js:1502` | Quest 2 (3 Crystal Cores in Ashen Outpost) now depends on one elite | 0.25 |
| low | WORLD-7 | antigravity-change/new  | `src/world/dungeons.js:751` | Dungeon 'max simultaneous / wave' pacing is only a load-time stagger by map row, plus dead pacing config | 0.5 |
| low | WORLD-8 | antigravity-change/new  | `src/game/monsters.js:1031` | Boss Rush drops Slime Gel (tier-1) even though its def says ember_dust | 0.25 |

## Detalhe

### AUDIT-TOP-A02 — Top action 2: Necromancer Contagion still freezes the game for good, and tick() is still unprotected

- **Severidade:** critical · **Origem:** audit-revalidated (still_present) PL1/SK1/PL2/AR2
- **Onde:** `src/game/monsters.js:2778`
- **Prova:** MEASURED: the audit's crash_contagion.mjs, run against the live src/game at HEAD, gives 'CRASH at t=3.52s: TypeError: Cannot read properties of null (reading 'stop') at updateMonsterStatuses (monsters.js:2778:13)'. INFERRED: monsters.js:2222-2228 creates cursed/blighted/poisoned with fx:null. Lines 2701/2714/2724/2751/2778 still call x.fx.stop?.(); only 2805/2815/2825 use fx?.stop. main.js:1700-1856 tick() has no try/catch and only reschedules the rAF at line 1855. boot() at 1887 has no .catch, and index.html has no error/unhandledrejection handler.
- **Impacto:** In the Necromancer's normal loop (curse + plague, kill next to a clean enemy), the canvas and HUD freeze 3.5 s later while the music keeps playing. Only a reload recovers, and progress since the last save is lost.
- **Correção:** 1) monsters.js:2228: use `fx: SILENT_STATUS_FX` (as skills.js:834 does), or add `?.` after fx at 2701/2714/2724/2751/2778. 2) main.js tick(): try/catch around the simulation and the render with `finally { rafId = requestAnimationFrame(tick); }`, plus console.error once per message. Do NOT force a save on error, because the 3 s autosave already exists. 3) `boot().catch(showFatal)`, and an inline classic <script> in index.html with 'error' and 'unhandledrejection' handlers (a module link error never runs main.js).
- **Verificador:** MEASURED: reran crash_contagion.mjs against HEAD src/game. Output: 'CRASH at t=3.52s: TypeError ... at updateMonsterStatuses (monsters.js:2778:13) at Object.update (monsters.js:2175:9)'. INFERRED: only the contagion path at monsters.js:2228 creates poisoned with fx:null. skills.js:783-834 use SILENT_STATUS_FX, so 2778 is the only line that crashes. main.js:1700-1856 has no try. boot() is called bare at 1887. The only script tag is the module at index.html:1400. One caution: the throw happens before the status is deleted, so try/catch alone would rethrow every frame and stall every monster after that index. The real fix is Q03, and the try/catch is only a safety net. Saving on the first error can write a broken state over the last good autosave.

### AUDIT-TOP-Q03 — Quick win: fx?.stop in the 5 status expirations

- **Severidade:** critical · **Origem:** audit-revalidated (still_present) PL1/SK1
- **Onde:** `src/game/monsters.js:2778`
- **Prova:** MEASURED: crash reproduced at HEAD, t=3.52 s, stack monsters.js:2778 called from monsters.js:2175. INFERRED: grep shows b.fx (2701), f.fx (2714), s.fx (2724), bl.fx (2751) and ps.fx (2778) with no optional chaining.
- **Impacto:** The game freezes for good (see A02).
- **Correção:** Use `?.` after fx at the 5 lines: b.fx?.stop?.(), f.fx?.stop?.(), s.fx?.stop?.(), bl.fx?.stop?.(), ps.fx?.stop?.(). Then rerun crash_contagion.mjs and expect 'no crash in 6s'.
- **Verificador:** MEASURED: crash reproduced at HEAD (t=3.52 s, monsters.js:2778). Read 2695-2830: b/f/s/bl/ps use `.fx.stop?.()` and blg/cu/se use `fx?.stop`. The fix is harmless and complete. A one-line alternative is SILENT_STATUS_FX at 2228.

### COMBAT-BALANCE-7 — Necromancer Contagion still freezes the game (poisoned status with fx: null)

- **Severidade:** critical · **Origem:** audit-revalidated (still_present) SK1/PL1
- **Onde:** `src/game/monsters.js:2778`
- **Prova:** MEASURED: contagion.mjs on the 67bd8fe source. A necromancer kills a cursed + poisoned slime next to another slime. 3.5 s later: 'CRASH Cannot read properties of null (reading 'stop') at updateMonsterStatuses monsters.js:2778'. The same crash also stopped the floating-text run (ft.mjs) when the Necromancer fought ao_mine_camp, and the 5eaedf2 rotation run when the Necromancer fought the summoner. Cause: monsters.js:2228 creates `{..., fx: null}` for poisoned, and :2778 calls `ps.fx.stop?.()` without `?.` on fx. main.js tick() has no try/catch, so the requestAnimationFrame loop stops for good.
- **Impacto:** The game freezes during ordinary Necromancer play. The new 2-3 mob camps make it likely in the first zones.
- **Correção:** monsters.js:2778: `ps.fx.stop?.()` -> `ps.fx?.stop?.()`. Only this line is required. Burning, frozen and the others are never created with fx: null, but adding ?. at :2701/:2714/:2724/:2751 is harmless.
- **Verificador:** MEASURED: reran contagion.mjs against a copy identical to HEAD and got 'CRASH Cannot read properties of null (reading 'stop') at updateMonsterStatuses monsters.js:2778'. Read the code: contagion creates poisoned with fx: null (monsters.js:2228). Cursed and blighted are created the same way but are already guarded with fx?. (:2805,:2815), poisoned is not (:2778). In main.js tick() (:1700-1856), requestAnimationFrame is called only at the end and nothing catches errors, so one throw stops the loop. Real Necro skills apply poisoned (skills.js:4551,5256) and cursed (:1906,:5194). The bug predates the pass (audit SK1).

### AUDIT-HIGH-SK8 — Archangel Descent always crosses the closed boss door; Dash Strike and Storm Dash cross it at low FPS

- **Severidade:** high · **Origem:** audit-revalidated (still_present) SK8
- **Onde:** `src/game/skills.js:4971`
- **Prova:** MEASURED: the audit's tunnel.mjs probe, run against git-archive snapshots of HEAD and 5eaedf2, gives identical output for both. In crypt_courtyard, frozen_catacombs and storm_sanctum (door z=[384,448]), paladin/archangel-descent goes from z 462 to 288-294 at both 60 and 20 fps, ending past the door. knight/4 (Dash Strike) goes 462 to 274-287 at 20 fps (blocked at 60 fps). knight/storm-dash goes 462 to 283-307 at 20 fps. INFERRED: skills.js:4971-4978 interpolates from act.startWx/startWz and passes the result through clampPosSafe, which only pushes to the nearest edge. advanceAlongWorld (skills.js:1627-1631) moves the full delta in one clampPosSafe call, and the dash callers at 3557/4368/4443 pass about 41 px per step when dt=0.05. startPaladinArchangelDescent (3063-3071) uses the raw cursor with no max range.
- **Impacto:** The player can enter the boss room without opening the door (sequence break), and FPS drops let the Knight dash through walls.
- **Correção:** Do not add an isWallBlocked stop. isWallBlocked also counts prop colliders, so dashes would stop dead on barrels instead of sliding past them. Substepping the existing clamp is enough. In advanceAlongWorld (skills.js:1627): `const r = player.radius || 10; const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.8))); for (let i = 0; i < n; i++) { const p = clampPosSafe(player.wx + dx / n, player.wz + dz / n, r, ctx); player.wx = p.wx; player.wz = p.wz; }`. In the archangel-descent branch (4971-4978), replace the absolute clamp with `advanceAlongWorld(player, tx - player.wx, tz - player.wz, ctx)`. Verified in scratch: 15 of 15 door cases are blocked.
- **Verificador:** MEASURED: I re-ran tunnel.mjs on a snapshot that diff -rq shows is identical to HEAD src/, and got the same output. Archangel Descent goes from z 462 to 288-294 at both 60 and 20 fps in all three dungeons. Knight skill 4 and Storm Dash cross the door at 20 fps. The 20 fps case is reachable: main.js:1703 clamps dt at 0.05. The door is a SOLID_DOOR tile plus a collider until the lever is pulled (dungeons.js:1216-1224). I patched a scratch copy (scratchpad/review-audit-high-verify) with the narrowed fix below: every case then reports 'bloqueado' (z 462 to 458). Only the proposed fix needs adjusting.

### AUDIT-HIGH-WD05 — Leashed monsters walk home in a straight line, stick on walls and regenerate forever; the smaller leash makes it trigger sooner

- **Severidade:** high · **Origem:** audit-revalidated (still_present) WD05
- **Onde:** `src/game/monsters.js:2922`
- **Prova:** MEASURED: a scratch probe reproducing the returningHome branch with overworld.clampPos on every camp spawn, from walkable points at leashRadius+20 in 16 directions, simulated 20 s. HEAD: 65 of 302 cases never get home (22%; 28 leashed spawns). 5eaedf2: 143 of 398 (36%; 48 spawns). The audit's specific stuck spots reproduce on HEAD: fr_1a ends at (2342,811) and sc_2a at (1380,715). These are upper bounds: some sample points may not be reachable during a real chase. INFERRED: monsters.js:2922-2943 moves `m.wx += hdx/distHome*...` with no stepChaseWithSlide (which exists at 2858), no timeout, regenerates 14% maxHp/s, and returns before the aggro check. Antigravity lowered the default leashRadius 460 to 310 and aggroRadius 270 to 155 (monsters.js:1181-1182, overworld.js:136-137), so any chase breaks the leash about 150 px sooner.
- **Impacto:** A monster gets pinned against a cliff or bridge wall, ignores the player and heals. Its camp never respawns because the monster is still alive, and it can be hit from range with no response. This breaks the camp farming loop that the pacing pass was meant to create.
- **Correção:** In the returningHome branch: replace the two `m.wx/m.wz +=` lines with `m.moving = stepChaseWithSlide(m, m.homeWx, m.homeWz, m.speed*1.35*speedScale, m.speed*1.35*speedScale*zMoveRatio, dt, ctx)`. Add `m.returnTimer = (m.returnTimer||0) + dt` and, when it passes 4 s, snap to home (wx=homeWx, wz=homeWz, spawn the existing poof fx) and run the existing arrival block. Reset returnTimer where returningHome is set true (3020/3029). Gate the regen on `(m.lastHitAge||99) > 2`. Do not re-aggro on hit (the audit notes this causes flip-flop with the leash check at 3018).
- **Verificador:** MEASURED: I re-ran leash.mjs on the HEAD snapshot: 28 leashed spawns, 302 cases, 65 stuck (22%). I read the code: the returningHome branch (monsters.js:2922-2943) moves in a straight line, and after it monsters.js:2456 calls clampPosSafe, so a monster against a cliff is pushed back every frame. It regenerates 14% of maxHp per second and returns before any aggro check. lastHitAge goes up only at monsters.js:2123 and is reset to 0 on a hit (skills.js:1379), so the proposed regen gate works. Extra impact the reviewer missed: 14% maxHp/s regen against the post-pass HP (x2.3) is more than the Knight's measured 28 single-target DPS on most camp monsters, so a stuck monster is in practice unkillable for weaker heroes and its camp never respawns. Leash and aggro values come from the pass (overworld.js:136-137; monsters.js diff 460→310, 270→155). The fix is fine as written.

### AUDIT-TOP-A03 — Top action 3: hero select still heals for free and throws away drafts (ESC moved to the menu, but Tab and 'Switch Hero' still reach it)

- **Severidade:** high · **Origem:** audit-revalidated (changed) PG4/GF4/UX2/PGM2/GFM2/PG1/PG2/PGM1
- **Onde:** `src/main.js:858`
- **Prova:** MEASURED (headless, seeded save hp=12): after Continue the HUD showed '12 / 188' and resource 31. After Tab and 'Confirmar & Jogar' it showed '188 / 188' and resource '100 / 100'. ESC now opens #menu-overlay (measured menu=true, select=false). INFERRED: main.js:1261-1277 onEscapeCapture sends ESC to toggleMenu, but input.js:270 still maps Tab to toggleSelect, and hud.js:5487 btn-switch-hero calls onOpenSelect (main.js:1215). main.js:858-859 still forces hp and resource to max. Lines 815-816 clear activeDraft/pendingDrafts. Lines 840-848 carry masteries and upgrades across classes (getActiveMasteryForSkill, upgrades.js:661, does not check the hero). Lines 850-856 auto-salvage gear when the pack is full. main.js:1434 does not check hp<=0.
- **Impacto:** A full heal, cleared cooldowns and a revive whenever the player wants. Pending level-up and L5/L10 mastery drafts are lost for good. Switching class keeps the other class's masteries and can sell equipped legendaries.
- **Correção:** See Q09-Q12: keep the hp and resource ratio and the cooldowns; block toggleSelect/onOpenSelect when player.hp<=0 or a monster has aggro; do not clear drafts (re-open them after the swap); filter upgrades and masteries by hero when the id changes; never auto-salvage during the swap.
- **Verificador:** INFERRED and confirmed at HEAD: input.js:270 maps Tab (and Escape) to toggleSelect. main.js:1434-1452 opens select from 'playing' with no hp check, so it also works while dead because the revive countdown runs in mode 'playing'. onOpenSelect (1215) has no guard at all. enterWithHero: 815-817 clears drafts, 840-848 carries masteries and upgrades with no hero filter, 850-856 gives off-class gear back (auto-salvage), 858-859 sets hp and resource to max. The live measurement was not re-run, but every link in the chain is in the code.

### AUDIT-TOP-A04 — Top action 4: pause does not really pause (zones, events, blur, draft), and ESC now goes straight into that branch

- **Severidade:** high · **Origem:** audit-revalidated (still_present) PS1/SK2/PSM1/PSM2/PS6/UX3
- **Onde:** `src/main.js:1767`
- **Prova:** MEASURED (the audit's pause_exploit.mjs on HEAD skills): in 3 s of the paused branch, Consecration dealt 273 damage and healed +22 HP, Sanctuary Well 210 and +36, Fire Tornado 210, Venom Rain 198, Blizzard 165. INFERRED: main.js:1767-1777 still updates monsterManager.worldFx while mode !== 'playing'. sceneManager.js:850-856 advances eventCooldown and timeLeft with player=null. There is no blur or visibilitychange handler in main.js (input.js:351-356 only clears held keys). openUpgradeDraft (main.js:281) leaves mode at 'playing', and the dock is click-only (hud.js:4918-4926).
- **Impacto:** Opening the menu, map or inventory keeps damage and healing zones running and makes events expire. Alt+Tab leaves the hero being hit. The level-up dock takes damage while the player reads it. ESC → menu is now the main 'pause', so this is the path players use most.
- **Correção:** Q06+Q07+Q08. For the draft: `mode = 'draft'` in openUpgradeDraft, restore it when the queue empties, and treat 'draft' as gameplay in syncAudioState (`mode === 'playing' || mode === 'draft'`). Map 1/2/3 to the picks only while mode === 'draft'.
- **Verificador:** MEASURED: reran pause_exploit.mjs. In 3 s of emulated pause, Consecration does 273 damage and heals +22 HP, Sanctuary Well 210 and +36, Fire Tornado 210, Venom Rain 198, Blizzard 165, Lightning Call 156. INFERRED: the pause branch at main.js:1767-1777 updates worldFx. openUpgradeDraft (main.js:281) leaves mode at 'playing'. The draft part of the fix needs two corrections. Keys 1/2/3 are skill keys, so they may only pick cards if the draft is modal. And syncAudioState (main.js:193) turns the music off for any mode other than 'playing', so a 'draft' mode would cut the music at every level-up.

### AUDIT-TOP-A05 — Top action 5: infinite farms (R key, summoner, Boss Rush shrine) and the legendary shortcut are all still open

- **Severidade:** high · **Origem:** audit-revalidated (changed) EN2/WD01/WDM1/PG5/GF5/UXM1/EN5/PG15/WD13/PG6
- **Onde:** `src/main.js:450`
- **Prova:** MEASURED: pressing R while playing showed the banner 'WORLD CAMPS RESPAWNED'. The legendary rate from rollLootItem (100k rolls) is 4.0% / 24.0% / 39.9% / 52.6% for T0-T3, identical to the audit. INFERRED: the Antigravity pass also added a menu button for it (index.html:1372 'Respawn Camps / Wave (R)', hud.js:5481), so the exploit is now advertised. The summoner, shrine and loot code is unchanged (see Q19-Q21).
- **Impacto:** Infinite elite rare+ and core farming, a reset button that wipes the floor loot, a boss reset mid-fight in dungeons, and gear inflation in Torment. This works against the slower, grindy pacing the owner asked for.
- **Correção:** Q05 + Q19 + Q20 + Q21.
- **Verificador:** MEASURED: legendary share is T0 3.9%, T1 23.9%, T2 39.7%, T3 52.5% over 100k rolls (leg.mjs rerun). One correction: btn-respawn is not new and is not 'now advertised'. Before the pass it was a visible HUD button (git show 5eaedf2:index.html:199 'Respawn Wave (R)'), and Antigravity moved it into the ESC menu, so it is less visible now. Status should be still_present, not changed. The impact stands.

### AUDIT-TOP-A06 — Top action 6: progress is still erased silently (NEW RUN, failed saves, auto-salvage of rewards)

- **Severidade:** high · **Origem:** audit-revalidated (still_present) WD03/AR3/PG3/AR16/PG7/UX6
- **Onde:** `src/main.js:831`
- **Prova:** MEASURED: a save at level 7 with 999 gold became level 1 with 0 gold after NEW RUN → Confirmar & Jogar. There was no prompt and no _prev/_bak key (localStorage keys: run_save_v1, records_v1, hero_visual_styles_v1). INFERRED: storage.js:550-562 saveCampaignRun swallows setItem errors and still returns the sanitized object. loadCampaignRun (564-575) returns null on a corrupt save.
- **Impacto:** A misclick, or the Enter key on the title screen, deletes the whole campaign. A quota error looks like a successful save.
- **Correção:** Q13's _prev copy only at clearCampaignRun, plus loadCampaignRun falling back to _prev when the main key is missing or invalid. saveCampaignRun returns null on exception, and main.js shows 'Falha ao salvar' once. Q14 as corrected.
- **Verificador:** INFERRED and confirmed: main.js:831 clearCampaignRun on first entry, storage.js:550-562 swallows setItem errors and returns the sanitized object, and Enter on the title starts NEW RUN (hud.js:4995). The per-save _bak is too broad: it doubles every 3 s write (~10 KB) and is the first write to fail under a quota error.

### AUDIT-TOP-Q04 — Quick win: guard each tick phase with try/catch and reschedule the rAF in finally; add an error overlay and boot().catch

- **Severidade:** high · **Origem:** audit-revalidated (still_present) PL2/AR2
- **Onde:** `src/main.js:1700`
- **Prova:** INFERRED: main.js:1700 `function tick(now) {` has no try. Line 1855 `rafId = requestAnimationFrame(tick);` is the last statement. main.js:1885-1887 call boot() bare. grep finds no 'error' or 'unhandledrejection' listener in src/ or index.html.
- **Impacto:** Any future exception (not only Contagion) kills the loop silently, and a boot failure leaves the title with dead buttons.
- **Correção:** Same as A02 items 2-3: try/catch plus `finally` reschedule, a consecutive-error counter that shows a banner after N errors, boot().catch, and an inline classic-script overlay in index.html. No save on error.
- **Verificador:** INFERRED and confirmed: tick() has no try, rAF is rescheduled only at main.js:1855, boot() is bare at 1887, and grep finds no error/unhandledrejection listener in src or index.html. Narrowing: the error overlay has to be an inline non-module script, or a syntax or link error in any module never reaches it. Do not persist state from inside the catch.

### AUDIT-TOP-Q05 — Quick win: R key and btn-respawn only with ?debug

- **Severidade:** high · **Origem:** audit-revalidated (changed) EN2/WD01/WDM1/PG5/GF5/UXM1
- **Onde:** `src/main.js:1478`
- **Prova:** MEASURED: R in the overworld gives 'WORLD CAMPS RESPAWNED'. INFERRED: input.js:266-267 KeyR → 'respawn'; main.js:1478 → respawnCurrentZone (450-466), which clears scene._campCooldowns, and syncWithScene wipes monsters and pickups (monsters.js:1283-1286). The dungeon branch (main.js:459) rebuilds the boss at full HP. Changed: the button moved into the ESC menu (index.html:1372, hud.js:5481-5485), so it is now more visible.
- **Impacto:** Elite farm on demand (rare+ and core on every elite kill, monsters.js:2350-2351), loss of loot on the floor, and a boss reset in dungeons.
- **Correção:** As proposed: return early in respawnCurrentZone unless ?debug, and hide #btn-respawn unless ?debug.
- **Verificador:** Confirmed: main.js:450-466. syncWithScene clears pickups and worldFx (monsters.js:1283-1286), and the dungeon branch rebuilds an undefeated boss. Camps already respawn on their own through _campCooldowns (monsters.js:1749-1767), so gating R loses nothing. R sits next to E (interact), so an accidental press wipes floor loot. Correction: the button existed before (HUD) and is less visible now, not more.

### AUDIT-TOP-Q06 — Quick win: remove the worldFx loop from the pause branch

- **Severidade:** high · **Origem:** audit-revalidated (still_present) PS1/SK2
- **Onde:** `src/main.js:1771`
- **Prova:** MEASURED: Consecration 273 damage and +22 HP, Sanctuary Well 210 and +36 HP in 3 s of emulated pause on HEAD. INFERRED: main.js:1771-1775 `for (...worldFx) { wf.fx?.update?.(dt); ... }` inside `else if (mode !== 'playing')`. The skill closures in those fx.update calls run hitMonstersInBox and heal the player.
- **Impacto:** Pause, menu, inventory and map become a free damage-and-heal window.
- **Correção:** Delete main.js:1771-1775 (the hitstop branch already freezes worldFx). If the ambient look matters, add `entry.gameplay = true` to the zone spawns and skip those entries in this loop.
- **Verificador:** MEASURED: pause_exploit numbers above. Read main.js:1771-1775. Deleting the loop freezes the zones during pause, which is what a pause should do. Floating texts and the camera keep updating.

### AUDIT-TOP-Q09 — Quick win: hero select keeps the HP/resource ratio and cooldowns, and is blocked when dead or in combat

- **Severidade:** high · **Origem:** audit-revalidated (changed) PG4/GF4/UX2
- **Onde:** `src/main.js:858`
- **Prova:** MEASURED: HP 12/188 became 188/188 and resource 31 became 100 after Tab and reconfirm. INFERRED: ESC no longer opens select (main.js:1261-1277), which is the 'changed' part. main.js:858-859 `player.hp = player.maxHp; player.resource = player.maxResource;`. createPlayer at 806 resets skill cooldowns. The toggleSelect branch at main.js:1434-1452 and onOpenSelect at 1215 have no hp or aggro guard.
- **Impacto:** Tab is a free full heal and cooldown reset in the middle of a boss fight, and a free revive while dead.
- **Correção:** openHeroSelect: `if (hasEnteredArena && (player.hp <= 0 || reviveTimer > 0 || monsterManager.monsters.some(m => m.hp > 0 && m.aggroed && Math.hypot(m.wx - player.wx, m.wz - player.wz) < 420))) { hud.showBanner('Não é possível trocar agora', 1200); return; }`. In enterWithHero's prevPlayer branch, replace 858-859 with ratio-preserving hp/resource (Math.max(1, ...)) and copy cooldowns by skill key plus blinkCooldown from prevPlayer.
- **Verificador:** Confirmed at main.js:858-859 and 1434-1452. Two changes to the fix: put the guard once inside openHeroSelect (main.js:505), which covers both Tab and the menu's Switch Hero (onOpenSelect). Also use a distance-bounded aggro test, because monsters that fail to leash home can keep aggroed=true, and an unbounded `some(m => m.aggroed)` could block switching for good.

### AUDIT-TOP-Q10 — Quick win: do not discard activeDraft/pendingDrafts on hero select or continue

- **Severidade:** high · **Origem:** audit-revalidated (still_present) PGM2/GFM2
- **Onde:** `src/main.js:815`
- **Prova:** INFERRED: enterWithHero main.js:815-817 `activeDraft = null; pendingDrafts.length = 0; hud.hideUpgrades();` runs on every entry, mid-run too. continueSavedRun main.js:918-920 does the same. openUpgradeDraft (main.js:281-312) does not change mode, so Tab works while the dock is open.
- **Impacto:** Upgrade picks, and L5/L10 masteries that are only offered once, disappear for good.
- **Correção:** Smallest complete fix: in openHeroSelect, return with a banner when `hasEnteredArena && (activeDraft || pendingDrafts.length)`. This covers both Tab and the menu button. Preserving and re-opening drafts across a swap can come later.
- **Verificador:** Confirmed for enterWithHero (main.js:815-817). The continueSavedRun part (918-920) is moot: it only runs from the title or a fresh page, where activeDraft is already null. The 'smallest version' as written (ignore toggleSelect) misses the menu's Switch Hero button, which calls openHeroSelect directly (main.js:1215).

### AUDIT-TOP-Q11 — Quick win: save pending drafts, plus a safety net for masteries 5/10

- **Severidade:** high · **Origem:** audit-revalidated (still_present) PG1
- **Onde:** `src/game/upgrades.js:1049`
- **Prova:** INFERRED: grep finds no draft field in storage.js. upgrades.js:1049 offers a mastery only when crossing a level: `if ((lvl === 5 || lvl === 10) && !player.masteries?.[lvl])`. main.js onLevelUpDraft (399-402) saves before the cards are rolled.
- **Impacto:** Reloading or closing the tab with a draft open loses it, and a missed L5/L10 mastery never comes back.
- **Correção:** buildCampaignSnapshot: add `pendingDrafts: [activeDraft, ...pendingDrafts].filter(Boolean).map(d => ({reason: d.reason, level: d.level, isMastery: d.isMastery, dungeonId: d.dungeonId}))` and let sanitizeCampaignRun keep it. In continueSavedRun, after restoreRunData, re-open them. Safety net (continue and hero swap): `for (const l of [5,10]) if (player.level >= l && !player.masteries[l]) combatCtx.onMasteryDraft(l, player.rollMasteries(l));`.
- **Verificador:** INFERRED: grep finds no draft field in storage.js. The mastery offer only fires when the level is crossed (upgrades.js:1048-1049). Order matters: the safety net must run after Q12's per-hero mastery filter, or a foreign masteries[5] keeps blocking the offer.

### AUDIT-TOP-Q13 — Quick win: confirm NEW RUN, copy the save to _prev before erasing, and make Enter focus Continue

- **Severidade:** high · **Origem:** audit-revalidated (still_present) WD03/AR3
- **Onde:** `src/main.js:831`
- **Prova:** MEASURED: level 7 / 999 gold became level 1 / 0 gold in 2 clicks, with no backup key. INFERRED: main.js:831 clearCampaignRun() on first entry. hud.js:4839-4843 btnPlay goes straight to onStartGame. hud.js:4995 starts NEW RUN on Enter unless Continue has focus, and nothing focuses Continue.
- **Impacto:** Hours of campaign lost in two clicks or one Enter press.
- **Correção:** hud.js:4839: if a saved run exists, show a confirm (window.confirm as the first version: 'Isto apaga sua run (herói X, Nv. Y). Continuar?') before onStartGame. main.js:831: `const prev = localStorage.getItem('genesis_rpg_run_save_v1'); if (prev) localStorage.setItem('genesis_rpg_run_save_v1_prev', prev);` before clearCampaignRun(). In showTitle, call dom.btnContinue.focus() when a save exists, and change hud.js:4995 so Enter triggers Continue in that case.
- **Verificador:** INFERRED: hud.js:4839-4843 and 4995 go to onStartGame → openHeroSelect (main.js:946), and confirming there calls enterWithHero → clearCampaignRun (main.js:831). The key is 'genesis_rpg_run_save_v1' (storage.js:4).

### COMBAT-BALANCE-1 — Trash mobs became damage sponges: 23-26 basic hits per level-1 slime for 4 of 6 heroes

- **Severidade:** high · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:595`
- **Prova:** MEASURED (node harness, real createPlayer + skills + createMonsterManager, 60 s at 60 fps, target pinned in place, scripts at /private/tmp/claude-501/s/584906860767/scratchpad/review-combat/dps.mjs). Swings per second before -> after: knight 2.87->2.32, mage 3.17->2.52, ranger 3.02->2.42, paladin 1.95->1.58, necro 2.87->2.32, cleric 3.02->2.42. Basic hits to kill a slime (145->335 HP) before -> after: knight 10->23, mage 11->26, ranger 11->26, cleric 11->26, paladin 5->12, necro 5->9. Skeleton (210->485 HP): knight 14->33, mage/ranger/cleric 16->37. Single-target time to kill with the full skill rotation, slime: knight 3.25->9.9 s, mage 2.95->7.5, ranger 2.8->9.1, cleric ~2.2->5.9, paladin 1.6->3.4, necro 1.9->3.0. Skeleton: knight 5.0->14.5 s, ranger 3.8->12.9 s. Times got 2.7-3.1x longer because HP x2.3 (monsters.js:335,382,435,488,541,595,646) stacks with slower basic attacks (skills.js startKnightSlash 0.46->0.56 s, etc.) and skill cooldowns +38%. A full Emerald loop (6 mobs, 2,990 HP) now takes 84 s of pure fighting for a Knight, versus 32 s before.
- **Impacto:** The 'grindy' feel turns into hitting one slime 23-26 times. Knight, Ranger, Mage and Cleric feel miserable. This is the exact '6-hit slime with a slow attack' failure, at four times the hit count.
- **Correção:** Keep the slower attack speed and the longer cooldowns, and lower the HP multiplier from about 2.3x to about 1.4x of the old base in the 7 makeX functions. Slime 335/56 -> 205/36 (monsters.js:595), skull 275/48 -> 165/31 (:335), skeleton 485/80 -> 295/50 (:382), cultist 380/62 -> 230/39 (:435), archer 330/52 -> 200/34 (:488), summoner 450/72 -> 275/45 (:541), ghost 325/52 -> 195/34 (:646). Projected: knight slime about 14 hits (about 6 s), 1.8x the old pace, not 3x. Re-run dps.mjs to confirm.
- **Verificador:** MEASURED: reran the reviewer's dps.mjs. First checked that the scratch 'after' copy matches HEAD src (diff -rq: no differences). Knight vs slime: rotation 40.9 -> 35.4 DPS, TTK 3.25 -> 9.93 s. Basic-only: 139 swings in 60 s at 34.8 DPS, so 335 HP takes about 23 hits. Necro TTK 1.9 -> 3.03 s. INFERRED: git diff 5eaedf2 67bd8fe shows all 7 makeX base HP values x2.3 (monsters.js:335,382,435,488,541,595,646) and no damage change. Hero damage does not grow with level (grantPlayerXp only calls recomputePlayerMods), so these level-1 numbers hold until upgrades and gear arrive. The proposed 1.4x HP is arithmetically right (205/15 = about 14 hits).

### PLAYTEST-3 — Quest 2 guides a level-2 hero straight into the Nv. 5-8 zone; repeated deaths

- **Severidade:** high · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/inventory.js:1188`
- **Prova:** MEASURED: claiming quest 1 left the knight at level 2 (129/169 XP), and quest 2 auto-accepted with 'Suba ao Norte → Ashen Outpost' (Nv. 5–8) (12-vane-claimed.png). Following the arrow, the knight (level 2-3, Temper rank 2) died 3 times in about 5 minutes of playtime: twice at Ashen, to the elite Swift Ashen Summoner and its 967-HP Risen Guard summons, and once in the Crypt. Skeletons chased it to the Crypt portal (20-knight-ashen.png, 21-dungeon-enter.png). INFERRED: reaching level 5 needs 846 total XP; at 10-17 XP per EC kill that is about 60 kills, and nothing tells the player to grind first.
- **Impacto:** The new guided tracker points a new player into a zone 3 levels above them. That breaks the 'progressive grind' the owner asked for and feels like a wall rather than a step up.
- **Correção:** Add minLevel: 4 to the crystal_cores entry in QUEST_CHAIN (and 7 for warden). Pass player.level into getQuestSnapshot/resolveQuestGuideFields (inventory.js:1234). While level < minLevel, return the EC guide coords with actionHint `Treine em Emerald Crossing até o Nv. ${minLevel} (você: Nv. ${level})`.
- **Verificador:** Read src/game/inventory.js:1186-1200 and checked the diff. The guide fields and the 'Ashen Outpost (Nv. 5–8)' text were added by the pacing pass (origin is correct). xpRequiredForLevel totals are 100/269/515/846, so a hero is about level 2 after quest 1, which fits the measured 129/169. Elites in Ashen use levelScale 1.4 (overworld.js:1502). Every elite drops one core (monsters.js:2350-2352), and Emerald Crossing has its own elite, Grove Warlock ec_4c at 2385,1900 (overworld.js:1496), so quest 2 could be done in EC. Quest 3 (the Warden in the Ashen crypt) still needs a level gate, so the reviewer's minLevel gate is the right general fix. getQuestSnapshot is called from main.js:616 and 1497, where player is in scope, so passing player.level is cheap.

### UI-SHELL-1 — Quest guide arrow and minimap marker point at overworld coordinates while inside dungeons and Boss Rush; exit-portal guide never displayed

- **Severidade:** high · **Origem:** antigravity-change (new) 
- **Onde:** `src/ui/hud.js:4271`
- **Prova:** MEASURED: in crypt_courtyard (dungeon world 1440x896), player at 240,752. The tracker arrow showed '↘' toward the overworld quest point 1775,1450, and the hint said 'Siga para Leste → Emerald Crossing'. The dungeon minimap drew the golden objective diamond clamped to its bottom-right corner, labelled 'Emerald Crossing · Nv…' (screenshot 05-dungeon.png). Same in boss_rush (06-bossrush.png). INFERRED: main.js:1514 builds a scene-aware minimapGuide (overworld quest, or the dungeon exitPortal). But hud.js:4271 takes `snapshot.questGuide ?? snapshot.minimapGuide`, and main always sends a non-null questGuide. hud.js:4285 also prefers rawQuest.guideWx. So the exit-portal guide never wins, and the renderer's own guide path (renderer.render opts.minimapCanvas) is never fed by main.
- **Impacto:** Inside a dungeon the player sees a gold arrow and minimap marker pointing at an off-map overworld spot, and never gets the 'Portal de Saída' guide the pass meant to add. This defeats the guided-objective feature exactly where navigation is hardest.
- **Correção:** hud.js:4271: `const qGuide = snapshot.minimapGuide !== undefined ? snapshot.minimapGuide : (snapshot.questGuide ?? null);`. hud.js:4285-4286: read only `qGuide?.wx ?? qGuide?.guideWx` (and the wz pair), dropping rawQuest.guideWx. hud.js:4287-4295: otherwise set `latestMinimapGuide = null`. hud.js:4317 hint: when qGuide has no actionHint (the exit-portal guide), use `qGuide.label` ('Portal de Saída') before q.actionHint. hud.js:4329: hide the arrow when `compass` is null instead of showing '→'.
- **Verificador:** Confirmed. INFERRED from HEAD: main.js:1495-1524 builds a scene-aware minimapGuide, which is null or the exitPortal outside the overworld. hud.js:4271 takes questGuide first, and hud.js:4285-4286 prefer rawQuest.guideWx. Inside a dungeon the overworld quest point (1775,1450) therefore always wins. MEASURED via the reviewer's screenshot 05-dungeon.png: inside Cripta do Patio the tracker shows the arrow toward 'Siga para Leste -> Emerald Crossing', and the minimap label reads 'Emerald Crossing · Nv...'. The proposed fix has two gaps. (a) When there are no coordinates, the arrow does not disappear: hud.js:4329 falls back to '→' whenever hintText is non-empty. (b) q.actionHint is checked first in the hint, so inside a dungeon the text still says 'Siga para Leste' while the arrow points at the exit portal.

### WORLD-1 — R key / Respawn button instantly refills every camp, which defeats the new 36-44 s respawn timers

- **Severidade:** high · **Origem:** pre-existing (new) 
- **Onde:** `src/main.js:455`
- **Prova:** MEASURED (node sim importing overworld.js + monsters.js at HEAD): 28 camp mobs after syncWithScene. After killing the 6 Emerald mobs, 22 were alive with 6 cooldowns pending. Running the respawnCurrentZone overworld path (scene._campCooldowns.clear() + syncWithScene) brought it back to 28 at once. INFERRED: KeyR maps to the 'respawn' action (input.js:266), and the menu has #btn-respawn (index.html:1372). Neither has a cooldown or a condition. syncWithScene also empties manager.pickups (monsters.js:1286), so loot on the ground disappears.
- **Impacto:** The pacing pass rests on 2-3 mob camps that come back every 36-44 s. Pressing R after each clear brings back the whole region at once, so XP, gold, materials and cores can be farmed with no wait. That is the 'kill 2000 monsters' loop the owner wanted gone. Pressing R also deletes unpicked drops.
- **Correção:** In respawnCurrentZone, delete the line `scene._campCooldowns?.clear?.();` (main.js:455). syncWithScene already skips spawns whose cooldown is above 0 (monsters.js:1321), so R then only resets living camps and killed ones keep their timers. Optional: hide the overworld branch of R entirely and change the banner text to match.
- **Verificador:** I read src/main.js:450-466 at HEAD. In the overworld branch, respawnCurrentZone calls scene._campCooldowns?.clear?.() and then syncWithScene. syncWithScene skips only ids that still have a cooldown above 0 (monsters.js:1321-1322), so after clear() every killed camp spawns again at once. The action is wired to KeyR (input.js:267) and main.js:1478 runs it with no condition, plus the #btn-respawn menu button. The line was already in 5eaedf2, so it is pre-existing, but it directly undoes the new 36-44 s timers. syncWithScene also empties manager.pickups (monsters.js:1285), so unpicked drops vanish. The proposed fix (delete main.js:455) is the minimal correct change.

### WORLD-M1 — World events (Unstable Rift / Ambush) never spawn their monsters: the 'ENGAGED!' banner shows and nothing happens

- **Severidade:** high · **Origem:** pre-existing (new) 
- **Onde:** `src/world/sceneManager.js:864`
- **Prova:** MEASURED (node, real createSceneManager + createMonsterManager at HEAD): spawnDynamicEvent creates 'evt_emerald_rift_1' at (1856,1504). Player placed 60 px away, one sm.update(0.05). Banners 'WORLD EVENT: UNSTABLE ARCANE RIFT' and 'UNSTABLE ARCANE RIFT ENGAGED!' both fire; monsters before 29, after 29, event mobs 0. Cause (read): sceneManager.js:864 sets activeEvent.spawned = true and then calls monsterManager.spawnDynamicEventEncounters, which starts with `if (!event || event.spawned || event.completed) return [];` (monsters.js:1211). Same code in 5eaedf2.
- **Impacto:** Every 36 s + 75 s, the overworld announces a world event with a portal fx, a banner and a map marker. Walking up shows 'ENGAGED!' with no enemies, the timer runs out, and the event pays nothing (no elite, so no Crystal Core, no chest). It adds on-screen noise and removes one of the two core sources that quest 2 names ('Elites/Rifts').
- **Correção:** Delete `activeEvent.spawned = true;` at sceneManager.js:864. spawnDynamicEventEncounters already sets event.spawned itself (monsters.js:1212), and the following `if (activeEvent.spawned && ...)` completion check still works.

### AUDIT-HIGH-GF3 — Level-up and mastery cards can only be picked with the mouse; a pad player's draft queue never clears

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) GF3
- **Onde:** `src/ui/hud.js:4920`
- **Prova:** INFERRED (code read; not exercised in the browser run because reaching a level-up takes several kills): pickUpgradeByIndex (hud.js:4063) is only called from the dock click handler (hud.js:4920-4925). openUpgradeDraft (main.js:281+) shows the dock while mode stays 'playing', so the draft does not pause (UX3, covered by the top-12 actions). No gamepad bind maps to card choice (gamepad.js:34-47). input.js:219-221 calls preventDefault on Tab in every mode. MEASURED nearby (see AUDIT-HIGH-UX4): no pad button does anything outside mode 'playing'.
- **Impacto:** A pad player levels up but cannot take the upgrade or the L5/L10 mastery, and with the slower XP curve each lost pick is worth more. Mapping card choice to buttons already used in combat would cause accidental picks mid-fight.
- **Correção:** Merge this into UX4. Once 'back' exists, the smallest version without a paused mode: while activeDraft is set and the pad's View button (8, toggleInventory) is held, map X/Y/B (2/3/1) to card 0/1/2. Expose pickUpgradeByIndex on the hud API and consume the press so it never reaches combat. Leave input.js Tab handling alone.
- **Verificador:** Confirmed by reading the code: pickUpgradeByIndex is reached only from the dock click handler (hud.js:4920-4925). There is no keyboard hotkey either, so cards are mouse-only, and openUpgradeDraft (main.js:281) keeps mode 'playing'. This has the same root cause as UX4 (no pad input outside combat), so it should be one task, not two. The proposed Tab change in input.js:219 is unrelated keyboard-focus work and should come out of this fix. Making it depend on UX3 (a paused draft mode) is also more than needed.

### AUDIT-HIGH-SK3 — Necromancer still deals about 2.3x the median DPS; the pacing pass slightly widened the gap

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK3
- **Onde:** `src/game/skills.js:5021`
- **Prova:** MEASURED: the audit's sim_rotation.mjs (60 s rotation, best of 3 distances) on HEAD gives Necro 127.2 single (2.28x the median of 55.8) and 372.2 pack (2.15x the median of 173.45). Knight is 28.1 (0.50x). These match the audit's numbers exactly, so the audit had already measured post-Antigravity code. The same sim on 5eaedf2: Necro 145.0 single (2.12x the median of 68.25), 471.5 pack (2.23x). DoT share of Necro damage rose from 48% to 52%. The pass scaled cooldowns (heroes.js, e.g. plague-miasma 6.4 to 8.8) and basic-attack durations (skull-bolt 0.46 to 0.56) evenly across heroes, but the fixed DoT ticks and blight refresh stayed the same. INFERRED: skull-bolt applies blighted for 3.5 s (skills.js:5040-5041), and the Miasma pulses blighted every 0.44 s (skills.js:5229-5240).
- **Impacto:** Hero choice is lopsided: the Necro clears the new, slower and grindier content far faster than every other class, while the Knight stays at half the median. The slower pacing makes this gap easier to feel.
- **Correção:** Change the stack cap, not the duration: in applyStatusToMonster's blighted branch (skills.js:840), use `Math.min(2, ...)` instead of `Math.min(4, ...)`, and lower skull-bolt damage from 13 to 9 (skills.js:5031). Measured result: about 1.68x median. Close the rest of the gap on Necro skills 3/4/5 one at a time, re-running sim_rotation.mjs after each change. Do this together with SK4.
- **Verificador:** MEASURED: I re-ran sim_rotation.mjs on the HEAD snapshot. Necro is 127.2 single and 372.2 pack. The median single is 55.8 and Knight is 28.3, the same as reported. I then applied the proposed fix in scratch (skull-bolt statusDuration 1.5, Miasma blight 2.0, pulse 0.6): Necro went to 124.3 single (2.23x) and 323.3 pack (1.86x). It barely moves single-target damage, because the skull bolt fires every 0.56 s, so a 1.5 s blight never drops. Blight also stacks to 4, and applyStatusToMonster refreshes it with Math.max (skills.js:835-843). Capping blight at 2 stacks gives 103.6 (1.86x). Adding skull-bolt damage 13 to 9 gives 93.9 single and 288.3 pack (about 1.68x). So the stated fix cannot reach the 1.3x goal. The sim also overstates the DoT share: targets are held at hp 1 and never move, so no DoT is wasted on dead monsters. The 'widened the gap' claim holds only for single target (2.12x to 2.28x); for packs the gap narrowed (2.23x to 2.15x). This is a balance problem that was already there, not a bug, so I lowered it to medium.

### AUDIT-HIGH-SK4 — DoT ticks ignore every damage upgrade; the Plague Apothecary text promises Blight damage it never adds

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK4
- **Onde:** `src/game/skills.js:1312`
- **Prova:** MEASURED (scratch dotscale.mjs on HEAD with the audit harness, 30 s rotation): Necro with dmgMult 1.0 to 1.6 plus spellDamageMult x1.44 gives DoT damage 1907 to 1907 (ratio 1.00) and direct damage 1889 to 4044 (2.14). Knight's total scales 1.61x. INFERRED: skills.js:1312 `if (!isDot && player && !skipUpgradeScale)` skips all multipliers, including the Lich +25%, for DoTs. The ticks at monsters.js:2736 (bleeding), 2763 (poisoned) and 2790 (blighted), plus burning at 2681, use fixed bases times curseMult only. upgrades.js:205 says '+20% Necromancer Spell & Blight damage', but apply() only changes spellDamageMult.
- **Impacto:** Players choose DoT upgrades whose text is false, and DoT builds (Necro, Ranger bleed) flatten out late in the run while direct-damage heroes keep scaling.
- **Correção:** Scale at tick time, which covers every way a status gets applied. In updateMonsterStatuses (monsters.js:2675), after curseMult: `const pp = ctx?.player; const dm = pp?.dmgMult || 1; const spellM = dm * (pp?.mods?.spellDamageMult || 1); const meleeM = dm * (pp?.mods?.meleeDamageMult || 1);` (combatCtx.player is set at main.js:323/811/901). Multiply the burning, poisoned and blighted ticks by spellM and the bleeding tick by meleeM. Ship this together with the SK3 nerf and re-run sim_rotation.mjs. If you defer it, change only the upgrades.js:205 description.
- **Verificador:** Confirmed by reading the code. skills.js:1312 skips every multiplier when isDot is true. The ticks at monsters.js:2681/2736/2763/2790 use fixed bases times curseMult. upgrades.js:205 promises Blight damage, but apply() only multiplies spellDamageMult. This was already there; the pass did not touch the DoT code. The proposed fix has two problems. (1) It passes the multiplier only through applyDamageToMonster's status path (skills.js:1541). Blight is also applied directly through applyStatusToMonster at skills.js:1907, 5240 (the Miasma) and 6163, so those would stay unscaled. (2) It uses spellDamageMult for every status, so Ranger bleed would scale with spell upgrades instead of melee ones.

### AUDIT-HIGH-UX4 — Gamepad cannot close or navigate any menu; pressing A at an NPC soft-locks a pad-only player

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) UX4
- **Onde:** `src/main.js:1455`
- **Prova:** MEASURED (headless Chrome 1280x720, fake standard gamepad via navigator.getGamepads, HUD showed 'XBOX PAD'): on the title screen, A/Menu/RT/Y did nothing (title stayed open). In game, Menu(9) opened #map-overlay, B(1) did not close it, and Menu(9) closed it. Walking to the quest NPC with the stick and pressing A opened #npc-overlay. Then each of buttons 1,2,3,8,9,12,13,14,15,4,5,6,7,0 was pressed: npc-overlay stayed open after every one. INFERRED: processSystemAndQueueActions (main.js:1418-1455) drops every non-toggle action with `if (mode !== 'playing' || transitionState) continue;`. toggleWorldMap/toggleInventory return early when mode==='npc' (main.js:538-545, 637-643). ACTION_BIND_ENTRIES (gamepad.js:34-47) and DEFAULT_GAMEPAD_BINDS (storage.js:89-102) have no back or pause action, so the new #menu-overlay (hero switch, controls, SFX) cannot be reached with a pad either.
- **Impacto:** The game advertises Xbox support and shows a binds screen, but a pad-only player cannot start a run from the title screen, cannot open the pause menu, and gets stuck the first time they talk to the quest NPC. Only the keyboard (Esc) or the mouse gets them out.
- **Correção:** Keep it surgical and reuse what exists. Add ['back','back'] to ACTION_BIND_ENTRIES and `back: 1` to DEFAULT_GAMEPAD_BINDS; B is unbound by default, so nothing in combat conflicts. In main.js processSystemAndQueueActions, handle `act === 'back'` before the line-1455 `continue`, using the same branches as onEscapeCapture: select → closeHeroSelect(), playing → toggleMenu(true), map → toggleWorldMap(false), inventory → toggleInventory(false), npc → closeNpcDialog(), menu → toggleMenu(false). Leave the D-pad focus list for overlays and the title screen as a separate, later step.
- **Verificador:** The facts hold at HEAD (src/ is identical to 67bd8fe). I read the code: processSystemAndQueueActions has `if (mode !== 'playing' || transitionState) continue;` at src/main.js:1455. There is no Escape, back or menu action in gamepad.js ACTION_BIND_ENTRIES (34-47) or in DEFAULT_GAMEPAD_BINDS (storage.js:89-102). Escape is handled only by the keyboard listener onEscapeCapture (main.js:1261-1278). B (button 1) has no bind by default. The pacing pass did not touch gamepad.js or input.js; this was already there before it. I lowered severity because a pad-only player is stopped at the title screen and never reaches the NPC soft-lock. On this desktop-only game the pad is an extra combat input for someone who already has a keyboard, so this is a gap in pad support, not a soft-lock for a real player.

### AUDIT-HIGH-UX8 — UI text is still 7-10px at 1280x720, and 27 of 30 skill descriptions on hero select are cut off with no tooltip

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) UX8
- **Onde:** `styles.css:2262`
- **Prova:** MEASURED (headless Chrome 1280x720, HEAD): in-game HUD after the Antigravity declutter, 39 of 55 visible text elements are under 10px (51 under 11px), median 9.5px, minimum 7.5px (.slot-mouse-badge LMB/RMB/MMB/M4). Hero select: 211 of 242 under 10px, median 8.96px, minimum 7.2px (.mini-k HP/STAMINA/ARMOR/RANGE). .kit-desc/.skill-row-desc render at 8.448px, 27 of 30 are truncated, and 0 have a title attribute. INFERRED: styles.css:2262-2270 is unchanged (`font-size: clamp(8px, 0.66vw, 8.8px); white-space: nowrap; text-overflow: ellipsis`). hud.js:1051/1082/1089 render the descriptions without a title. No --ui scale exists in styles.css or main.js. The Antigravity pass removed HUD buttons but did not touch type sizes.
- **Impacto:** On a desktop monitor the player cannot read what each class's skills do when choosing a hero, and the HUD labels are hard to read. This matters more now that the game asks the player to read objectives, materials and recipes.
- **Correção:** Skip the title step; the rows already have one. Keep only the CSS change at styles.css:2262-2270: remove white-space:nowrap and text-overflow:ellipsis, add `display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;`, and set font-size to `clamp(10px, 0.78vw, 12px)`. Raise .slot-mouse-badge (styles.css:1498) and .mini-k (2189) one class at a time, with a screenshot at 1280x720 after each, because those badges sit in fixed-size slots and can overflow.
- **Verificador:** The small type is real: styles.css:2262-2270 uses `clamp(8px, 0.66vw, 8.8px)`, so descriptions cap at 8.8px even at 1920 wide, with nowrap and ellipsis. 'No tooltip' is wrong, though. hud.js:1047, 1078 and 1085 already put title="${escapeHtml(desc)}" on the parent .skill-row and .kit-summary-row, so hovering the row shows the full text. The reviewer looked for a title on the inner span. The pass did not change any of this.

### AUDIT-TOP-A01 — Top action 1: git and the baseline tag now exist; the build-check fix is uncommitted and there are still no tests

- **Severidade:** medium · **Origem:** audit-revalidated (changed) AR1/ARM1
- **Onde:** `scripts/build.mjs:380`
- **Prova:** MEASURED: git log shows 5eaedf2, 67bd8fe, 7e26bf1; `git tag -n` shows v1.0.0 (annotated) at 67bd8fe; .gitignore has dist/. In committed HEAD, scripts/build.mjs:380-383 still runs `checkBatchSize = 64` (git show 5eaedf2 and HEAD agree). The working tree has an uncommitted per-file `--check` worker (build.mjs:381-391, `git status`: M scripts/build.mjs, ?? scripts/dev/, ?? eslint.config.js), from another job. There is no test/ directory; package.json has check/smoke/golden scripts pointing at scripts/dev/, which is untracked.
- **Impacto:** A rollback point exists now. Until the build fix and checks are committed, `npm run build` at HEAD still passes with syntax errors in 63 of every 64 files.
- **Correção:** Finish and commit the per-file check in build.mjs, after proving it with a deliberately broken file in a scratch copy. Add the node:test suite (upgrades, inventory, storage round-trip, ESM link) as `npm test`, with the crash_contagion and pause_exploit probes as the first regression tests.
- **Verificador:** MEASURED: HEAD build.mjs has checkBatchSize = 64, and the working tree has the uncommitted per-file worker. In scratch, `node --check a.js b.js` with b.js broken exits 0 on node v20.20.2, so only the first file is checked. Tag v1.0.0 is at 67bd8fe.

### AUDIT-TOP-A07 — Top action 7: modifiers, AoE, clones and items still mislead the player

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK5/SK11/PG11/PG10/SK15/SK17/PG18/AN1/EN7/EN16/UX5
- **Onde:** `src/game/skills.js:1584`
- **Prova:** MEASURED on HEAD: with 3× Titan AoE, Heaven's Wrath and Judgement of Dawn reach goes from 110 to 410 px (×3.73) and Lightning Call from 50 to 170 px. ossuary-synergy and prism-devotion give mods.cooldownMult = NaN with unchanged CDs. Cleric holy_bow does 12 damage, the same as censer (the +8% is never applied). INFERRED: see Q15-Q18 for the rest. SK17/EN7/UX5 were not re-checked here.
- **Impacto:** Upgrades that do nothing or do 3× what they say, 5 items whose SOUL/GRACE bonus does nothing, enemies that look like the player's heroes, and dungeon chests that roll gear for other classes.
- **Correção:** Q15 + Q16 + Q17 + Q18.
- **Verificador:** MEASURED: aoe_double.mjs gives 110→410 px (×3.73) and Lightning Call 50→170 px. mods_check.mjs gives cooldownMult NaN with unchanged CDs, and holy_bow and censer both do 12.

### AUDIT-TOP-A08 — Top action 8: render fixed cost and spike caps are untouched

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PR3/PL5/PR10/PR17/PRM1/PR2/PR4/PL6/PR6/PR11/PLM1/PS4/PR5/PL13
- **Onde:** `src/engine/renderer.js:5197`
- **Prova:** INFERRED: the Antigravity renderer diff only added drawMinimap (renderer.js:4103-4410) and minimap glue. renderer.js:5197 still calls the vendor composite(). 2721 still uses Math.hypot per pixel. skills.js:511-521 spawnWorldFx has no budget. skills.js ~1446-1455 still pushes a new hitFlash per hit. monsters.js:1227 still drops the rift portal handle. main.js:1853 renders every frame behind opaque menus. No perf overlay exists. Not re-profiled here.
- **Impacto:** Heavy fights stay at 20-28 fps on an M3 Pro (audit measurement). Fewer enemies on screen after the 28-enemy/13-camp restructure probably lowers the average, but not the spikes (inferred).
- **Correção:** Q22-Q26, starting with a perf overlay (?perf=1) so each step can be measured.
- **Verificador:** INFERRED: the cited lines are unchanged (renderer.js:5196 composite, 2720 hypot, skills.js:511-521 spawnWorldFx with no budget, 1446-1454 hitFlash push, monsters.js:1227 portal handle dropped). Not re-profiled.

### AUDIT-TOP-A09 — Top action 9: no input buffer, no refusal feedback, silent cues

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) GF1/GF13/GF6/GF2/GF7/GF17/GF8/ANM1
- **Onde:** `src/main.js:1488`
- **Prova:** INFERRED: grep finds no input buffer (inputBuffer, bufferedAction, actionBuffer) in src. flushCombatActions (main.js:1488-1496) fires triggerAction once and drops the action if the hero is busy. Basic attacks are now ~20-25% slower (Antigravity), which probably makes dropped clicks more frequent (not measured). Static diff of cue names against CUE_MAP: see Q29. Gamepad aim: see Q30. Hitstop cap: see Q33.
- **Impacto:** Clicks get lost (44-49% in the audit measurement), skills fail on cooldown with no sign, and some skills are silent.
- **Correção:** Q29 + Q30 + Q33, plus a 150-180 ms buffer: keep the last rejected attack or skill key with a timestamp and retry it in flushCombatActions while it is less than 0.18 s old.
- **Verificador:** INFERRED: flushCombatActions (main.js:1488-1496) fires once and drops the action, and there is no buffer. The 44-49% loss figure comes from the audit.

### AUDIT-TOP-A10 — Top action 10: looping effects are still recomputed per pixel every frame (no bake)

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PR1/PL3/PL4/PR12/PR8/PL10/AN19
- **Onde:** `src/engine/renderer.js:4103`
- **Prova:** INFERRED: grep finds no bake or frame cache for pixelfx modules in src/engine. drawFxGroup (renderer.js ~4103) still updates and draws live shaders. Not re-profiled.
- **Impacto:** Monster bodies, auras and braziers still cost about 0.38-0.45 ms each (audit). The new camps (2-3 enemies) lower the count per screen but do not change the cost per enemy.
- **Correção:** Unchanged from the audit: first cut the large glows on skull, ghost, slime and brazier and measure. Then bake frames of meta.loop modules (no create, angle 0, cropped to bbox) into a per-module cache keyed by quantized t.
- **Verificador:** INFERRED: no bake or cache in src/engine. Not profiled.

### AUDIT-TOP-A11 — Top action 11: combat risk is still hollow (enemies aim at the current position) and the unfair penalties remain

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) EN1/EN3/EN4/EN8/GFM1/SK9/SK6/EN11/SK7/SK10
- **Onde:** `src/game/monsters.js:3413`
- **Prova:** INFERRED: enemy attacks still lock `targetWx: player.wx` at telegraph start with no lead (monsters.js:3413, 3491, 3570, 3655), so strafing in a circle still dodges everything (EN1). GFM1, SK7 and SK10 are confirmed above (Q31, Q32). EN3/EN4/EN8/EN11/SK6/SK9 were not re-checked here. The pacing pass lowered aggro radius and slowed basic attacks, which probably reduces how often enemies are hit-locked (EN3), but nothing was measured.
- **Impacto:** Difficulty comes from monster HP (×2.3) rather than threat, which turns slower fights into longer but still riskless ones.
- **Correção:** As in the audit: partial lead (`targetWx = player.wx + player.vx * windup * 0.5`) plus circles that track for 60% of the wind-up, flinch immunity for melee wind-ups, Q32, a Grace cost on Cleric reflect, boss CC resistance, and Q31.
- **Verificador:** INFERRED: monsters.js:3413-3414 locks targetWx/Wz to player.wx/wz with no lead, and the same pattern appears at the other cited sites.

### AUDIT-TOP-M1 — Fast travel heals to full mid-fight, so fixing hero select alone leaves the free-heal path open

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) WD02
- **Onde:** `src/world/sceneManager.js:604`
- **Prova:** INFERRED: sceneManager.js:604-605 sets `player.hp = player.maxHp; player.resource = player.maxResource;` on every fast travel. In the overworld, the map opens during combat (toggleWorldMap at main.js:538 checks only the mode), and travel buttons are disabled only inside dungeons (hud.js:1312 `canTravel = unlocked && !inDungeon`). onFastTravel (main.js:1009-1022) has no combat or hp check. The top-actions list treats WD02 only through the dead case (Q36).
- **Impacto:** In an elite or event-boss fight, M → TRAVEL gives full HP and resource and an escape with no cost. After Q09 blocks the hero-select heal, this becomes the same exploit through another door, against the risk-and-grind pacing the owner asked for.
- **Correção:** In main.js onFastTravel, return with hud.showBanner('Em combate', 1200) when `player.hp <= 0 || monsterManager.monsters.some(m => m.hp > 0 && m.aggroed && Math.hypot(m.wx - player.wx, m.wz - player.wz) < 420)`. This also covers Q36's dead case. Optionally gray out the travel buttons with the same test when the map opens.

### AUDIT-TOP-Q02 — Quick win: node --check file by file in build.mjs

- **Severidade:** medium · **Origem:** audit-revalidated (changed) ARM1
- **Onde:** `scripts/build.mjs:380`
- **Prova:** MEASURED: committed HEAD still has the 64-file batch (`checkBatchSize = 64`, build.mjs:380). The working tree has the per-file version (build.mjs:381-391), but it is uncommitted.
- **Impacto:** Until committed, a rollback or clean checkout brings back the false-green build.
- **Correção:** Commit the existing working-tree change once it is verified (copy the project to scratch, add a .js with a syntax error, and confirm the build fails).
- **Verificador:** MEASURED: the multi-file --check false-green reproduced (exit 0 with a broken second file). The working-tree fix is uncommitted (git diff --stat: scripts/build.mjs +41/-10).

### AUDIT-TOP-Q07 — Quick win: dynamic event timers advance only when a player is passed

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PSM1
- **Onde:** `src/world/sceneManager.js:850`
- **Prova:** INFERRED: sceneManager.js:850-856 `if (!activeEvent) { eventCooldown -= dt; if (eventCooldown <= 0) spawnDynamicEvent(ctx); } else if (!activeEvent.completed) { activeEvent.timeLeft = Math.max(0, activeEvent.timeLeft - dt);` with no player check. The pause, title, select and transition branches all call update(dt, null, ...).
- **Impacto:** Events start and run out while the map or menu is open.
- **Correção:** Wrap the event block (sceneManager.js:850 through the expiry ~892) in `if (player) { ... }`.
- **Verificador:** INFERRED: sceneManager.js:850-856 decrements eventCooldown and timeLeft with no player check, and every non-playing branch passes player=null. Wrapping in `if (player)` also stops the timers during hitstop (dt*0.25), which is harmless.

### AUDIT-TOP-Q08 — Quick win: blur → toggleMenu(true); visibilitychange mutes music and ambience

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PSM2/PS6
- **Onde:** `src/game/input.js:351`
- **Prova:** INFERRED: input.js:351 `window.addEventListener('blur', clearHeld, ...)` and 354-356 visibilitychange only clear keys. main.js registers neither. toggleMenu now exists (main.js:468) and already calls syncAudioState(), which turns music and ambience off outside 'playing'.
- **Impacto:** Alt+Tab to another window leaves the hero standing still while monsters hit them, and hidden-tab audio stutters.
- **Correção:** In main.js, next to the other listeners: `const onBlur = () => { if (mode === 'playing' && !transitionState) toggleMenu(true); }; window.addEventListener('blur', onBlur); document.addEventListener('visibilitychange', () => { if (document.hidden) onBlur(); });` and remove both in beforeunload. Going through toggleMenu fixes the audio (PS6) at the same time.
- **Verificador:** INFERRED: only input.js:351/354 listen for blur and visibilitychange, and they only clear held keys. toggleMenu (main.js:468) is guarded for the title and select screens and calls syncAudioState. rAF already stops in hidden tabs, so window blur (Alt+Tab with the tab still visible) is the case that matters, and the visibilitychange part is mostly for audio.

### AUDIT-TOP-Q12 — Quick win: switching hero does not sell class gear when the backpack is full

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PGM1/PG2
- **Onde:** `src/main.js:850`
- **Prova:** INFERRED: main.js:850-856 calls giveItemToPlayer for off-class equipped gear, and inventory.js:846-851 auto-salvages it into gold when backpack.length >= MAX_BACKPACK_SIZE. main.js:840-848 restores prevRun.masteries and upgrades with no hero filter.
- **Impacto:** A legendary weapon can turn into ~110 gold in silence during a class swap, and the new class inherits the wrong masteries.
- **Correção:** Do not overflow. In the swap, when prevPlayer.id !== id, count the off-class equipped items. If that is more than MAX_BACKPACK_SIZE - backpack.length, refuse the swap with a banner ('Libere N espaços na mochila') before createPlayer runs. Keep the mastery and upgrade filter: `MASTERY_BY_ID[m]?.hero === id` and `['all', id].includes(UPGRADE_BY_ID[u.id]?.hero)`.
- **Verificador:** The bug is confirmed (main.js:850-856 calls giveItemToPlayer, which auto-salvages at inventory.js:846-851). A banner does fire, but the 'READY' banner right after hides it. The proposed fix is unsafe: an overflow push past MAX_BACKPACK_SIZE is silently cut by exportRunData (heroes.js:1075 `.slice(0, MAX_BACKPACK_SIZE)`), restoreRunData (heroes.js:1123) and sanitizeCampaignRun (storage.js:420 `.slice(0,16)`). The item would vanish at the next 3 s autosave with no banner, which is worse than salvage.

### AUDIT-TOP-Q14 — Quick win: opts.noSalvage for quests and the Mystery Box, plus a 2-click confirm on Salvage for rare+

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PG7/UX6
- **Onde:** `src/game/inventory.js:846`
- **Prova:** INFERRED: claimQuest calls giveItemToPlayer at inventory.js:1471; mystery_gear does the same at 1153. With a full backpack, giveItemToPlayer auto-salvages to gold (846-851). The salvage button '+Xg' (hud.js:1610) calls main.js:1041 onSalvageItem → player.salvageItem with no confirm.
- **Impacto:** The only legendary rune (quest reward) or a paid Mystery Box item can turn into gold, and one stray click destroys a legendary.
- **Correção:** Refuse before charging or claiming. In the mystery_gear branch and in claimQuest, check the target slot first: `if (player.equipment[slot] && player.backpack.length >= MAX_BACKPACK_SIZE) return { ok:false, reason:'pack_full' }`, and show a banner. Keep the 2-click confirm on Salvage for rare+.
- **Verificador:** Confirmed: inventory.js:1153 (mystery_gear) and 1471 (quest reward) call giveItemToPlayer, which auto-salvages when the pack is full. The noSalvage overflow fix is unsafe for the same reason as Q12: exportRunData and sanitize slice the backpack to 16, so the item disappears at the next autosave.

### AUDIT-TOP-Q15 — Quick win: remove the duplicated `* aoeRad` from the radius arguments

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK5
- **Onde:** `src/game/skills.js:1584`
- **Prova:** MEASURED: 110 px → 410 px (×3.73) with 3× Titan AoE (aoeRadiusMult 1.953). INFERRED: hitMonstersInBox already applies `aoeRadMult = hitOpts?.isAoe ? mods.aoeRadiusMult : 1` (skills.js:1584). grep finds 33 'aoeRad,' occurrences and 36 'isAoe: true'. The 16 calls listed in the audit's aoe_double.mjs still pass pre-multiplied radii.
- **Impacto:** Titan AoE stacks quadratically: screen-wide nukes with a small VFX.
- **Correção:** For each hitMonstersInBox call that passes both `N * aoeRad` and isAoe:true, drop `* aoeRad` from the rangeX/rangeZ arguments only (keep it for the VFX size). Rerun aoe_double.mjs and expect ×1.95.
- **Verificador:** MEASURED: rerun gives aoeRadiusMult 1.953, so the reach should be ×1.95 but is ×3.73. skills.js:1584-1586 already multiplies when isAoe is set.

### AUDIT-TOP-Q16 — Quick win: cooldownMult: 1 in createDefaultMods, dmgMult recomputed after stances, maxResource applied from gear

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK11/PG11/PG10
- **Onde:** `src/game/upgrades.js:773`
- **Prova:** MEASURED: mods.cooldownMult = NaN after ossuary-synergy and prism-devotion, and CDs stay [6.6, 8.8, 11.8] and [6.2, 10, 12.4]. holy_bow and censer both do 12 basic damage. INFERRED: upgrades.js:224 and 256 do `mods.cooldownMult *= 0.9`. createDefaultMods has no cooldownMult. Line 773 reads gear only. Line 821 `mods.dmgMult *= 1.08` runs after line 771 computes player.dmgMult. inventory.js:96-106 normalizeBonuses drops maxResource (the templates at 517, 557, 587, 607, 637 set it).
- **Impacto:** Two upgrade cards and five items do nothing.
- **Correção:** Add `cooldownMult: 1` to createDefaultMods. Line 773: `player.cooldownMult = Number(Math.max(0.45, (gear?.cooldownMult ?? 1) * (mods.cooldownMult ?? 1)).toFixed(3));`. After the stance block (~821), recompute player.dmgMult with the line-771 formula. inventory.js:96: add `maxResource: Math.round(raw.maxResource ?? 0)`, sum it in computeGearStats, and add it to maxResource in recomputePlayerMods.
- **Verificador:** MEASURED: NaN cooldownMult, CDs [6.6, 8.8, 11.8] and [6.2, 10, 12.4] unchanged, holy_bow = censer = 12. INFERRED: upgrades.js:773 reads gear only, createDefaultMods (706) has no cooldownMult, mods are rebuilt fresh on each recompute (744) so the stance bonus does not compound, and normalizeBonuses (inventory.js:96-106) has no maxResource.

### AUDIT-TOP-Q18 — Quick win: remove the ORGANIC_HERO_IDS fallback on attachment in blitPosed

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) AN1
- **Onde:** `src/engine/renderer.js:2160`
- **Prova:** INFERRED: renderer.js:2160-2164 picks the organic hero when `ORGANIC_HERO_IDS.has(opts.attachment)`. The monster branch passes `attachment: d.weaponType` (5100), and monsters.js:520 (archer) and 915 (overlord) still set weaponType 'ranger' and 'knight'.
- **Impacto:** Briar Archer and Tempest Overlord are drawn as exact copies of the player's Ranger and Knight.
- **Correção:** renderer.js:2160: `const heroKey = ORGANIC_HERO_IDS.has(opts.heroId) ? opts.heroId : null;` (players and ghosts already pass heroId).
- **Verificador:** INFERRED: checked all 4 blitPosed callers. The NPC caller (renderer.js:4995) uses attachment npc_*. Player and ghost callers (5035, 5052) pass heroId. Only the monster caller (5093, attachment: d.weaponType) relies on the attachment fallback, so removing it is safe. Companions use drawCompanion, not blitPosed.

### AUDIT-TOP-Q19 — Quick win: gate the Boss Rush shrine with the title's rule, and give the draft only on the first clear

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PG15/WD13
- **Onde:** `src/world/sceneManager.js:643`
- **Prova:** INFERRED: sceneManager.js:643-650 `if (hit.kind === 'boss_shrine') { ctx.requestEnterBossRush(hit.ref) ...` has no unlock check. Neither does main.js:378 requestEnterBossRush or 1139 onStartBossRush. onBossRushCleared (main.js:404-412) calls openUpgradeDraft on every clear.
- **Impacto:** Boss Rush (legendary + cores + a draft) can be farmed from level 1 by walking to the shrine.
- **Correção:** In main.js requestEnterBossRush, return early with hud.showBanner('Limpe as 3 masmorras', 1500) unless `sceneManager.unlockedTorment >= 3 || sceneManager.clearedDungeons.size >= 3 || records.unlockedTorment >= 3`. In onBossRushCleared, open the draft only when records.bossRushBestSec was unset before this clear.
- **Verificador:** INFERRED: sceneManager.js:643-650 and main.js:378 have no unlock check (only the title and map buttons check bossRushUnlocked, hud.js:3439/3442). Worse than stated: onBossRushCleared (main.js:415) writes `unlockedTorment: Math.max(3, ...)` into records, so one early clear also unlocks Torment III.

### AUDIT-TOP-Q20 — Quick win: summoner minions give XP and coins ×0.15, no hearts or mana, and summoning is capped at 6

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) EN5
- **Onde:** `src/game/monsters.js:2342`
- **Prova:** INFERRED: monsters.js:3466-3467 re-summons whenever aliveMinions < 2. minion.isSummoned (3798) only blocks gear and materials (2360). XP and coins (2341-2342) and the 44% heart/mana drop (2343-2348) still apply. Five elite summoners remain in the restructured overworld (overworld.js:1502, 1510, 1519, 1526, 1533). The global ~45% XP cut keeps the ratio the same, so the summoner is still the best XP per minute with no risk.
- **Impacto:** The safe AFK farm skips the progressive grind the owner asked for.
- **Correção:** At monsters.js:2337-2348, when m.isSummoned: multiply xpVal and coinVal by 0.15 and skip the heart/mana roll. At 3466, add `&& (m.summonsLeft ??= 6) > 0` and decrement when the summon fires.
- **Verificador:** INFERRED: monsters.js:3466-3467 re-summons when fewer than 2 minions are alive. isSummoned only gates materials (2360). XP, coins and the 44% heart/mana drop (2333-2348) apply to minions. Minions are created with aggroed=true (3800), so the farm is not literally riskless. The XP-per-minute claim is unmeasured.

### AUDIT-TOP-Q21 — Quick win: replace the 0.12*t legendary shortcut with weights

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PG6
- **Onde:** `src/game/inventory.js:691`
- **Prova:** MEASURED: legendary share of rollLootItem(null, 'knight', t) over 100k rolls: T0 4.0%, T1 24.0%, T2 39.9%, T3 52.6%. INFERRED: inventory.js:691-693 `if (t > 0 && Math.random() < 0.12 * t) return 'legendary';` runs before the weights, which also add t*12 to legendary.
- **Impacto:** In Torment, legendary is the most common drop.
- **Correção:** Delete inventory.js:691-693 and keep only the weighted path; re-measure (target about 4% / 8% / 12% / 16%).
- **Verificador:** MEASURED: T0 3.9%, T1 23.9%, T2 39.7%, T3 52.5%, matching the reviewer.

### AUDIT-TOP-Q22 — Quick win: local Uint32 composite in renderer.js

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) PR3/PL5
- **Onde:** `src/engine/renderer.js:5197`
- **Prova:** INFERRED: `composite(frame, imageData.data, bgSlice, lightK);` at renderer.js:5197 still uses vendor/pixelfx core/fx.js composite (per-channel float writes). The audit measured 3.9 ms vs 1.0 ms.
- **Impacto:** About 2-3 ms per frame lost on every frame, including in menus.
- **Correção:** Add compositeOpaque(frame, out8, bg, lightK) in renderer.js with a Uint32Array view over imageData.data.buffer (created on resize), fast paths for opaque pixels without light and for empty pixels, and integer clamps for the rest. Replace the call at 5197. The audit's reference is genesis-audit/perf/data/composite_bench.mjs.
- **Verificador:** INFERRED: renderer.js:5196 still uses the vendor composite. The ms figures come from the audit and were not re-measured.

### AUDIT-TOP-Q31 — Quick win: blink respects cancelAt, and getting hit before the effect refunds CD and cost

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK10/SK7
- **Onde:** `src/game/skills.js:1848`
- **Prova:** INFERRED: skills.js:1848-1851 blink sets player.action = null with no cancelAt check (the guard branch has one). heroes.js:1512 takeDamage cancels any action except ground-pound without refunding the CD and cost already charged at skills.js ~2064.
- **Impacto:** Ultimates are wasted (cost and full CD) by a blink input or one hit during the wind-up. Longer CDs and higher costs from the pacing pass make that loss bigger.
- **Correção:** Only add at the top of the blink branch (skills.js:~1848): `if (player.action && player.action.kind !== 'atk' && player.action.elapsed < (player.action.cancelAt ?? Infinity)) return false;`. Leave takeDamage as is.
- **Verificador:** The blink part is confirmed. skills.js:1848-1851 clears player.action with no cancelAt check, while the guard branch (1967-1972) has one. The refund-on-hit part changes the stagger design (heroes.js:1512 cancels on purpose) and opens a cast→get-hit→refund loop, so it should be dropped from the quick win.

### AUDIT-TOP-Q32 — Quick win: guardRearmCd of 0.5-0.7 s for parry and reflect

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) GFM1
- **Onde:** `src/game/skills.js:1978`
- **Prova:** INFERRED: skills.js:1978 `player.parryWindow = player.id === 'paladin' ? 0.3 : 0.28;` re-arms on every guard press. grep finds no guardRearmCd.
- **Impacto:** Spamming the guard gives permanent parry and projectile reflect.
- **Correção:** Only arm parryWindow and tryParryProjectiles when `(player.guardRearmCd || 0) <= 0`, then set guardRearmCd = 0.6. Decrement it in heroes.js next to parryWindow.
- **Verificador:** INFERRED: skills.js:1978 and ~1991 re-arm parryWindow on every guard entry, and grep finds no rearm cooldown.

### COMBAT-BALANCE-2 — Damage taken per camp up 3-4x while healing per kill did not change

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:2344`
- **Prova:** MEASURED (camp.mjs: real monster AI attacks a level-1 hero that stands at range and runs the rotation, 6 seeds per cell, same camp composition before and after). ec_forest_cross (skeleton + slime, levelScale 1.1), HP lost before -> after: knight 24->90 of 140, mage 0->78, ranger 15->63, cleric 0->15. Clear time 6.4->17.6 s (knight). ec_island_ruins (ghost + elite cultist) in the Nv. 1-4 zone: runs that ended in death went from 15/36 to 28/36 (mage 3->6, ranger 0->6, cleric 0->6). INFERRED (code): monster damage and attack cadence were not touched. The heart drop is still 22% for 22 HP (monsters.js:2344-2345), which is 4.8 HP expected per kill. Heroes have no passive HP regen outside campfires (heroes.js:1251 is the only regen). Fights got about 3x longer, so damage taken per kill went up about 3x while healing per kill stayed the same.
- **Impacto:** After nearly every camp the player has to walk back to a campfire or use a potion. The Nv. 1-4 elite camp (cultist with 951 HP) kills a level-1 hero that plays carelessly most of the time.
- **Correção:** Apply COMBAT-BALANCE-1 only, then replay before changing heal economy. Changing the heart drop and the ec_4c elite flag is a separate design call (ec_4c was elite before the pass), not part of this fix.
- **Verificador:** MEASURED (read camp_before/after.jsonl): the bot never dodges. It stands still in range and runs the rotation, so HP loss and deaths are worst case. The island-ruins elite already killed this bot before the pass: knight 6/6, paladin 6/6, mage 3/6, 15/36 in total. The elite flag on ec_4c also predates the pass (5eaedf2 overworld.js:1469 has elite: true). So most of the 'Nv. 1-4 elite kills you' part is old; the pass made it worse (28/36). The heart drop of 22% for 22 HP (monsters.js:2344-2345) is confirmed unchanged. The only HP regen is at campfires (heroes.js:1250). The direction is real, but the evidence overstates it.

### COMBAT-BALANCE-3 — Dungeon bosses became damage sponges (Overlord: 109 s of perfect uptime for a Knight)

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:892`
- **Prova:** MEASURED (boss.mjs: real syncWithScene boss, level-1 kit, greedy rotation, boss pinned in place, player invulnerable, so these are best-case times). Boss HP before -> after: Warden 560->1280, Lich 921->2079, Overlord 1654->3717. Time to kill before -> after: Knight 14->37 / 23->62 / 42->109 s. Ranger 12->36 / 20->59 / 37->107 s. Mage 11->31 / 19->51 / 33->92 s. Cleric 9->26 / 10->29 / 26->72 s. Paladin 6->19 / 9->23 / 20->60 s. Necro 5->11 / 8->18 / 12->32 s. INFERRED: with real dodging (about 50-60% uptime) a Knight or Ranger fights the Overlord for 3-3.5 min. The audit (EN10) shows bosses have 3 patterns and phase 2 only speeds them up, so the fight is long and repetitive.
- **Impacto:** Boss fights drag for melee and archer heroes, and the gap between heroes grows (Necro 32 s vs Knight 109 s on the same boss).
- **Correção:** Use about 1.5x the old HP instead of 2.29x in makeBoss: warden 1280+220*b -> 840+150*b (monsters.js:892), lich 1500+250*b -> 990+170*b (:902), overlord 1780+290*b -> 1170+200*b (:912). Projected Overlord time for a Knight is about 72 s best case.
- **Verificador:** Read diff: Warden 560->1280, Lich 660->1500, Overlord 780->1780 base (x2.28-2.29), with posture unchanged (monsters.js:892,902,912). Boss TTKs come from a level-1 kit with no upgrades, so absolute times are an upper bound, but the 2.3x ratio holds. The fix projection (1.5x old) checks out: about 109*1.5/2.29 = 71 s.

### COMBAT-BALANCE-5 — Farming XP rate fell about 3.5x, and one-time chest and quest XP now carries progression

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:2334`
- **Prova:** MEASURED (lvl.mjs: real xpRequiredForLevel, real spawnFromCampSpec HP and elite multipliers, rotation DPS from dps.mjs, 25 s walk per loop, respawn 25 s before vs 38 s after). XP to reach level 5: 590 -> 846. XP per Emerald loop (same 6 mobs): 187 -> 100. Kills to reach level 5: 19 -> 51. Minutes to level 5 by farming only: knight 3.0->15.3, ranger 2.8->15.0, mage 2.6->13.3, cleric 2.6->11.2, paladin 2.6->10.1, necro 2.6->8.9. A Knight farming Emerald earns about 55 XP/min (about 197 before). INFERRED (code): overworld chest XP (overworld.js:1193-1380, 45-160 each, about 1,360 total) and quest rewardXp (inventory.js:1179-1224, 820 total) were not reduced. Together they give about 2,180 XP, enough to reach level 6-7 with no farming. One chest is worth about 10 kills.
- **Impacto:** This works against the owner's goal of a farm/grind RPG. Exploration XP outweighs farming, and the slowest heroes take 5x longer to level by farming.
- **Correção:** Set kill XP to 21/20/14 at monsters.js:2334, and only after the COMBAT-BALANCE-1 HP change. Leave chest XP alone until a replay shows exploration still outweighs farming.
- **Verificador:** Verified: xpRequiredForLevel moved from 80+45(l-1) to 100+65(l-1)+4(l-1)^2 (upgrades.js:701-704). Total XP to reach level 5 went from 590 to 846. Kill XP went from 19/26/28 to 10/14/15 (monsters.js:2334). Chest XP is unchanged at 1,360 over 12 chests (measured by grep, before and after). One claim is wrong: quest rewardXp WAS reduced, from 1,120 to 820 (git show 5eaedf2:src/game/inventory.js). The 2,180 total still reaches level 7 (cumulative 1,795), so the conclusion holds.

### COMBAT-BALANCE-6 — Hero balance gap got wider: Knight skills add +5% DPS and Necro clears 3x faster

- **Severidade:** medium · **Origem:** audit-revalidated (still_present) SK3/SK14
- **Onde:** `src/game/heroes.js:114`
- **Prova:** MEASURED (dps.mjs, level 1, slime target). Basic-attack-only DPS vs full-rotation DPS after the pass: knight 34.1 vs 35.8 (skills add +5%), ranger 32.2 vs 36.6, mage 33.7 vs 43.2, cleric 31.8 vs 54.9, paladin 47.6 vs 64.1, necro 89.7 vs 123.1. Before the pass the Knight's rotation (41.1) was below its basic-only DPS (44.1). Seconds to kill a slime: necro 3.0 and paladin 3.4 vs knight 9.9 and ranger 9.1, a gap of 6-7 s per mob (1.3-1.4 s before). INFERRED: the pass added the same +38% cooldown and +20% cost to every hero, which cut Knight skill casts from 36/27/19 to 27/21/15 per 180 s.
- **Impacto:** The HP increase hits the already weakest heroes hardest. Knight and Ranger players feel the slowdown the most.
- **Correção:** Drop the cooldown rollback. Apply the HP fix from COMBAT-BALANCE-1, then use the audit's damage-side fixes: SK3 (lower Necro Plague Miasma and Skull Bolt damage, skills.js:5209) and SK14 (raise Knight skill damage, heroes.js:113). Leave cooldowns alone.
- **Verificador:** MEASURED (reran dps.mjs): the hero gap did NOT widen in ratio terms. Necro/Knight rotation DPS was 142.1/40.9 = 3.47x before and 123.8/36.0 = 3.44x after. Basic-only DPS was 100.7/44.1 before and 90/34 after. Only the gap in seconds grew, and that comes from the 2.3x HP, which COMBAT-BALANCE-1 already fixes. The imbalance itself is pre-existing (audit SK3/SK14). The proposed fix does not work: the Knight's skills add only about 5% DPS, so restoring the old Knight cooldowns barely changes TTK, and it breaks the uniform pacing the owner asked for.

### DATA-ECONOMY-1 — Material sinks are tiny against a 72% drop rate: materials never gate anything, and bone_shard/ember_dust become dead currency

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:2361`
- **Prova:** MEASURED (node, real inventory.js): maxing all 3 forge lines (rank 0 to 10) costs {slime_gel:12, bone_shard:21, frost_essence:15, ember_dust:15} = 63 materials, against 7,575 gold. INFERRED (code): every non-summoned normal kill drops a material at 72% (monsters.js:2361), and elites/bosses always drop 1-3 (2349-2355, 2270-2276). Only 4 things use materials: forge ranks 2+ (inventory.js:893-911) and two brew recipes (gel and frost only, inventory.js:1020-1045). bone_shard and ember_dust have no use at all once the forge is maxed. About 90 kills cover every material need, while the gold needed (7,575 g) takes several hundred kills.
- **Impacto:** The 'farm/grind materials' loop the owner asked for barely exists. Gold stays the only real bottleneck, the material counters keep climbing with no purpose, and the extra drop per kill adds clutter to the ground and the screen.
- **Correção:** Keep it to one line: monsters.js:2361 `Math.random() < 0.72` to `< 0.35`. That halves material pickups and the banners from DATA-ECONOMY-5 (the clutter the owner complained about) and roughly doubles the kills per material. Offer rank-scaled counts (inventory.js:910) and a bone/ember sink only as options, not as part of this fix.
- **Verificador:** MEASURED (node, real inventory.js at HEAD 7e26bf1): maxing all 3 forge lines costs {slime_gel:12, bone_shard:21, frost_essence:15, ember_dust:15} = 63 materials and 7,575 g. READ: normal kills drop a material at 72% (monsters.js:2361), elites 1-2 always (2353-2359), bosses 2-3 (2270-2276). The quantities are trivial, so that part holds. The headline claim that materials 'never gate anything' is wrong, and DATA-ECONOMY-2 itself contradicts it: the gate is zone access (region materialId, overworld.js:51/66/81/96/111/126), not amount. Once you can reach the biome, the count is filled in a handful of camp clears. The proposed fix bundles three changes: drop rate, rank-scaled counts, and a new material cost on Mystery Box. The last one is a design addition nobody asked for.

### PLAYTEST-1 — Pending level-up blessing is lost on reload / CONTINUE

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/main.js:155`
- **Prova:** MEASURED: knight reached level 3 with the 'LEVEL 3 REACHED' card dock still open and unpicked (screenshots 20-knight-ashen.png, 23-dungeon-fight.png). After reload and CONTINUE: level 3 and upgrades.length 1 (only the level-2 pick), and #upgrade-dock is hidden (25-continued.png). Level, XP, gold, materials, ranks and gear were all restored. INFERRED: buildCampaignSnapshot (main.js:155-175) never saves activeDraft or pendingDrafts (main.js:118-119).
- **Impacto:** With the slower curve (about 3-4 minutes per level) every blessing is worth more, and a player who ignores the dock mid-fight and reloads loses it for good with no message.
- **Correção:** (a) In buildCampaignSnapshot (main.js:155) add pendingDrafts: [activeDraft, ...pendingDrafts].filter(Boolean).map(d => ({ reason: d.reason, level: d.level, dungeonId: d.dungeonId || null, isMastery: !!d.isMastery })). (b) In sanitizeCampaignRun's return object (storage.js ~466) add pendingDrafts: Array.isArray(raw.pendingDrafts) ? raw.pendingDrafts.slice(0, 5).map(d => clonePlain(d, null)).filter(Boolean) : []. (c) At the end of continueSavedRun, after updateHud() (~main.js:939, i.e. after the reset at 918-920), add: for (const d of save.pendingDrafts || []) openUpgradeDraft(d);
- **Verificador:** Read only, no replay. The bug is real. buildCampaignSnapshot (src/main.js:155-175) never saves activeDraft or pendingDrafts (main.js:118-119), and continueSavedRun clears both (main.js:918-920). The proposed fix would still lose the draft, for two reasons. (1) saveCampaignRun and loadCampaignRun pass through sanitizeCampaignRun (src/game/storage.js:388-511), which returns a hard-coded list of fields, so a new pendingDrafts key is dropped silently. (2) The fix restores drafts at about main.js:880, but main.js:918-920 then sets activeDraft = null, empties pendingDrafts and calls hud.hideUpgrades(). Severity lowered to medium: the player loses one unpicked card pick per open dock, and only on reload.

### PLAYTEST-2 — NEW RUN silently overwrites the existing save (no confirmation)

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/main.js:831`
- **Prova:** MEASURED: localStorage genesis_rpg_run_save_v1 held a knight at level 3 with 338g and 7 Bone, and the title showed CONTINUE ('Knight · LVL 3 · Ashen Outpost · 338g'). Clicking NEW RUN and then Confirmar & Jogar gave no prompt, and the save became a knight at level 1. INFERRED: confirmHeroSelection with isFirstEntry calls clearCampaignRun() unconditionally (main.js:831). The NEW RUN handler is hud.js:4839.
- **Impacto:** The game now asks for long grinding sessions, but its biggest and brightest title button wipes the whole campaign (levels, materials, forge ranks, gear) in one misclick.
- **Correção:** hud.js:4839 handler: if (lastSavedRun && !window.confirm('Começar um novo jogo apaga o progresso salvo. Continuar?')) return; Put this before hideTitle(). Leave clearCampaignRun where it is.
- **Verificador:** Read only. The bug is real. hud.js:4839 calls onStartGame -> openHeroSelect, and confirming the hero with isFirstEntry calls clearCampaignRun() (main.js:831) without asking. Severity lowered to medium: wiping the save takes two deliberate clicks on buttons labelled NEW RUN and Confirm, not one misclick. It is still a single-slot save erased with no warning. The hud already holds lastSavedRun (used at hud.js:3906 and 4849), so the fix needs nothing new from main.js.

### PLAYTEST-4 — Necromancer basic attack does ~2.7x the DPS of other heroes; mage lags far behind

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/game/monsters.js:2790`
- **Prova:** MEASURED: training dummy, 15 s of basic attack only at level 1 (dps-results.txt): necromancer 71.1 DPS; knight 26.8, mage 26.5, cleric 26.4, ranger 26.8, paladin 36.5. Field runs with the same bot in Emerald Crossing: necro hit level 2 at 104 s of run time and took 44 damage; cleric had 6 kills at 99 s and took 99; mage hit level 2 at 205 s and took 242. INFERRED: the Skull Bolt (skills.js ~5032, 13 dmg every 0.56 s) applies 'blighted', which ticks 5 x stacks every 0.5 s up to 4 stacks (monsters.js:2790), i.e. up to +40 DPS.
- **Impacto:** The new pacing works for necro but feels like a slog for mage, knight and cleric: time-to-level roughly doubles depending on hero choice.
- **Correção:** Narrow the change to Skull Bolt, for example lower its damage, or skip blight stacking past 2 for basic-attack hits (pass a maxStacks on the skull-bolt projectile spec at skills.js ~5040 and honor it in applyStatusToMonster's blighted branch, skills.js:838-841). Then rerun the 15 s dummy test for all 6 heroes and the necro skill rotation before committing.
- **Verificador:** Read only, did not rerun the dummy test. The math fits the measurement. Skull Bolt does 13 damage every 0.56 s (skills.js:5032, duration in the pacing diff) and applies blighted with up to 4 stacks (skills.js:840). Blight ticks every 0.5 s for max(5, 5*stacks) (monsters.js:2790), so up to 40 DPS, about 23+40 = 63 DPS before crits, against 71 measured. The pacing pass slowed necro the same as the others (0.46->0.56), so the gap is pre-existing. Problem with the proposed fix: blighted also comes from 5 other necro sources (skills.js:5091, 5185, 5240, 5428, 6163), so halving the tick at monsters.js:2790 nerfs every necro skill as well, not just the basic attack.

### PLAYTEST-5 — NPC interact range is 32px (ignores interactRadius 48); stash steals the prompt next to the blacksmith

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/world/sceneManager.js:376`
- **Prova:** MEASURED: at 42px from Comandante Vane, no prompt appeared and E did nothing. I had to nudge to 573,1466 (about 10px) to get 'Talk to Comandante Vane'. Standing at 437,1451 next to Ferreiro Garin, the prompt said 'Open Account Stash'. INFERRED: consider() uses (npc.radius || 32) + 22; NPC radius is 10, so the range is 32, while the NPC definitions set interactRadius: 48 (overworld.js:1435/1451/1467), which is never read.
- **Impacto:** Visiting the blacksmith, alchemist and quest giver is now the core of the farm loop, and each visit starts with some fiddly positioning.
- **Correção:** sceneManager.js:376: maxDist = npc.interactRadius ?? ((npc.radius || 32) + 22). Also give NPCs priority 1 at sceneManager.js:377, or the stash priority 3 at sceneManager.js:361, so a talkable NPC beats the stash when both are in range.
- **Verificador:** Read only and recomputed the distances. consider() uses (npc.radius || 32) + 22, NPC radius is 10, so the range is 32 (sceneManager.js:376). interactRadius 48 in overworld.js:1435/1451/1467 is never read. The ring renderer reads the prompt object's interactRadius, which is hard-coded to 24 at sceneManager.js:300. Blacksmith is at 416,1418 and the stash at 472,1452. At 437,1451 the blacksmith is 39 away (out of range 32) and the stash is 35 away (in range 53), so the stash prompt shows. With only the proposed change, the blacksmith comes into range (39 < 48), but both share priority 2 and the score is priority*100 + distance: stash 235 beats blacksmith 239. The stash still steals the prompt at that spot.

### PLAYTEST-7 — 'RESPAWN ACAMPAMENTOS [R]' in the menu instantly resets all camp timers

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/main.js:450`
- **Prova:** MEASURED: the ESC menu shows a full-width 'RESPAWN ACAMPAMENTOS [R]' button (19-esc-menu.png; index.html:1372). INFERRED: respawnCurrentZone() clears scene._campCooldowns and resyncs monsters (main.js:455-456), skipping the 36-44 s campRespawnSec the pacing pass set per camp. The R key does the same mid-play and sits right next to E (interact).
- **Impacto:** An old wave-mode debug action is now presented as a feature. It cancels the deliberate camp-respawn pacing, and pressing R by accident (next to E) refills every camp around the player.
- **Correção:** Remove #btn-respawn from the menu, and in processSystemAndQueueActions (main.js:1478) ignore 'respawn' while sceneManager.isOverworld, or gate it behind a dev flag. Keep the dungeon reset only if it is wanted.
- **Verificador:** Read the code. KeyR -> 'respawn' (src/game/input.js:266-267) -> respawnCurrentZone (main.js:1478 -> 450), which clears scene._campCooldowns and resyncs the overworld camps. That skips the 36-44 s campRespawnSec set in overworld.js. The pacing pass moved the button into the menu and relabelled it 'Respawn Acampamentos [R]' (index.html:1372 in the diff), so it now reads as a real feature. In dungeons the same key also resets every enemy before the boss dies (main.js:459-462).

### UI-SHELL-2 — R hotkey (and menu button) instantly heals all enemies to full HP, including a dungeon boss mid-fight

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/game/input.js:266`
- **Prova:** MEASURED: overworld, 6 of 28 camp enemies set to 1 HP, press R → banner 'WORLD CAMPS RESPAWNED', 28 enemies with 0 below max HP. Dungeon crypt_courtyard: skull/cultist at 1 HP, press R → skull 275, cultist 380 (full). INFERRED: input.js:266 maps KeyR → 'respawn' → main.js:450 respawnCurrentZone() clears _campCooldowns (38 s default, monsters.js:2389) and calls syncWithScene from anywhere, mid-combat. The pass now advertises it as 'Respawn Acampamentos [R]' in the menu, but in dungeons it resets the dungeon too.
- **Impacto:** With monster HP now about 2.3x, one stray R (a key next to E/Q/4) wipes a long fight's progress, including a boss. It also lets players skip every camp respawn timer, which breaks the farm/grind pacing the pass was built for.
- **Correção:** Delete the `else if (canon === 'KeyR') { actionQueue.push('respawn'); }` branch at input.js:266-267. In index.html:1372-1373, drop '(R)' from the title and '[R]' from the label. Nothing else.
- **Verificador:** Real but pre-existing and deliberate. 5eaedf2 already had input.js:266 KeyR -> 'respawn', the same respawnCurrentZone, and an HUD button titled 'Respawn Wave (R)'. INFERRED: syncWithScene clears manager.monsters (monsters.js ~1283) and rebuilds the list, so every enemy returns at full HP. That includes a dungeon boss until scene.bossDefeated (main.js:459). The pass made it worse because HP is about 2.3x, but the pass did not add it. Medium, not high. The fix of removing the hotkey is right. The 'overworld only' option is a separate design change and should not ride along.

### UI-SHELL-4 — Timed world events disappeared from the minimap

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/engine/renderer.js:4266`
- **Prova:** INFERRED: the new drawMinimap (renderer.js:4146-4404) draws only terrain, dungeon portals, 3 main NPCs, bosses, the player and the quest guide. The old minimap (hud renderMapCanvas, isWorldMap=false) drew data.events with a pulsing ring, plus campfires and chests. sceneManager still sends `events` with timeLeft and announces them with the banner 'WORLD EVENT: …' (sceneManager.js ~771). Not reproduced live (I did not trigger an event).
- **Impacto:** A timed world event is announced, but the only way to find it is to open the M map (which pauses the game), so it often expires before the player gets there.
- **Correção:** In renderer drawMinimap, after step 3 (bosses), add a short loop over `data.events` that draws a pulsing ring at toPx(ev.wx, ev.wz), copied from the old renderMapCanvas events block. Leave campfires and chests out if the declutter is intended.
- **Verificador:** INFERRED from HEAD: renderer.js drawMinimap (export at 4150) has steps 1-5 for portals, NPCs, bosses, player and guide, and no events. At 5eaedf2, renderer had no exported drawMinimap, so the HUD minimap used hud renderMapCanvas. That function still draws data.events with a pulsing ring (hud.js:3321-3345), but now only the M world map uses it. sceneManager.js:964 still sends `events`, and sceneManager.js:771 announces 'WORLD EVENT: ...'. The only other indicator is the in-world beacon, drawn when it is on camera (renderer.js:4697/4812). Not reproduced live.

### WORLD-3 — Dungeon level labels are one band above their monster stats; the Crypt (Nv. 6-9) is weaker than Emerald (Nv. 1-4)

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/world/dungeons.js:35`
- **Prova:** MEASURED (createMonsterManager().syncWithScene on each scene at HEAD): Crypt 'Nv. 6-9' (levelScale 1.0): skull 275 HP, cultist 380 HP. Emerald 'Nv. 1-4' outside: slime 335, skeleton 534. Ashen 'Nv. 5-8' outside the Crypt: skeleton 706, skull 436. Catacombs 'Nv. 10-13' (1.35): skull 436 (same as Ashen), skeleton 763, while the Frostwatch 'Nv. 9-12' skeleton has 1000. Sanctum 'Nv. 14-17' (1.75): skeleton 1269, cultist 991, while the Storm Citadel 'Nv. 13-16' skeleton has 2245. Also, the quest hint says 'Storm Citadel · Nv. 12–15' (inventory.js:1272), while the region says 'Nv. 13–16' (overworld.js:78).
- **Impacto:** The new level badge tells the player the dungeon is the next step up, but its mobs are softer than the open zone around its entrance. 'Progression' inside dungeons feels backwards, and the labels lose credibility.
- **Correção:** Raise the three dungeon levelScale values so they sit at or above their surrounding zone: crypt_courtyard 1.0→1.3 (dungeons.js:35), frozen_catacombs 1.35→1.55 (:93), storm_sanctum 1.75→1.85 (:150). Boss HP (makeBoss uses max(1, levelScale*0.85)) and mimic loot follow automatically. Re-check one clear per dungeon. Also change the zoneHint at inventory.js:1272 to 'Nv. 13–16'.
- **Verificador:** The dungeon levelScale values (1.0/1.35/1.75/1.5) are unchanged from 5eaedf2. The pass only added the levelRange labels (dungeons.js:26/84/141/203), and those labels now promise more than the stats give. HP is (base + (wave-1)*48) * levelScale, with wave = round((ls-1)*4)+1 (monsters.js:1161, 334-335). A Crypt monster at ls 1.0 is therefore wave 1 × 1.0, the same tier as Emerald's ls 1.0-1.1 camps. That matches the reviewer's numbers. The zoneHint mismatch is real: src/game/inventory.js:1272 says 'Nv. 12–15', while overworld.js:78 says 'Nv. 13–16' (the file is src/game/inventory.js, not ui). The fix is acceptable, but levelScale also drives vanguard and boss damageMult (monsters.js:939, the per-kind `damageMult: scale`), chest and mimic xp/coins (dungeons.js:584-723) and kill XP. The Crypt (quest 3) gets about +17% boss damage and +30% mob damage. Re-check one Crypt clear at level ~6.

### WORLD-4 — Camp mobs respawn inside aggro range (42 px guard), so a camp refills on top of the player mid-farm

- **Severidade:** medium · **Origem:** pre-existing (new) 
- **Onde:** `src/game/monsters.js:1756`
- **Prova:** MEASURED (node sim: ec_1a killed, player standing 60 px from its home, mm.update stepped at 0.1 s): ec_1a reappeared at t=35.9 s, 60 px from the player, inside its 150 px aggroRadius. The only guard is `Math.hypot(...) < 42` (monsters.js:1756). Respawn is per mob (monsters.js:2389), not per camp, so in a 2-3 mob camp the first kill comes back while the player is still fighting the last one.
- **Impacto:** Standing in a camp gives an endless trickle of mobs popping in with a poof right next to the player. That is the on-screen clutter and nonstop combat the owner asked to remove, and it also makes AFK-style camp farming easy.
- **Correção:** In the cooldown loop (monsters.js:1755-1757), change the guard to `< (spec.aggroRadius || 150) + 60` so a mob waits (the existing 2 s re-check) until the player has left the camp. Optional and still small: also wait while any mob with the same campId is alive.
- **Verificador:** Re-ran their resp.mjs: ec_1a came back at t=35.9 s, 60 px from the player and inside its aggroRadius of 150. The guard is `< 42` at monsters.js:1756, unchanged from 5eaedf2 (it was :1671 there), so the issue is pre-existing. The new 2-3 mob camps with per-mob 36-44 s timers (monsters.js:2389) make it noticeable. The fix (guard = aggroRadius + 60, reusing the existing 2 s re-check) is surgical and only delays spawns.

### WORLD-5 — XP per camp clear barely grows across bands while XP needed per band nearly triples

- **Severidade:** medium · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:2333`
- **Prova:** MEASURED (node: current campSpawns × the kill-XP formula at monsters.js:2333-2337 × xpRequiredForLevel): XP for one full clear of each region: Emerald 93 (6 mobs), Ashen 99 (5), Frostwatch 113 (5), Dunes 124, Storm 156, Mire 137. XP to cross each band: Lv1→5 = 846, Lv5→9 = 2334, Lv9→13 = 4334, Lv15→19 = 8294. That comes to 9, 24, 38 and 60 full clears respectively. Even with zero kill time, the respawn timers alone put Ashen at ≥17 min and Mire at ≥44 min. Kill XP scales only linearly with levelScale (1.0→1.9), while the curve grows quadratically.
- **Impacto:** The early game moves well, then each band becomes a long wall of re-clearing the same 4-5 mobs. That is grind without any sense of progress, and it pushes players to the R exploit (WORLD-1). Inferred, not play-tested.
- **Correção:** In the xpVal expression (monsters.js:2333-2337), multiply by `(m.spawnSpec?.levelScale || 1)` once more instead of squaring `scale`. That scales XP with the zone level only, not with the elite or torment multipliers. Re-measure clears per band afterwards.
- **Verificador:** Re-ran xp.mjs and got the same figures (9 / 24 / 38 / 60 clears per band). Two caveats. (1) The kill code uses m.damageMult (monsters.js:2331), not levelScale. Elites get ×1.22 (monsters.js:765) and torment ×(1+0.3t) (:786), so elite XP is understated by about 22%. (2) Quest XP (90/150/220/360), dungeon chests/vanguards/bosses and events are left out (and events are currently broken, see WORLD-M1). The conclusion still holds as a trend, but it is INFERRED, not play-tested. The proposed `scale * scale` is risky: it also squares the elite 1.22 and torment multipliers (at torment 3, damageMult 1.9 gives ×3.6 XP).

### AUDIT-TOP-A12 — Top action 12: the hero still ignores the authored poses

- **Severidade:** low · **Origem:** audit-revalidated (still_present) AN2/AN10/AN9/AN8/AN3/AN6
- **Onde:** `src/engine/organicSprites.js:984`
- **Prova:** INFERRED: the Antigravity pass did not touch organicSprites.js (it is not in the 13-file diff). The breath rounding at line 984 and the unbalanced direction thresholds at line 471 are unchanged.
- **Impacto:** A static idle, rare diagonals, the same cast for every skill, and no hurt or death pose. Slower combat makes these more visible.
- **Correção:** Start with Q35, then wire pose.sa/fx/fy into renderOrganicHero as the audit describes.
- **Verificador:** INFERRED: organicSprites.js is not in the 13-file diff.

### AUDIT-TOP-Q01 — Quick win: git init + .gitignore + baseline commit + annotated tag v1.0.0

- **Severidade:** low · **Origem:** audit-revalidated (fixed) AR1
- **Onde:** `.gitignore:1`
- **Prova:** MEASURED: the repo exists. `git tag -n` shows 'v1.0.0  Genesis RPG 1.0.0 — baseline antes da modularização' at 67bd8fe. .gitignore line 1 is dist/, line 2 is node_modules/.
- **Impacto:** None; done.
- **Correção:** No change needed.
- **Verificador:** MEASURED: git tag -n shows v1.0.0 annotated. Done.

### AUDIT-TOP-Q17 — Quick win: dungeon chest uses player.id; Constellation shares one hit Set; Swift checks hasAffix

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PG18/SK15/EN16
- **Onde:** `src/world/sceneManager.js:463`
- **Prova:** INFERRED: sceneManager.js:463 `mgr.spawnGearDrop(chest.wx, chest.wz + 14, chest.rarityHint || loot.gearRarity || 'epic', ctx);` has no heroId (openTreasureChest at 439 receives player). skills.js:5496-5499 Constellation calls sweepPiercerLine (5528) once per angle, and each call loops over all monsters with no shared Set, so one target is hit 3 times. monsters.js:3171 and 3210 check only `m.affix === 'swift'`; the hasAffix helper exists only locally at 804.
- **Impacto:** About 2 of 3 chest items cannot be used. Constellation does 3× damage point-blank. A secondary Swift affix does nothing.
- **Correção:** Same three changes. The Swift change only affects attack cadence.
- **Verificador:** Chest: confirmed. sceneManager.js:463 passes no heroId, and spawnGearDrop (monsters.js:1144) only filters by hero when one is given. Constellation: confirmed. Three lines at ±0.24 rad with perp ≤ 24+r overlap up to ~140 px, with no shared Set. Swift is only half right: a secondary Swift does get the ×1.38 speed through attachSingleEliteAffix (monsters.js:743-744). Only the attack cadence at 3171/3210 ignores it.

### AUDIT-TOP-Q23 — Quick win: Math.sqrt, cosHalf and a per-row x interval in telegraphs

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PR6
- **Onde:** `src/engine/renderer.js:2721`
- **Prova:** INFERRED: renderer.js:2721 `const d = Math.hypot(dx, dz) / radius;` inside the per-pixel loop (2718-2722). The cone branch still uses hypot and acos.
- **Impacto:** About 0.85 ms per r=64 telegraph (audit), so boss patterns spike.
- **Correção:** Use `Math.sqrt(dx*dx + dz*dz)`. Precompute cosHalf and test `dot >= cosHalf`. Per row, clamp x to `|dx| <= sqrt(r² - dz²)`. Apply the same at the drawGroundRing and beacon loops.
- **Verificador:** INFERRED: renderer.js:2720 has Math.hypot in the per-pixel loop.

### AUDIT-TOP-Q24 — Quick win: cap dark-explosion at 2 and small-explosion at 4 in spawnWorldFx

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PR2
- **Onde:** `src/game/skills.js:520`
- **Prova:** INFERRED: skills.js:511-521 spawnWorldFx pushes with no budget.
- **Impacto:** Several cultist or summoner deaths at once add 7-8 ms per frame (audit).
- **Correção:** Before the push: `const cap = mod === darkExplosionMod ? 2 : mod === smallExplosionMod ? 4 : Infinity; if (worldFx.reduce((n, e) => n + (e.fx.meta === mod.meta), 0) >= cap) mod = poofMod;`.
- **Verificador:** INFERRED: the fix works as written. createFx exposes `meta` (vendor/pixelfx/src/core/fx.js:52-58), and skills.js imports poofMod, darkExplosionMod and smallExplosionMod (lines 47, 77, 27). These are the same module namespaces that monsters.js imports, so the `===` comparisons hold.

### AUDIT-TOP-Q25 — Quick win: one hit-flash per monster and a per-frame hit-spark budget

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PR11/PLM1
- **Onde:** `src/game/skills.js:1453`
- **Prova:** INFERRED: in applyDamageToMonster, skills.js ~1446-1447 calls spawnWorldFx(hitSparkMod) and ~1453-1454 does `m.fxList.push({ fx: hf })` on every non-DoT hit, with no dedupe. Antigravity capped only floatingTexts (10).
- **Impacto:** Unbounded FX stacking during multi-hit skills.
- **Correção:** Tag the entry `{ fx: hf, tag: 'hit-flash' }`. If m.fxList already has one, replace it at the same index instead of pushing. Skip the spark when `now - (m.lastSparkAt || 0) < 0.1`.
- **Verificador:** INFERRED: skills.js:1446-1454 pushes a new hitFlash on every non-DoT hit with no dedupe.

### AUDIT-TOP-Q26 — Quick win: end the rift portal with its event; render the world at ~15 Hz behind opaque menus

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PS4/PRM1
- **Onde:** `src/game/monsters.js:1227`
- **Prova:** INFERRED: monsters.js:1227 `spawnWorldFx(ctx, portalMod, ...)` drops the returned looping fx, so stop() is never called. main.js:1853 calls renderCurrentFrame() on every frame in every mode, including menu, inventory and map, whose overlays are 86-94% opaque.
- **Impacto:** A leaked 0.87 ms per frame for each finished rift, and a full render behind every menu, including the new ESC menu.
- **Correção:** monsters.js:1227: `const pfx = spawnWorldFx(...); const u = pfx.update; pfx.update = (dt) => { if (event.completed || event.expired) pfx.stop(); u(dt); };`. main.js:1853: `if (!(['menu','inventory','map','npc','stash','mouse'].includes(mode) && !transitionState) || (frameNo++ & 3) === 0) renderCurrentFrame();`.
- **Verificador:** INFERRED: monsters.js:1227 drops the looping portal fx, and main.js:1853 renders on every frame in every mode.

### AUDIT-TOP-Q27 — Quick win: no double save write, and a 1 s debounced dirty flag

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PL8/PG22/PS11/AR17
- **Onde:** `src/main.js:1843`
- **Prova:** INFERRED: main.js:1840-1846 `persistRunStats({ force: Math.floor(runTimeSec) > records.bestTimeSec }); saveCurrentCampaign();`. persistRunStats already calls saveCurrentCampaign (main.js:236-238), and the else branch runs persistRunStats() every frame, which writes on any kill or gold delta (205-214).
- **Impacto:** Two synchronous ~10 KB localStorage writes every 3 s, plus writes on every kill.
- **Correção:** Delete main.js:1843 (the second saveCurrentCampaign) and pass `force: true` on 1842. Replace the per-frame persistRunStats() at 1845 with `dirty = true` set by kill and gold changes, flushed in the 3 s tick.
- **Verificador:** INFERRED: persistRunStats calls saveCurrentCampaign (main.js:236-238), and 1843 calls it again. With force false and no change, persistRunStats returns early, so `force:true` plus deleting 1843 keeps exactly one write.

### AUDIT-TOP-Q28 — Quick win: setText/setAttr with diff and classList.toggle in the HUD; drop the combatCtx spread

- **Severidade:** low · **Origem:** audit-revalidated (changed) PS2/PL9/UX20/PS12/PS5
- **Onde:** `src/ui/hud.js:4639`
- **Prova:** MEASURED (MutationObserver on #hud-overlay, 120 idle frames in Bastion Haven): 39.0 mutations per frame, down from the audit's 66. Top writers: data-action-key and title on the 5 action slots (5+5 per frame), aria-valuemax/now on the bars (4), class on combo-badge and day-phase-pill (2), hp/resource/xp text (3). INFERRED: the torment sync left updateState and now runs only in openWorldMap (hud.js:3460) and showTitle (3899), so PS12's torment part is gone. The remaining writes are at hud.js:4201 and 4638-4639. monsters.js:2175 still spreads `{ ...ctx, player }` per monster.
- **Impacto:** About 0.15-0.4 ms per frame of DOM work and forced layout.
- **Correção:** In hud.js add `const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; }` and the same for setAttr. Use them at 4201-4225 and for the slot dataset/title at 4638-4639. Use classList.toggle(cls, cond) for combo-badge and day-pill. monsters.js:2175: `updateMonsterStatuses(m, dt, ctx);`.
- **Verificador:** INFERRED: monsters.js:2175 spreads ctx per monster. combatCtx.player is set at main.js:811, so passing ctx directly is safe in game.

### AUDIT-TOP-Q29 — Quick win: add the missing cues with a one-time warning, a cooldown per cue, and an 'error' cue

- **Severidade:** low · **Origem:** audit-revalidated (changed) GF6/GF17/GF20
- **Onde:** `src/game/audio.js:290`
- **Prova:** MEASURED (static diff of emitSfx/playSfx/audio.play literals against the 63 CUE_MAP keys): missing cues are charge (skills.js:3028, 3059), jump (3091), magic (skills.js:1082, 2235; monsters.js:3781, 3852), pickup (inventory.js:842, 1807) and ui (heroes.js:1019, inventory.js:1374). 'crystal' is no longer silent because main.js:349-353 aliases it to 'xp', which is the 'changed' part. INFERRED: audio.js:290 `if (!cfg) return undefined;` fails silently. audio.js:297 passes the cooldown per sound object (GF17). 'hurt' is still used as the UI error sound (main.js:1033, 1055, 1058, 1069, 1086…).
- **Impacto:** Five cues (12 call sites, including two paladin ultimates and the ranger leap) make no sound, and UI errors sound like taking damage.
- **Correção:** In CUE_MAP add charge→chargeUp, jump→jumpHigh, magic→spellCast, pickup→pickupItem, ui→click, error→deny (all from vendor/plinkfx). In play(), warn once per unknown name. Keep a Map of cue→last time and apply cfg.cooldown per cue, passing cooldown:0 to plinkPlay. Replace the UI-error 'hurt' calls with 'error'.
- **Verificador:** MEASURED (grep): charge, jump, magic, pickup and ui are not CUE_MAP keys (audio.js:64-140), and play() returns silently at 290. The call sites match: skills.js:3028/3059/3091/1082/2235, monsters.js:3781/3852, inventory.js:842/1374/1807, heroes.js:1019. The vendor sounds chargeUp, jumpHigh, spellCast, pickupItem and deny exist in vendor/plinkfx/sounds.js. The 'crystal' alias was added by the pass (absent in 5eaedf2).

### AUDIT-TOP-Q30 — Quick win: gamepad aim does not fall back to a parked mouse cursor

- **Severidade:** low · **Origem:** audit-revalidated (still_present) GF2
- **Onde:** `src/game/input.js:428`
- **Prova:** INFERRED: input.js:425-427 returns the pad aim only while lastPadSnapshot.aimWorld exists. Otherwise 428-434 falls back to the pointer whenever pointerInside, and isAimActive (420) is true for any pointer inside the canvas.
- **Impacto:** Pad players' skills snap to an idle mouse cursor when they let go of the right stick.
- **Correção:** In getAimWorld and isAimActive, if lastAimSource === 'pad', return only pad data (or null), never the pointer. lastAimSource already goes back to 'mouse' on real pointer movement (input.js:201).
- **Verificador:** INFERRED: input.js:425-434 falls back to the pointer once pad aimWorld is gone, and isAimActive (420) is true whenever pointerInside.

### AUDIT-TOP-Q33 — Quick win: addHitstop with a major flag, up to 0.14 s for boss kill, stagger and parry

- **Severidade:** low · **Origem:** audit-revalidated (still_present) GF8/ANM1
- **Onde:** `src/main.js:332`
- **Prova:** INFERRED: main.js:332 `hitstopTimer = Math.max(hitstopTimer, Math.min(0.065, dur));`, unchanged.
- **Impacto:** Boss kill, stagger and crit all freeze for the same time, so the heavier, weightier combat the pacing pass wanted does not come through.
- **Correção:** `addHitstop(dur, opts) { ... Math.min(opts?.major ? 0.14 : 0.065, dur) ... }` and pass {major:true} at the boss-kill, stagger and parry call sites.
- **Verificador:** INFERRED: main.js:332 caps every hitstop at 0.065.

### AUDIT-TOP-Q34 — Quick win: telegraphs stay visible on bridges and spikes

- **Severidade:** low · **Origem:** audit-revalidated (still_present) AN16
- **Onde:** `src/engine/renderer.js:2638`
- **Prova:** INFERRED: blendTelegraphPixel still has `if (da >= 0.99) return;` at renderer.js:2638.
- **Impacto:** Attack warnings disappear over opaque ground overlays (bridges, stairs, spikes, pits).
- **Correção:** Blend instead of returning: `frame.color[idx] = (0xff000000 | (mix(d, rgb | 0xff000000, alpha) & 0xffffff)) >>> 0; return;`.
- **Verificador:** INFERRED: renderer.js:2638 `if (da >= 0.99) return;`. Telegraphs are drawn before actors (renderer.js:4705-4708 'before actors'), so blending there does not paint over sprites.

### AUDIT-TOP-Q35 — Quick win: the idle breathes, and directions use 8 equal sectors

- **Severidade:** low · **Origem:** audit-revalidated (still_present) AN9/AN10
- **Onde:** `src/engine/organicSprites.js:984`
- **Prova:** INFERRED: organicSprites.js:984 `Math.round(Math.sin(clock * 2.6) * 0.45)` is always 0. resolveDirection at 471 still uses the N/S-biased thresholds (`if (s <= -0.58) return 'N'` …).
- **Impacto:** A frozen idle, and diagonal movement shows N/S sprites.
- **Correção:** Line 984: amplitude 1.4 applied above waistY only. In resolveDirection: `const idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return ['E','SE','S','SW','W','NW','N','NE'][idx];`.
- **Verificador:** INFERRED: organicSprites.js:984 `Math.round(sin*0.45)` is always 0. resolveDirection (471-478) with 15° snapping gives N/S about 105° each and each diagonal only one 15° step (for example -30° maps to NE and -45° already to N).

### AUDIT-TOP-Q36 — Quick win: block fast travel and the map while dead; no overworld data on the HUD inside dungeons

- **Severidade:** low · **Origem:** audit-revalidated (changed) WD14/WD10
- **Onde:** `src/ui/hud.js:4271`
- **Prova:** INFERRED: WD14 is still present. toggleWorldMap (main.js:538-549) and onFastTravel (main.js:1009-1022) have no hp<=0 check, and sceneManager.js:604-605 sets hp and resource to max on fast travel. WD10 has changed: main.js:1513-1521 now builds a dungeon-aware minimapGuide (null, or the exit portal), but hud.js:4271 `const qGuide = snapshot.questGuide ?? snapshot.minimapGuide` and 4285 `rawQuest?.guideWx ?? ...` still prefer the overworld quest coordinates. sceneManager.js:911/951 still sends overworld dungeonEntrances to the dungeon minimap. Not checked live.
- **Impacto:** Dying, then using the map and fast travel, revives with full HP and skips the death flow. Inside a dungeon, the minimap shows ghost dungeon diamonds and an arrow toward an overworld objective.
- **Correção:** Add `if (player.hp <= 0) return;` at the top of toggleWorldMap (when opening) and onFastTravel. sceneManager.js:951: `dungeons: activeId === 'overworld' ? dungeonList : []` (the same for dungeonEntrances). hud.js:4271 and 4285: when `'minimapGuide' in snapshot`, use snapshot.minimapGuide for latestMinimapGuide instead of questGuide/rawQuest.
- **Verificador:** INFERRED: toggleWorldMap (main.js:538) and onFastTravel (1009) have no hp check, and sceneManager.js:604-605 fills hp and resource. In dungeons, main.js:1600-1602 still sends questGuide and quest, which hud.js:4271/4285 prefer over minimapGuide.

### COMBAT-BALANCE-4 — Floating-text merge hides most XP, gold and heal pickup numbers

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/skills.js:561`
- **Prova:** MEASURED (instrumented scratch copy of skills.js, 6 heroes x 4 camps x 3 seeds). Texts shown vs. merged away: '+N XP' 45 shown / 93 merged away (67% hidden), '+NG' 35 / 88 (72%), '+N HP' 159 / 123 (44%), '+N GRACE' 469 / 86. One gear pickup text ('+Galeforce Longbow') was merged away, though its banner still appeared. The cap of 10 itself evicted only 14 of about 6,500 texts before they expired: 8 crits, 3 OVERLOAD!, 1 STAGGERED! and 2 '-N'. INFERRED (code): skills.js:558-564 merges any non-crit text starting with '+' into any '+' text from the last 0.34 s within 36x28 px. Every pickup text spawns at the player's position, and one kill drops xp, coin and material together. Material texts use isCrit=true, so they always show and then hide the XP and gold texts that follow.
- **Impacto:** The player rarely sees XP gained per kill. That number matters more now, because each kill gives 45% less XP and the 'grind' needs visible progress.
- **Correção:** In the merge loop at skills.js:561, merge only when the text without digits matches, and add the amount into the previous popup: `const kind = str.replace(/[0-9]+/g,''); ... if (prev.isMinor && prev.text.replace(/[0-9]+/g,'') === kind && <same pos test>) { const a = parseInt(prev.text.slice(1))||0, b = parseInt(str.slice(1))||0; prev.text = '+' + (a+b) + kind.slice(1); prev.age = 0; return prev; }`
- **Verificador:** The merge code is confirmed (skills.js:556-565, new in this pass). The impact is overstated: the HUD XP bar shows 'xp / xpToNext' as text (hud.js:4226-4230), so XP progress stays visible even when the '+N XP' popup is merged away. What gets lost is per-kill feedback, not progress visibility. The proposed same-kind regex alone still drops the second amount, because it returns prev unchanged.

### COMBAT-BALANCE-8 — Companions now do almost nothing and show nothing (0.14 DPS, no hit effects)

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/skills.js:1024`
- **Prova:** INFERRED (diff of skills.js:1018-1100): assistInterval went 7-8 s -> 14-15 s, damage 4-6 -> 2 (raven, wisp, hawk) and 0 (dove, squire, seraph). The bleed, searing, freeze and posture effects were removed, and so were spawnWorldFx hit sparks and all companion floating texts (now silent: true). What remains: about 0.14 DPS, or +4 HP / +3-4 resource every 14-15 s with no visual feedback.
- **Impacto:** Each class companion now looks decorative. The player cannot see it contribute, which undercuts a hero-identity feature that already exists.
- **Correção:** Restore only the per-proc damage (raven 4, wisp/hawk 4-6) and keep silent: true, no sparks and no statuses. Revisit visual feedback after the owner sees it in play.
- **Verificador:** Read diff: confirmed. The proc interval doubled (7-8 s -> 14-15 s), raven, wisp and hawk now do 2 damage with silent: true, dove/squire/seraph give only +4 HP/resource, and the hit sparks and statuses were removed (skills.js:1018-1100). But removing the sparks, statuses and popups follows the owner's 'less on screen' request. Restoring all of them would undo part of the declutter.

### DATA-ECONOMY-2 — Temper (main damage line) needs ember_dust from rank 5, which only drops in level 12-18 zones and the Storm Sanctum

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/inventory.js:898`
- **Prova:** MEASURED: getBlacksmithMaterialCost('temper',5) returns {materialId:'ember_dust',count:3}. INFERRED: ember_dust is the materialId of storm_citadel (Nv. 13-16), scorched_dunes (12-15), toxic_mire (15-18) and storm_sanctum (overworld.js:81,111,126; dungeons.js:143,205). Fortify rank 5 needs frost (Nv. 9-12) and Celerity rank 5 needs bone (Nv. 5-8), so Temper alone skips two tiers. Temper ranks 0-4 cost only 700 g total, which a player has early.
- **Impacto:** Around levels 5-8 Temper locks at rank 5. The player must beat level-13+ content, where monsters now have about 2.3x HP, without the upgrade that would help most. That is a progression wall on the damage line, not a gentle grind.
- **Correção:** inventory.js:898: `materialId = r >= 7 ? 'ember_dust' : r >= 5 ? 'frost_essence' : 'bone_shard';`
- **Verificador:** MEASURED (node): getBlacksmithMaterialCost('temper',5) = {ember_dust, 3}, and Temper ranks 0-4 cost 700 g in total (975 g including rank 5). READ: ember_dust only comes from storm_citadel, scorched_dunes and toxic_mire (Nv. 12-18) and from storm_sanctum (dungeons.js:143). The other lines step one tier at a time: Fortify uses frost from rank 5, Celerity uses bone from rank 5 (inventory.js:900-903). So Temper is the outlier and skips a tier. Coins per kill (10-14 x scale, monsters.js:2338) roughly equal XP per kill, and cumulative XP to level 6 is 1,270, so a player can afford Temper rank 5 at about level 5-6. They then wait about 6 levels while the other two lines still take their gold. That is a real inconsistency but not a wall. Level-gating upgrades by zone is also a normal RPG pattern, so it rates low, not medium. The fix is right and small.

### DATA-ECONOMY-3 — Old saves keep the old xpToNext; restore trusts the saved value instead of the new curve

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PG17
- **Onde:** `src/game/heroes.js:1093`
- **Prova:** MEASURED (node, real storage.js and heroes.js): an old-shape level-5 save with xpToNext 260 (old curve 80+45*4) loads as xpToNext 260, while xpRequiredForLevel(5) is now 424. In the browser the HUD shows '120 / 260'. storage.js:474 still falls back to 80 (old L1 value; the new one is 100) when the field is missing.
- **Impacto:** Every existing save gets one level at the old, cheaper cost. The XP bar is inconsistent with the new curve until the next level-up. Small, but it is exactly the migration the curve change needed.
- **Correção:** heroes.js:1093 only: `player.xpToNext = xpRequiredForLevel(player.level);`. The storage.js:473 fallback of 80 then no longer matters; changing it to 100 is optional.
- **Verificador:** READ at HEAD: heroes.js:1093 `player.xpToNext = Math.max(1, Math.floor(data.xpToNext || xpRequiredForLevel(player.level)));` trusts the saved value. The old curve was `80 + (lvl-1)*45` (git show 5eaedf2:src/game/upgrades.js:701-703). MEASURED (node): the new xpRequiredForLevel gives 100/169/246/331/424 for L1-5, so an old L5 save keeps 260 instead of 424. The only writer of xpToNext besides restore is upgrades.js:1003/1014, which always uses the curve, so ignoring the saved value loses nothing. Saved xp is never higher than the new requirement, since old values were always lower.

### DATA-ECONOMY-4 — Brew recipe makes the 40 g HP potion pointless: 7.5 g per potion plus 1 cheap gel, and no potion cap

- **Severidade:** low · **Origem:** audit-revalidated (still_present) PG20
- **Onde:** `src/game/inventory.js:1020`
- **Prova:** MEASURED (node): hp_potion costs 40 g; brew_hp_pack gives 2 potions for 15 g + 1 slime_gel (7.5 g each); buyAlchemistOffer took gel 1 to 0 and potions 0 to 2. INFERRED: gel drops on 72% of Emerald Crossing kills and nothing caps hpPotions.
- **Impacto:** Potions become near-free, which works against the slower, riskier pacing the pass aimed for. The plain HP/MP offers are never worth buying.
- **Correção:** inventory.js:1107 and :1130: make the brew branches give 1 (`const count = 1;`), and update the four strings to '+1': name and desc at :1023-1024 and :1034-1035. Alternative with the same effect and no text-logic change: raise `cost: 15` to `cost: 30` in both brew offers and fix the '15g' in their desc.
- **Verificador:** READ: hp_potion costs 40 g (inventory.js:1013). brew_hp_pack is 15 g + 1 gel for 2 potions (1020-1032; branch at 1107). usePotion (heroes.js:907-928) has no cooldown, and nothing caps hpPotions. Before the pass a potion cost 35 g (git show 5eaedf2 inventory.js:875), so the pass cut the effective potion price about 5x while slowing combat. The finding is real. But the proposed fix (`count = 1` at :1107/:1130) leaves the offer name and desc still saying '+2' ('Destilar Poções (+2 HP)', '... -> +2 Poções de HP', and the same for MP at 1034-1035), so the shop would show the wrong amount.

### DATA-ECONOMY-5 — Every material pickup fires a center-screen banner on top of the floating text

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:1910`
- **Prova:** INFERRED (code): the pickup branch calls spawnFloatingText(...label...) and then `ctx?.showBanner?.(label, 1400)`. Materials drop on about 72% of kills, so in a camp fight banners come almost back to back and can overwrite important ones (e.g. 'Missão Concluída').
- **Impacto:** Adds exactly the on-screen noise the pass was meant to remove, and can hide quest or level banners.
- **Correção:** Delete monsters.js:1910 (`ctx?.showBanner?.(label, 1400);`); the floating text and the inventory/NPC counters are enough.
- **Verificador:** READ: the pickup branch at monsters.js:1903-1910 calls addFarmMaterial(..., null), so no banner fires there, then calls spawnFloatingText and then `ctx?.showBanner?.(label, 1400)`. hud.js:4810-4835 showBanner is a single slot: it does clearTimeout and replaces the text, so it overwrites any banner already showing. Quest-complete and level-up banners fire on the kill, and the magnet pulls the material a moment later, so the material banner replaces them. The diff shows the line was added by the pass (diff line 309). One-line deletion, no regression risk: the floating text and sfx remain.

### DATA-ECONOMY-M1 — Boss Rush (Nv. 15-18, materialId ember_dust) drops Slime Gel instead of Ember Dust: dungeon getRegionAt drops materialId

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/world/sceneManager.js:262`
- **Prova:** MEASURED (node: the real resolveMonsterMaterialDrop source cut out of monsters.js:1007-1041 and run against the real FARM_MATERIALS, with a dungeon region shaped like sceneManager.js:262-274): boss_rush warden/lich/overlord -> slime_gel; storm_sanctum warden -> ember_dust; crypt_courtyard skeleton -> bone_shard. INFERRED: in dungeons, sceneManager.getRegionAt returns an object without materialId (262-274), so the region check at monsters.js:1013 never matches. The three regular dungeons are rescued by the scene-id fallback at monsters.js:1032-1034, but 'boss_rush' is not listed there, and boss kinds fall through to the 'slime_gel' default at :1040. dungeons.js:205 declares boss_rush materialId 'ember_dust', and the scene carries it (dungeons.js:1142).
- **Impacto:** The endgame gauntlet pays 2-3 starter-zone gel per boss (overlord 3) instead of the endgame material, the opposite of what the data declares, which makes the hardest content a poor ember source.
- **Correção:** sceneManager.js, dungeon branch of getRegionAt (around line 270): add `materialId: activeScene.materialId || null,` to the returned object. This also makes the scene-id fallback in monsters.js:1032-1034 unnecessary for dungeons, but leave that code alone.

### PLAYTEST-6 — Dying is a free full heal + teleport; no HP regen and no death penalty

- **Severidade:** low · **Origem:** pre-existing (new) 
- **Onde:** `src/main.js:1814`
- **Prova:** MEASURED: across 3 knight deaths and 1 necro death, gold and XP were unchanged (knight 166g→166g, necro 49 XP→49 XP), and HP came back full at the last campfire after a 1.8 s timer. Out of combat HP stayed flat (41/168 at Ashen over about 10 s with no enemy contact). Potions cost 40g, or 1 Gel + 15g for 2. INFERRED: the revive path at main.js:1814 applies no cost.
- **Impacto:** In a grind loop the best way to heal is to die: it is faster than walking back to a campfire and cheaper than potions. That undercuts the potion and alchemist economy the pacing pass added.
- **Correção:** Do not implement unasked. Offer the owner one option: a 10% gold loss on revive in the overworld only (main.js ~1814), with a '-X g' banner. Skip out-of-combat regen unless the owner asks, because it would weaken potions and campfires even more.
- **Verificador:** Read main.js:1798-1830. Correct: revive has no gold or XP cost, and HP never regenerates (heroes.js:1226-1244 regenerates the resource bar only). But death is not free: it teleports the player to lastCampfire, so they walk back and lose the fight in progress, and in a dungeon exitDungeon drops all dungeon progress. 'Best way to heal is to die' only holds next to a campfire. Whether to add a death penalty is a design choice for the owner, not a defect, so it should not be built as a fix without asking.

### PLAYTEST-8 — Top target panel shows idle, full-HP enemies up to 360px away

- **Severidade:** low · **Origem:** pre-existing (new) 
- **Onde:** `src/game/monsters.js:1547`
- **Prova:** MEASURED: after CONTINUE at Ashen, the top-center panel showed 'MINE SNIPER 516/516' with no enemy on screen and none engaged (25-continued.png). It also shows full-HP targets while walking (07-knight-combat-ec.png). INFERRED: the nearest-hostile fallback picks any monster within 360 with no aggro or damage check (monsters.js:1547-1556), even though the pass limited world HP bars to hurt, boss or engaged targets.
- **Impacto:** This is the one HUD element still adding clutter while exploring, which works against the declutter goal.
- **Correção:** In the loop at monsters.js:1549, add: if (manager.mode === 'overworld' && !m.aggroed && m.hp >= m.maxHp) continue; and apply the same condition to the 'hostile' find at monsters.js:1559, so the overworld fallback also returns null for idle full-HP monsters. The dummy branch stays as it is.
- **Verificador:** Read monsters.js:1539-1567. The nearest-monster loop picks any live monster within 360 with no aggro or damage check, so the finding is correct. The proposed fix is incomplete: if the loop skips idle monsters, the code falls through to the 'hostile' fallback at monsters.js:1559-1564, which returns the first live non-dummy monster within 420 in the overworld, again with no aggro check. The idle MINE SNIPER would still show, possibly from further away.

### UI-SHELL-3 — Clicking MENU during a scene transition opens the menu while combat keeps running

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/ui/hud.js:3076`
- **Prova:** MEASURED: pressed E at the crypt entrance, then clicked #btn-menu right away. 3 s later: menu-overlay is-open = true, mode = 'playing', and a cultist moved 1064,558 → 1045,552 during the next second. INFERRED: the btnMenu click (hud.js:5440) calls openMenu(true), which shows the overlay first. Then onOpenMenu → toggleMenu (main.js:468) returns early because transitionState is set, so mode never becomes 'menu' and the game loop keeps simulating.
- **Impacto:** The player sees a 'paused' menu while enemies keep attacking behind it in the dungeon they just entered.
- **Correção:** Let main decide. In the btnMenu click handler call `callbacks.onOpenMenu?.(!isMenuOpen())` and not openMenu(true)/closeMenu(true). toggleMenu already calls hud.openMenu(false)/closeMenu(false) when it accepts the change, so a refused open no longer leaves the overlay up.
- **Verificador:** Confirmed by code. btn-menu and its hud.js:5440 handler are new (absent at 5eaedf2). openMenu(true) at hud.js:3076 adds is-open before onOpenMenu -> toggleMenu (main.js:468), which returns early while transitionState is set. The overlay stays up with mode 'playing'. The window is short: startSceneTransition swapAt is 0.96 s, or 1.4 s for burn (main.js:258). Escape or close still recovers, through closeMenu(true) -> toggleMenu(false). Hence low. I also checked whether the same race happens from the inventory or map: MEASURED, elementFromPoint at the btn-menu center returns #inventory-overlay while the inventory is open, so the button cannot be reached there. The proposed fix is fine. Nothing in main listens to onCloseMenu (grep: no handler), so skipping closeMenu(true) loses nothing.

### UI-SHELL-5 — World HP bars for 'engaged' enemies never appear: showHpBar:false gates them out

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/engine/renderer.js:4106`
- **Prova:** INFERRED: shouldDrawMonsterBar returns false at once when d.showHpBar === false, and all 8 regular monster factories spawn with showHpBar:false (monsters.js:312, 363, 416, 468, 522, 575, 627, 679). It only becomes true on the first hit (skills.js:1378, monsters.js:759). So the aggroed/chase/windup/telegraph branches are dead for normal mobs. MEASURED: a full-HP Emerald Slime next to the player showed no world bar (07-emerald.png), only the top target frame.
- **Impacto:** The stated 'bars on engaged targets' doesn't happen. A ranged enemy shooting at you has no world bar until you hit it. This is no regression versus before, but the feature isn't delivered.
- **Correção:** In shouldDrawMonsterBar, return false on `showHpBar === false` only when the monster is not aggroed: `if (!d || !(d.hp > 0) || !(d.maxHp > 0)) return false; if (d.showHpBar === false && !d.aggroed) return false;`. Or decide the feature isn't wanted and delete the dead branches.
- **Verificador:** INFERRED: shouldDrawMonsterBar (renderer.js:4106-4126) returns false on `showHpBar === false`. All 8 regular factories set showHpBar:false (monsters.js:312-679), and it only flips to true on a hit (skills.js:1378, monsters.js:759). The aggroed/chase/windup/telegraph branches added by the pass are therefore dead for regular mobs. At 5eaedf2 the condition was damaged-only (renderer.js:4825), so this is no regression, only an undelivered feature. The fix uses d.aggroed, which exists on monsters (monsters.js:857/952/1183).

### UI-SHELL-6 — Menu dialog has no keyboard focus handling and Tab is swallowed

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `index.html:1346`
- **Prova:** MEASURED: with the menu open, document.activeElement stayed BODY, and pressing Tab did not move focus to any menu button. INFERRED: input.js:220 calls preventDefault on Tab in every mode, and openMenu (hud.js:3076) never focuses a control, even though the overlay is role=dialog aria-modal=true. No gamepad bind opens or closes the menu either.
- **Impacto:** Respawn, switch hero, SFX, fullscreen and controls now live only in this menu, and it can only be used with a mouse. Keyboard-only and screen-reader users can't use them.
- **Correção:** Narrow the fix to the menu. In hud.js openMenu (3076), after adding is-open, call `dom.menuOverlay.querySelector('button')?.focus()`. In input.js:220, preventDefault Tab only when `!document.querySelector('.menu-overlay.is-open')`. No gamepad change.
- **Verificador:** MEASURED (my own headless run, port 8961): with the menu opened via Escape, document.activeElement = BODY, and after Tab it is still BODY. The finding overstates it, though. Tab preventDefault was already at input.js:220 in 5eaedf2, and gamepad.js had no menu bind before either, so this is pre-existing and not an antigravity change. Three of the five moved actions keep hotkeys in play: R respawn, F fullscreen, Tab hero select. SFX mute was already a mouse-only HUD button before the pass. Real a11y gap, low.

### WORLD-6 — Quest 2 (3 Crystal Cores in Ashen Outpost) now depends on one elite

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/world/overworld.js:1502`
- **Prova:** MEASURED: Ashen Outpost has 1 elite (ao_2a Ashen Summoner, 1431 HP, respawn 42 s). Before 67bd8fe it had 2 (ao_2a and ao_3a Crypt Sentinel). The overworld core sources are elite kills (1 core each, monsters.js:2352), bosses and events. The quest guide points at (765,550), the ao_2a spawn (inventory.js:1197).
- **Impacto:** The player must kill and wait out the same elite 3 times (at least about 2 × 42 s of waiting) or wander to other zones. It reads as a stall right after the tutorial quest.
- **Correção:** Add `elite: true` to ao_1a (Ashen Skeleton, overworld.js:1499) so Ashen has 2 elite sources again, or lower the crystal_cores target from 3 to 2 (inventory.js:1192).
- **Verificador:** At HEAD, Ashen has exactly one elite (ao_2a, overworld.js:1502). In 5eaedf2 it had two (ao_2a and ao_3a Crypt Sentinel). Core sources: elite kills (monsters.js:2352), dungeon bosses (:2269), boss rush (:2598), plus event elites. The quest text says 'Elites/Rifts', but rifts spawn no monsters at all (see WORLD-M1), so the stall is worse than stated. The fix (add elite: true to ao_1a, or target 3 to 2) is fine.

### WORLD-7 — Dungeon 'max simultaneous / wave' pacing is only a load-time stagger by map row, plus dead pacing config

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/world/dungeons.js:751`
- **Prova:** MEASURED: waveIndex is taken from parse order (row-major), not from rooms or kills. At t=0, Crypt has 2 vanguards alive in different rooms (192 px and 854 px from the start), and the other 2 spawn at 4.5 s wherever they are. In storm_sanctum, vg_4 pops 143 px from the entry point at 5.2 s (aggro 185), so it engages immediately. Nothing caps the number alive at the same time. scene.encounterPacing and scene.encounterMaxActive (dungeons.js:1147-1155), boss_rush's wave fields (0 vanguards), and DEFAULT_CAMP_* / scene.campAggroRadius/campLeashRadius/campRespawnSec (overworld.js:136-138, 2172-2174) have no consumer; monsters.js uses its own literals (155/310/38). Vanguard count dropped from 6/6/7 to 4/4/5.
- **Impacto:** The claimed pacing feature doesn't exist. The only visible effect is a mob popping in near the player a few seconds after entry. Future tuning of the DEFAULT_CAMP_* constants will silently do nothing.
- **Correção:** Optional, low priority. If you remove the stagger, delete only dungeons.js:752-754 and the waveIndex/spawnDelaySec keys at :763-764; the encounterMaxActive/waveSpawnIntervalSec def fields then become dead and can go too. Otherwise just delete the dead DEFAULT_CAMP_* constants and the three campX scene fields, so nobody tunes them expecting an effect.
- **Verificador:** The stagger itself is accurate: waveIndex comes from row-major parse order (dungeons.js:751-764) and delayed vanguards poof in with spawnPoof=true (monsters.js:1364). Gate safety is handled: vanguardCleared waits for pending isVanguardWave events (monsters.js:2545). One claim is wrong: the def fields encounterMaxActive and waveSpawnIntervalSec ARE consumed, at dungeons.js:752-753 (they drive the stagger). Only the scene-level copies, encounterPacing, and DEFAULT_CAMP_* / scene.campAggroRadius/campLeashRadius/campRespawnSec (overworld.js:136-138, 2172-2174) have no consumer. This is cosmetic and low priority.

### WORLD-8 — Boss Rush drops Slime Gel (tier-1) even though its def says ember_dust

- **Severidade:** low · **Origem:** antigravity-change (new) 
- **Onde:** `src/game/monsters.js:1031`
- **Prova:** INFERRED (code path): in non-overworld scenes, sceneManager.getRegionAt returns an object without materialId (sceneManager.js:261-275). resolveMonsterMaterialDrop then falls through the sceneId checks (crypt/catacombs/sanctum only) and the kind checks (warden/lich/overlord match none) to 'slime_gel'. scene.materialId ('ember_dust', set at dungeons.js:205 and exported at :1142) is never read.
- **Impacto:** The level 15-18 gauntlet pays out the starter material, so Boss Rush is useless for blacksmith ranks 2+ and alchemist recipes.
- **Correção:** Put the line right after the region check (after monsters.js:1015), before the spawnId checks: `if (scene?.materialId && FARM_MATERIALS[scene.materialId]) return scene.materialId;`
- **Verificador:** I read resolveMonsterMaterialDrop (monsters.js:1007-1041). In a dungeon, sceneManager.getRegionAt returns an object without materialId (sceneManager.js:259-275). The boss_rush sceneId matches none of the crypt/catacombs/sanctum checks, and boss kinds fall through to 'slime_gel'. scene.materialId ('ember_dust', dungeons.js:205, exported at :1142) is never read. Boss deaths drop 2-3 materials (monsters.js:2270-2276), so Boss Rush pays out Slime Gel. INFERRED from code; not run, because the function is not exported.
