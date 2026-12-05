import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
test('whole ESM graph links (named exports exist)', () => {
  const out = execFileSync(process.execPath, ['--experimental-vm-modules', new URL('./linkcheck.mjs', import.meta.url).pathname, '/Users/rheavictor/Code/apps/genesis-rpg/src/main.js'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  assert.match(out, /LINK OK/);
});
