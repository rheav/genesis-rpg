// npm run smoke [-- --update]: build, serve dist/ on a free port, play the game in a fresh headless
// agent-browser session, and fail on any console error, page error or HTTP >= 400, on a log that differs
// from scripts/dev/baselines/smoke.json, or when the game loop stops. Known game bugs live in
// scripts/dev/baselines/smoke-known.json ({ kind, message }); only new ones fail.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BASELINE = join(ROOT, 'scripts/dev/baselines/smoke.json');
const KNOWN = join(ROOT, 'scripts/dev/baselines/smoke-known.json');
const UPDATE = process.argv.includes('--update');
const LIMIT_MS = 240_000;
const SESSION = `genesis-smoke-${process.pid}`;
const SAVE_KEY = 'genesis_rpg_run_save_v1';

// [heroId, model number]: model 1 for every class, model 2 for two of them
const ROUNDS = [
  ['knight', 1], ['mage', 1], ['ranger', 1], ['paladin', 1], ['necromancer', 1], ['cleric', 1],
  ['knight', 2], ['necromancer', 2],
];
const STANCE_HEROES = new Set(['paladin', 'necromancer', 'cleric']);
// Spots next to things E can reach, in overworld coordinates (NPCs sit 30 units north of these)
const SPOTS = {
  blacksmith: [416, 1448],
  alchemist: [724, 1448],
  stash: [472, 1482],
  chest: [1860, 1262], // chest_ec_grove: 45 XP, enough for level 2 when seeded one XP short
  dungeon: [420, 470], // Cripta do Pátio portal
};

const abEnv = { ...process.env, AGENT_BROWSER_SESSION: SESSION, AGENT_BROWSER_ARGS: '--mute-audio' }; // never play game audio on the owner's speakers
delete abEnv.AGENT_BROWSER_AUTO_CONNECT; // never attach to the shared Chrome on :9222

function ab(...args) {
  const r = spawnSync('agent-browser', ['--json', ...args], { env: abEnv, encoding: 'utf8', timeout: 60_000, maxBuffer: 64 << 20 });
  let out;
  try {
    out = JSON.parse(r.stdout);
  } catch {
    throw new Error(`agent-browser ${args.join(' ')}: ${(r.stderr || r.stdout || r.error?.message || '').trim().slice(0, 300)}`);
  }
  if (!out.success) throw new Error(`agent-browser ${args.slice(0, 2).join(' ')}: ${out.error}`);
  return out.data;
}
const ev = (js) => ab('eval', js).result;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const press = async (key, ms = 250) => { ab('press', key); await sleep(ms); };
const click = async (sel, ms = 250) => { ab('click', sel); await sleep(ms); };
async function until(js, what, ms = 6000) {
  const t0 = Date.now();
  for (;;) {
    const v = ev(js);
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
    await sleep(150);
  }
}

// Page probes (run in the page)
const isOpen = (id) => `document.getElementById('${id}').classList.contains('is-open')`;
const text = (id) => ev(`document.getElementById('${id}').textContent.trim()`);
const OPEN_LIST = `['title-overlay','select-overlay','menu-overlay','mouse-overlay','map-overlay','inventory-overlay',
  'npc-overlay','stash-overlay','upgrade-dock'].filter((id) => document.getElementById(id).classList.contains('is-open'))
  .map((id) => id.replace(/-overlay|-dock/, '')).join(',') || 'none'`;
const PAINTED = `((c) => { if (!c || c.classList.contains('is-hidden')) return false;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set();
  for (let i = 0; i < d.length; i += 4) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return seen.size >= 3; })`;
const FRAME_HASH = `(() => { const c = document.getElementById('game-canvas');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0x811c9dc5;
  for (let i = 0; i < d.length; i += 7) { h ^= d[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h; })()`;

// --- issue collection: drained after every step so each one is tagged with the step that caused it
// The session keeps errors and console across page loads, so only what is past the last read is new.
// The request list is cleared after each read (it holds every asset and grows fast).
let origin = '';
const issues = [];
const seen = { errors: 0, console: 0 };
const norm = (s) => String(s).split(origin).join('ORIGIN');
function drain(step) {
  const errors = ab('errors').errors;
  const messages = ab('console').messages;
  const failed = ab('network', 'requests').requests.filter((r) => r.status >= 400);
  ab('network', 'requests', '--clear');
  const found = [
    ...errors.slice(seen.errors).map((e) => ['pageerror', String(e.text).split('\n')[0]]),
    ...messages.slice(seen.console).filter((m) => m.type === 'error').map((m) => ['console', m.text]),
    ...failed.map((r) => ['http', `${r.status} ${r.method} ${r.url}`]),
  ];
  seen.errors = errors.length;
  seen.console = messages.length;
  // agent-browser keeps only the last 1000 console messages: clear well before that so offsets stay valid
  if (messages.length > 400 || errors.length > 400) {
    ab('console', '--clear');
    ab('errors', '--clear');
    seen.errors = seen.console = 0;
  }
  for (const [kind, message] of found) issues.push({ step, kind, message: norm(message) });
}

const log = [];
async function step(name, fn) {
  const lines = await fn();
  for (const l of [].concat(lines ?? [])) log.push(`${name}: ${l}`);
  drain(name);
}

// --- scenario
async function loadTitle() {
  ab('open', `${origin}/`);
  await until(isOpen('title-overlay'), 'title screen');
  await sleep(300);
}

// Edit the run save from a title-screen page (an in-game page re-saves on beforeunload), then CONTINUE.
async function seedAndContinue([wx, wz], extraJs = '') {
  await loadTitle();
  ev(`(async () => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    s.playerPos = { wx: ${wx}, wz: ${wz} }; if (s.worldState) s.worldState.playerPos = { wx: ${wx}, wz: ${wz} };
    ${extraJs}
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(s)); return true; })()`);
  await loadTitle();
  await click('#btn-continue', 0);
  await until(`!${isOpen('title-overlay')}`, 'continue to close the title');
  await sleep(700);
}

async function playRound([heroId, model], i) {
  const tag = `${heroId}/m${model}`;
  await step(`${tag} select+enter`, async () => {
    if (i === 0) await click('#btn-play');
    else if (i % 2) await press('Tab', 300);
    else { await press('Escape', 300); await click('#btn-switch-hero', 300); }
    await until(isOpen('select-overlay'), 'hero select');
    await click(`#select-cards [data-hero-id="${heroId}"]`, 300);
    const styles = await until(`(() => { const c = [...document.querySelectorAll('#select-model-cards [data-visual-style]')];
      return c.length && c.every((el) => ${PAINTED}(el.querySelector('canvas'))) && c.map((el) => el.dataset.visualStyle); })()`,
      'painted model cards');
    await click(`#select-model-cards [data-visual-style="${styles[model - 1]}"]`, 200);
    const choice = text('select-choice-pill');
    await click('#btn-enter-arena', 0);
    await until(`!${isOpen('select-overlay')}`, 'arena');
    await sleep(600);
    const portrait = ev(`${PAINTED}(document.getElementById('hero-portrait-canvas'))`);
    if (!portrait) throw new Error(`${tag}: hero portrait canvas has no painted pixels`);
    return [`via=${i === 0 ? 'title' : i % 2 ? 'tab' : 'menu'} models=${styles.length} all-painted`,
      `choice=${choice}`, `hero=${text('hero-name')} portrait=painted open=${ev(OPEN_LIST)}`];
  });

  await step(`${tag} keys`, async () => {
    for (const k of ['1', '2', '3', '4', '5']) await press(k, 400);
    const out = [];
    await press('v', 150);
    out.push(`sprint=${text('sprint-state-text')}`);
    await press('v', 150);
    if (STANCE_HEROES.has(heroId)) {
      await press('x', 300);
      out.push(`stance=${text('stance-label')}`);
    }
    await press('q', 200);
    await press('i', 300);
    out.push(`inventory=${ev(OPEN_LIST)}`);
    await press('i', 300);
    await press('m', 300);
    out.push(`map=${ev(OPEN_LIST)}`);
    await press('m', 300);
    out.push(`after=${ev(OPEN_LIST)}`);
    return out.join(' ');
  });
}

async function scenario() {
  await step('boot', async () => {
    await loadTitle();
    ab('set', 'viewport', '1280', '720');
    if (ev('localStorage.length') !== 0) throw new Error('browser session is not fresh (localStorage not empty)');
    return `open=${ev(OPEN_LIST)}`;
  });

  for (let i = 0; i < ROUNDS.length; i++) await playRound(ROUNDS[i], i);

  await step('menu+controls', async () => {
    const out = [];
    await press('Escape', 300);
    out.push(`esc=${ev(OPEN_LIST)}`);
    await click('#btn-mouse', 300);
    out.push(`controls=${ev(OPEN_LIST)}`);
    const panels = `['mouse','xbox'].filter((t) => !document.getElementById('controls-panel-' + t).classList.contains('is-hidden')).join()`;
    await click('#tab-controls-xbox', 300);
    out.push(`xbox-tab=${ev(panels)}`);
    await click('#tab-controls-mouse', 300);
    out.push(`mouse-tab=${ev(panels)}`);
    await press('Escape', 300);
    out.push(`back=${ev(OPEN_LIST)}`);
    if (ev(isOpen('menu-overlay'))) await press('Escape', 300);
    out.push(`closed=${ev(OPEN_LIST)}`);
    return out.join(' ');
  });

  await step('inventory equip', async () => {
    // A real ring built by the game's own factory, dropped in the backpack through the save
    await seedAndContinue(SPOTS.blacksmith, `const inv = await import('/src/game/inventory.js');
      s.backpack = [...(s.backpack || []), inv.createItemFromTemplate('copper_signet')];`);
    await press('i', 300);
    const ring = `!document.querySelector('#inv-equipped-slots [data-equip-slot="ring"]').classList.contains('is-empty')`;
    const before = ev(ring);
    await click('[data-inv-action="equip"]', 300);
    const after = ev(ring);
    await press('i', 300);
    return `ring-before=${before} ring-after=${after} closed=${ev(OPEN_LIST)}`;
  });

  await step('blacksmith', async () => {
    await press('e', 400);
    const out = [`open=${ev(OPEN_LIST)} npc=${text('npc-name')}`];
    for (const tab of ['enchant', 'fuse', 'forge']) {
      await click(`[data-bs-tab="${tab}"]`, 250);
      out.push(`tab=${ev(`document.querySelector('[data-bs-tab].is-active')?.dataset.bsTab`)}`);
    }
    await press('Escape', 300);
    out.push(`closed=${ev(OPEN_LIST)}`);
    return out.join(' ');
  });

  await step('alchemist', async () => {
    await seedAndContinue(SPOTS.alchemist);
    await press('e', 400);
    const opened = `open=${ev(OPEN_LIST)} npc=${text('npc-name')}`;
    await press('Escape', 300);
    return `${opened} closed=${ev(OPEN_LIST)}`;
  });

  await step('stash', async () => {
    await seedAndContinue(SPOTS.stash);
    await press('e', 400);
    const opened = `open=${ev(OPEN_LIST)}`;
    await press('Escape', 300);
    return `${opened} closed=${ev(OPEN_LIST)}`;
  });

  await step('level-up', async () => {
    await seedAndContinue(SPOTS.chest, 's.xp = Math.max(0, (s.xpToNext || 100) - 1);');
    await press('e', 0);
    await until(isOpen('upgrade-dock'), 'level-up cards', 5000);
    const cards = ev(`document.querySelectorAll('#upgrade-cards [data-upgrade-index]').length`);
    await click('[data-upgrade-index="0"]', 400);
    return `cards=${cards} level=${text('hero-level')} after=${ev(OPEN_LIST)}`;
  });

  await step('dungeon', async () => {
    await seedAndContinue(SPOTS.dungeon);
    const outside = text('zone-name');
    await press('e', 0);
    await until(`document.getElementById('zone-name').textContent.trim() !== ${JSON.stringify(outside)}`, 'dungeon zone', 8000);
    await sleep(1500);
    return `from=${outside} to=${text('zone-name')}`;
  });

  await step('new-run confirm', async () => {
    // A save exists: NEW RUN asks first, Escape keeps the run, Enter is left on CONTINUE
    await loadTitle();
    const focus = ev('document.activeElement?.id');
    await click('#btn-play', 300);
    const dialog = ev(`!!document.querySelector('.confirm-overlay')`);
    await press('Escape', 300);
    return `focus=${focus} dialog=${dialog} after-esc=${ev(`!!document.querySelector('.confirm-overlay')`)} open=${ev(OPEN_LIST)}`;
  });

  await step('continue', async () => {
    await loadTitle();
    await click('#btn-continue', 0);
    await until(`!${isOpen('title-overlay')}`, 'continue to close the title');
    await sleep(800);
    return `hero=${text('hero-name')} zone=${text('zone-name')} open=${ev(OPEN_LIST)}`;
  });

  await step('loop', async () => {
    const first = ev(FRAME_HASH);
    for (let i = 0; i < 10; i++) {
      await sleep(250);
      if (ev(FRAME_HASH) !== first) return 'game canvas still changing';
    }
    throw new Error('game loop stopped: game canvas did not change for 2.5 s');
  });
}

// --- harness
const freePort = () =>
  new Promise((res, rej) => {
    const s = createServer();
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });

let server = null;
let browserUsed = false;
function cleanup() {
  if (browserUsed) {
    spawnSync('agent-browser', ['close'], { env: abEnv, stdio: 'ignore', timeout: 30_000 });
    browserUsed = false;
  }
  if (server && server.exitCode === null && server.signalCode === null) server.kill('SIGTERM');
  server = null;
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { cleanup(); process.exit(130); });

function fail(msg) {
  console.log(`[smoke] FAIL: ${msg}`);
  process.exitCode = 1;
}

const t0 = Date.now();
let crash = null;
try {
  const build = spawnSync(process.execPath, [join(ROOT, 'scripts/build.mjs')], { cwd: ROOT, encoding: 'utf8' });
  if (build.status !== 0) {
    process.stdout.write(build.stdout + build.stderr);
    throw new Error('npm run build failed');
  }
  const port = await freePort();
  origin = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [join(ROOT, 'scripts/serve.mjs')], {
    cwd: ROOT, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: 'ignore',
  });
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${origin}/`)).ok) break; } catch {}
    if (i > 50) throw new Error('serve.mjs did not answer');
    await sleep(100);
  }
  browserUsed = true;
  await scenario();
} catch (err) {
  crash = err;
  if (browserUsed) {
    try { drain('crash'); } catch {}
  }
} finally {
  cleanup();
}

const ms = Date.now() - t0;
const known = existsSync(KNOWN) ? JSON.parse(readFileSync(KNOWN, 'utf8')) : [];
const isKnown = (i) => known.some((k) => k.kind === i.kind && k.message === i.message);
const fresh = issues.filter((i) => !isKnown(i));
const old = issues.filter(isKnown);

for (const l of log) console.log(`  ${l}`);
if (old.length) console.log(`[smoke] ${old.length} known issue(s) still present (smoke-known.json)`);
for (const i of fresh) console.log(`[smoke] NEW ${i.kind} at "${i.step}": ${i.message}`);

if (crash) fail(`${crash.message} (after ${log.length} log lines)`);
else if (fresh.length) fail(`${fresh.length} new error(s) in the browser`);
else if (ms > LIMIT_MS) fail(`took ${(ms / 1000).toFixed(0)} s, limit is ${LIMIT_MS / 1000} s`);
else if (UPDATE) {
  writeFileSync(BASELINE, JSON.stringify(log, null, 2) + '\n');
  console.log(`[smoke] PASS: baseline written (${log.length} lines) in ${(ms / 1000).toFixed(1)}s`);
} else if (!existsSync(BASELINE)) fail('no baseline yet: run npm run smoke -- --update');
else {
  const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const diff = [];
  for (let i = 0; i < Math.max(base.length, log.length); i++) {
    if (base[i] !== log[i]) diff.push(`    line ${i + 1}\n      want: ${base[i] ?? '(none)'}\n      got:  ${log[i] ?? '(none)'}`);
  }
  if (diff.length) {
    console.log(diff.slice(0, 10).join('\n'));
    fail(`${diff.length} log line(s) differ from scripts/dev/baselines/smoke.json`);
  } else {
    console.log(`[smoke] PASS: ${ROUNDS.length} hero rounds, ${log.length} log lines match, 0 new errors, ${(ms / 1000).toFixed(1)}s`);
  }
}
