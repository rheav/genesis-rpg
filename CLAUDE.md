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

## Module layout (target state, being reached step by step)
- Each big file becomes a **facade** at the same path with the same exports. Its implementation lives in the
  **sibling folder of the same name**: `skills.js` + `skills/`, `renderer.js` + `renderer/`, `hud.js` + `hud/`, ….
- The facade re-exports explicitly (`export { a, b } from './x/…'`, never `export *`). Nothing inside `x/` imports
  `../x.js`. Code outside always imports the facade. `npm run check` fails on a lost export or a new cycle.
- Content tables go to `src/data/`, code taken out of `boot()` to `src/app/`, CSS to `src/styles/` via `@import`.
- Move-only refactors keep behaviour exactly: cut by script from a checked snapshot, by symbol name, no reformatting.
  Behaviour changes are separate commits.
- Never add code to a giant file when a new module fits. Target 150-500 lines per file, 600 max.
- Do not move `src/engine/assets.js` (it uses `import.meta.url`), and do not turn `hud.js`'s `import()` calls into
  static imports: they fail silently into fallbacks.

## Working rules
- Desktop only: no mobile layout, no narrow-viewport testing.
- Browser automation: headless `agent-browser` only, with a unique session in every shell call:
  `unset AGENT_BROWSER_AUTO_CONNECT; export AGENT_BROWSER_SESSION=genesis-<unique>`, then `agent-browser close` at the
  end, also after errors. Never use the shared Chrome on port 9222 (the game writes localStorage saves there).
- Stop only processes you started, by PID. Never `pkill`/`killall`.
- In reports, keep what was measured apart from what was inferred. Reproduce a reported bug before explaining it.
- No Claude/AI attribution in commits, PRs or code.
