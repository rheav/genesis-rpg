// npm run golden: runs every golden in its own node process (module state and Math.random patches stay
// isolated), in parallel, and compares each JSON output with scripts/dev/golden/baselines/<name>.json.
// usage: node run.mjs [--update] [name ...]     --update rewrites the baselines of the goldens that ran
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const GOLDENS = [ // [name, script, ...args]; slowest first so the parallel run ends sooner
  ['monsters', 'monsters.mjs'],
  ['monsters-nocursed', 'monsters.mjs', '--no-cursed'],
  ['data', 'data.mjs'],
  ['skills', 'skills.mjs'],
  ['world', 'world.mjs'],
  ['renderer', 'renderer.mjs'],
  ['world-extra', 'world-extra.mjs'],
  ['scene', 'scene.mjs'],
  ['hud', 'hud.mjs'],
  ['css', 'css.mjs'],
];
const args = process.argv.slice(2);
const update = args.includes('--update');
const only = args.filter((a) => !a.startsWith('--'));
const unknown = only.filter((n) => !GOLDENS.some(([g]) => g === n));
if (unknown.length) { console.error(`[golden] unknown golden: ${unknown.join(', ')}`); process.exit(2); }
const todo = GOLDENS.filter(([n]) => !only.length || only.includes(n));

function runOne([name, script, ...rest]) {
  return new Promise((done) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, [join(HERE, script), ...rest], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (code) => done({ name, code, out, err, secs: (Date.now() - t0) / 1000 }));
  });
}

// Paths of differing leaves, so a failure names the scenario instead of only "hash changed".
function diffPaths(a, b, path = '', out = []) {
  if (out.length >= 12) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffPaths(a[k], b[k], path ? `${path}.${k}` : k, out);
  } else if (JSON.stringify(a) !== JSON.stringify(b)) {
    const show = (v) => (v === undefined ? '(absent)' : JSON.stringify(v).slice(0, 160));
    out.push(`${path || '(root)'}\n      baseline: ${show(a)}\n      now:      ${show(b)}`);
  }
  return out;
}

const t0 = Date.now();
const queue = [...todo];
const results = [];
await Promise.all(Array.from({ length: Math.min(availableParallelism(), queue.length) }, async () => {
  while (queue.length) results.push(await runOne(queue.shift()));
}));

let failed = 0;
for (const [name] of todo) {
  const r = results.find((x) => x.name === name);
  const file = join(HERE, 'baselines', `${name}.json`);
  let now;
  try { now = JSON.parse(r.out); } catch { now = undefined; }
  if (r.code !== 0 || now === undefined) {
    failed++;
    console.log(`[golden] FAIL ${name}: exit ${r.code}, ${now === undefined ? 'no JSON output' : ''}\n${r.err.trim().split('\n').slice(0, 8).join('\n')}`);
    continue;
  }
  if (update) {
    writeFileSync(file, JSON.stringify(now, null, 1) + '\n');
    console.log(`[golden] wrote baselines/${name}.json (${r.secs.toFixed(1)}s)`);
    continue;
  }
  if (!existsSync(file)) { failed++; console.log(`[golden] FAIL ${name}: no baseline (run with --update on a known-good tree)`); continue; }
  const diffs = diffPaths(JSON.parse(readFileSync(file, 'utf8')), now);
  if (diffs.length) { failed++; console.log(`[golden] FAIL ${name} differs from baseline:\n  ${diffs.join('\n  ')}`); }
  else console.log(`[golden] ok ${name} (${r.secs.toFixed(1)}s)`);
}
const secs = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`[golden] ${failed ? 'FAIL' : 'PASS'}: ${todo.length - failed}/${todo.length} goldens ${update ? 'recorded' : 'match'} in ${secs}s`);
process.exit(failed ? 1 : 0);
