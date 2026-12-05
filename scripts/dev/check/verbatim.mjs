// Move-only guard: every declaration that exists at HEAD must still exist somewhere under src/ with the same body
// (compared token by token, so whitespace and comments do not count). Checked: top-level function/class/const/let/var
// (exported too) and the declarations directly inside each top-level function (the giant closures: createHUD, boot,
// render, updatePlayerAction…). New declarations are fine. A function's body is its block (params may change); a
// variable's body is its initializer; a class's body is its class body.
// Exceptions: scripts/dev/verbatim-allow.txt, one "name  # reason" per line; an inner declaration also accepts
// "outer.name". Each refactor step overwrites that file with its own exceptions.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from 'acorn';
import { ROOT, listFiles, rel } from '../lib/esm.mjs';

const REF = 'HEAD';
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

// -> [{ name, kind, outer, toks, file, line }] where toks is the body's token texts
function declarations(code, file, allDepths) {
  const tokens = [];
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, onToken: tokens });
  const toks = (node) => {
    if (!node) return [];
    let lo = 0, hi = tokens.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (tokens[m].start < node.start) lo = m + 1; else hi = m; }
    const out = [];
    for (let i = lo; i < tokens.length && tokens[i].end <= node.end; i++) out.push(code.slice(tokens[i].start, tokens[i].end));
    return out;
  };
  const out = [];
  const add = (n, outer) => {
    const line = n.loc.start.line;
    if (n.type === 'FunctionDeclaration' && n.id) out.push({ name: n.id.name, kind: 'function', outer, toks: toks(n.body), file, line, fn: n });
    else if (n.type === 'ClassDeclaration' && n.id) out.push({ name: n.id.name, kind: 'class', outer, toks: toks(n.body), file, line });
    else if (n.type === 'VariableDeclaration') {
      for (const d of n.declarations) {
        const name = d.id.type === 'Identifier' ? d.id.name : toks(d.id).join(' '); // destructuring: keyed by its pattern
        const fn = d.init && /^(Arrow)?FunctionExpression$/.test(d.init.type) && d.init.body.type === 'BlockStatement' ? d.init : null;
        out.push({ name, kind: n.kind, outer, toks: toks(d.init), file, line, fn });
      }
    }
  };
  if (allDepths) {
    // working tree: any declaration at any depth may be where a HEAD declaration moved to
    const visit = (n, outer) => {
      if (!n || typeof n.type !== 'string') return;
      add(n, outer);
      for (const k in n) {
        const v = n[k];
        if (Array.isArray(v)) v.forEach((x) => visit(x, outer));
        else if (v && typeof v.type === 'string') visit(v, outer);
      }
    };
    visit(ast, null);
    return out;
  }
  for (const st of ast.body) {
    const n = st.type === 'ExportNamedDeclaration' || st.type === 'ExportDefaultDeclaration' ? st.declaration : st;
    if (!n) continue;
    const before = out.length;
    add(n, null);
    for (const d of out.slice(before)) if (d.fn) for (const inner of d.fn.body.body) add(inner, d.name);
  }
  return out;
}

const allowFile = join(ROOT, 'scripts/dev/verbatim-allow.txt');
const allow = new Set(existsSync(allowFile)
  ? readFileSync(allowFile, 'utf8').split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean) : []);

const have = new Map(); // "kind name" -> [{ joined, d }]
for (const abs of listFiles(join(ROOT, 'src'), ['.js'])) {
  for (const d of declarations(readFileSync(abs, 'utf8'), rel(abs), true)) {
    const k = `${d.kind} ${d.name}`;
    if (!have.has(k)) have.set(k, []);
    have.get(k).push({ joined: d.toks.join(' '), d });
  }
}

const headFiles = git('ls-tree', '-r', '--name-only', REF, '--', 'src').split('\n').filter((p) => p.endsWith('.js'));
const bad = [];
let total = 0, allowed = 0;
const usedAllow = new Set();
for (const path of headFiles) {
  for (const d of declarations(git('show', `${REF}:${path}`), path, false)) {
    total++;
    const cands = have.get(`${d.kind} ${d.name}`) || [];
    const joined = d.toks.join(' ');
    if (cands.some((c) => c.joined === joined)) continue;
    const label = d.outer ? `${d.outer}.${d.name}` : d.name;
    const hit = [label, d.name].find((x) => allow.has(x));
    if (hit) { allowed++; usedAllow.add(hit); continue; }
    if (!cands.length) { bad.push(`${path}:${d.line}: ${d.kind} ${label}: missing from the working tree`); continue; }
    // hint: first differing token against the closest same-name candidate
    let best = null;
    for (const c of cands) {
      let i = 0;
      while (i < d.toks.length && i < c.d.toks.length && d.toks[i] === c.d.toks[i]) i++;
      if (!best || i > best.i) best = { i, c };
    }
    const { i, c } = best;
    const ctx = (t) => `${i > 6 ? '… ' : ''}${t.slice(Math.max(0, i - 6), i).join(' ')} [${t.slice(i, i + 4).join(' ') || '<end>'}]`;
    bad.push(`${path}:${d.line}: ${d.kind} ${label}: body changed (vs ${c.d.file}:${c.d.line}, token ${i})\n` +
      `    ${REF}: ${ctx(d.toks)}\n    now : ${ctx(c.d.toks)}`);
  }
}
for (const a of allow) if (!usedAllow.has(a)) console.log(`[verbatim] note: allowed name not needed: ${a}`);
bad.forEach((b) => console.error(b));
console.log(`[verbatim] ${bad.length ? 'FAIL' : 'PASS'}: ${total} declarations from ${REF}, ${allowed} allowed exceptions, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
