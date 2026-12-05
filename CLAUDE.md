# Genesis RPG: project rules

Browser action-RPG, desktop only. Plain JavaScript ES modules, canvas, no framework, no bundler.
`index.html` loads `./styles.css` and `./src/main.js`. Six heroes: knight, mage, ranger, paladin, necromancer, cleric.
The modularization plan is `docs/auditoria-2026-12-05/03-modularizacao.md`.

## Commands
- `npm run build`: copies `src/`, `vendor/`, `assets/`, `mockups/` into `dist/`; checks every JS file's syntax (one file
  per `node --check`), static import paths and the CSS `@import`s.
- `npm start`: serves **`dist/`** (port 8080, or `PORT=…`). Build first: the server does not read `src/`. JS/CSS are
  cached for 300 s, so use a fresh browser session after a rebuild.
- `npm run check`: syntax, ESLint (`no-undef` and friends), import links (names, exact path case), import cycles
  (baseline `scripts/dev/baselines/cycles.json`), exports kept since tag `v1.0.0`, goldens, build.
- `npm run smoke`: plays the game in an isolated headless browser; fails on any console error.
- `npm run golden`: behaviour snapshots compared with recorded baselines.

## Gate
- One step = one commit. Before every commit: `npm run check` and `npm run smoke` both green.
- `git add` only the paths of the step. Never mix a feature with a refactor.
- Dev tools, goldens and baselines live in `scripts/dev/` (never copied to `dist/`). Changing a baseline is its own
  commit with the reason.

## Module layout
Layers, import only downwards (cycles fail `npm run check`): `vendor/` (pixelfx, plinkfx; do not edit) → `src/data/`
(content tables, no logic) → `src/engine/` → `src/game/` → `src/world/` → `src/ui/` → `src/app/` + `src/main.js`. One known upward import: `src/data/gearPool.js` uses
`src/game/inventory/gearNormalize.js`.

- **Facade + sibling folder:** a big module is a **facade** at its old path with the same exports; its implementation
  lives in the **sibling folder of the same name**: `skills.js` + `skills/`, `renderer.js` + `renderer/`, `hud.js` +
  `hud/`, `monsters.js` + `monsters/`, `heroes.js` + `heroes/`, `inventory.js` + `inventory/`, `organicSprites.js` +
  `organicSprites/`, `overworld.js` + `overworld/`, `dungeons.js` + `dungeons/`, `sceneManager.js` + `sceneManager/`.
- The facade re-exports explicitly (`export { a, b } from './x/…'`, never `export *`). Nothing inside `x/` imports
  `../x.js`. Code outside always imports the facade. `npm run check` fails on a lost export or a new cycle.
- Move-only refactors keep behaviour exactly: cut by script, by symbol name, no reformatting; declared exceptions go
  in `scripts/dev/verbatim-allow.txt`. Behaviour changes are separate commits.

| What | Where |
|---|---|
| Class stats, labels, skills; items, rarities; gear pool | `src/data/heroClasses.js`, `items.js`, `gearPool.js` |
| Upgrade cards, masteries, quests, shops, enchants | `src/data/upgradePool.js`, `masteryBranches.js`, `questChain.js`, `shopOffers.js`, `enchantElements.js` |
| Visual models, organic palettes | `src/data/visualModels.js`, `organicClassPresets.js` |
| Hero skill (start + update) | `src/game/skills/classes/<hero>.js` (masteries in `<hero>Masteries.js`) |
| Skill routing and keys | `src/game/skills/actions.js` |
| Damage, status, projectiles, defense, blink | `src/game/skills/{damage,status,projectiles,defense,mobility}.js` |
| Hero and common monster palettes | `src/game/skills/palettes.js`; bosses in `src/game/monsters/bossPalettes.js` |
| Enemy factories, AI, waves/spawns/death | `src/game/monsters/factories/`, `monsters/ai/`, `monsters/manager/`, `pickups.js` |
| Player state and update | `src/game/heroes.js` + `src/game/heroes/` |
| Inventory, shops, forge, quests (logic) | `src/game/inventory/` |
| Overworld terrain and content | `src/world/overworld/` (`content/` for chests, NPCs, camps) |
| Dungeons: ASCII layouts and runtime | `src/world/dungeons/defs.js`, `layout.js`, `tileEntities.js`, `runtime.js` |
| Scene switching, chests, events, world save | `src/world/sceneManager/` |
| World and entity drawing | `src/engine/renderer/` (passes in `passes/`, hero/NPC gear in `gear/`) |
| HUD screens and modals; per-frame HUD update | `src/ui/hud/screens/` (HTML in `hud/*Markup.js`, ids in `domRefs.js`); `src/ui/hud/update/` |
| Run state `S` and `app` (in `boot()`), modes, drafts, session, loop | `src/main.js`; factories in `src/app/` |
| CSS | `src/styles/<screen>.css` + an `@import` line in `styles.css` (import order is cascade order) |

- New file: target 150-500 lines, 600 max. If a file would pass 600, split it first (move-only commit), then add the
  feature. Known exceptions: `src/ui/hud.js` (828, HUD core), `src/engine/assets.js` (706), `src/game/storage.js`
  (657) and `index.html`.
- Mutable module state has **one owner** that exports a function (imported bindings cannot be assigned):
  `monsters/ids.js` (`take*Id`, `mSeed`), `skills/world.js` (`seed`), `inventory/gearItems.js` (`nextSeed`),
  `upgrades.js` (`upgradeSeed`), `sceneManager/sceneShared.js` (`fxSeed`), renderer caches in their own files.
- World tables that change at runtime (chests, campfires, destructibles, NPCs) are factories (`makeX()`), never module
  consts. Factories (`createX(app)`, HUD panels) never destructure a mutable field of `S`, `W`, `ctx`, `app.hud` or
  `app.combatCtx` at the top; read it at call time.
- `src/engine/renderer/gear/legacyHero*.js` is the unreachable legacy procedural hero gear, isolated to be deleted
  later; `npc_commander` still uses the knight branch of the attachments.
- Do not move `src/engine/assets.js` (it computes its root with `import.meta.url`; the manifest would 404 silently).
- `hud.js` (`ensureExternalUiModules`) loads `organicSprites.js`, `heroes.js`, `storage.js`, `inventory.js` and
  `renderer.js` with `import(…).catch(() => null)`: moving or renaming one of their exports fails silently into
  fallbacks, and these calls must not become static imports.
- The build copies only `src/`, `vendor/`, `assets/`, `mockups/`: a new top-level folder 404s silently.

## Working rules
- Desktop only: no mobile layout, no narrow-viewport testing.
- Browser automation: headless `agent-browser` only, with a unique session in every shell call:
  `unset AGENT_BROWSER_AUTO_CONNECT; export AGENT_BROWSER_SESSION=genesis-<unique>`, then `agent-browser close` at the
  end, also after errors. Never use the shared Chrome on port 9222 (the game writes localStorage saves there).
- Stop only processes you started, by PID. Never `pkill`/`killall`.
- In reports, keep what was measured apart from what was inferred. Reproduce a reported bug before explaining it.
- No Claude/AI attribution in commits, PRs or code.
