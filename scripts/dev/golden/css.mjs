// Golden: the stylesheet the browser ends up with. styles.css is flattened by inlining every local @import
// in place (nested ones too), comments dropped and whitespace collapsed, then hashed. Splitting styles.css
// into src/styles/*.css with contiguous cuts keeps the hash; reordering, dropping or editing a rule changes it.
// usage: node css.mjs [projectRoot]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { rootArg } from './lib.mjs';

const ROOT = rootArg();
function flatten(rel, seen = []) {
  if (seen.includes(rel)) throw new Error(`@import cycle: ${[...seen, rel].join(' -> ')}`);
  const css = readFileSync(join(ROOT, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return css.replace(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g, (stmt, spec) =>
    (/^[a-z]+:|^\/\//i.test(spec) ? stmt : ` ${flatten(join(dirname(rel), spec.split(/[?#]/)[0]), [...seen, rel])} `));
}
const flat = flatten('styles.css').replace(/\s+/g, ' ').trim();
console.log(JSON.stringify({
  rules: (flat.match(/}/g) || []).length,
  chars: flat.length,
  sha1: createHash('sha1').update(flat).digest('hex'),
}, null, 1));
