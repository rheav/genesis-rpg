// Read-only dependency analysis of a vanilla-ESM project (Genesis RPG).
// Usage: node analyze.mjs <projectRoot> [outDir]
// Writes <outDir>/graph.json and <outDir>/report.md; never writes inside projectRoot.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import { analyze as scopeAnalyze } from 'eslint-scope';
import { KEYS } from 'eslint-visitor-keys';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.argv[2] || '.');
const OUT = resolve(process.argv[3] || join(HERE, 'out'));
if (OUT.startsWith(ROOT + '/')) throw new Error('outDir must be outside the project (read-only rule)');

const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'delete', 'clear', 'add']);
const CANVAS_API = new Set(['fillRect', 'fillStyle', 'drawImage', 'beginPath', 'globalAlpha', 'save', 'restore', 'strokeStyle', 'putImageData', 'getImageData', 'createImageData', 'lineWidth', 'arc', 'fill', 'stroke', 'clearRect', 'imageSmoothingEnabled', 'font', 'fillText', 'translate', 'scale', 'setTransform', 'moveTo', 'lineTo', 'canvas', 'globalCompositeOperation', 'createLinearGradient', 'createRadialGradient', 'rect', 'closePath', 'clip', 'measureText', 'textAlign', 'textBaseline', 'shadowBlur', 'shadowColor', 'ellipse', 'rotate', 'resetTransform', 'filter', 'strokeRect']);
const AUDIO_API = new Set(['currentTime', 'createOscillator', 'createGain', 'destination', 'resume', 'state', 'createBiquadFilter', 'sampleRate', 'createBuffer', 'createBufferSource', 'createStereoPanner', 'createDynamicsCompressor', 'suspend', 'createConvolver', 'createDelay', 'createWaveShaper']);
const CTX_NAMES = new Set(['ctx', 'combatCtx']);
const CTX_ALIAS_NAMES = new Set(['c', 'cc', 'spreadCtx', 'context', 'combat']); // counted only if they touch known ctx fields
const CTX_SERVICES = new Set(['sceneManager', 'monsterManager', 'mgr', 'camera', 'scene', 'arena']);
const ENV_CALL = /(^|\.)(document|window|localStorage|addEventListener|removeEventListener|fetch|setInterval|setTimeout|requestAnimationFrame|console|boot)\b|^new URL$/;
const PLAYER_NAMES = new Set(['player']);
// approximate: monster entities travel under many local names; `m` is only counted in game/ and engine/renderer
const MONSTER_NAMES = new Set(['monster', 'mon', 'enemy', 'target', 'targetHit', 'boss', 'm']);
const BENIGN_CALLS = /^(Object\.(freeze|fromEntries|entries|keys|values|assign)|Array\.from|Array\.isArray|Math\.\w+|JSON\.\w+|String|Number|Boolean|Symbol|new (Map|Set|WeakMap|WeakSet|Array|Float32Array|Uint8Array|Uint32Array|Int16Array|Uint8ClampedArray|Float64Array|Int32Array)|.*\.(map|filter|reduce|flatMap|concat|slice|join|split|repeat|padStart|toFixed|trim|toUpperCase|toLowerCase|replace|every|some|find|sort|forEach))$/;

// ---------- helpers ----------
function walkJs(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) walkJs(full, out);
    else if (e.isFile() && /\.(m?js)$/.test(e.name)) out.push(full);
  }
  return out;
}
const rel = (p) => relative(ROOT, p);
const lineOf = (n) => n.loc.start.line;

function childNodes(node) {
  const keys = KEYS[node.type] || [];
  const out = [];
  for (const k of keys) {
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) { if (c && typeof c.type === 'string') out.push(c); }
    else if (v && typeof v.type === 'string') out.push(v);
  }
  return out;
}
function buildParents(ast) {
  const parents = new Map();
  const stack = [[ast, null]];
  while (stack.length) {
    const [n, p] = stack.pop();
    parents.set(n, p);
    for (const c of childNodes(n)) stack.push([c, n]);
  }
  return parents;
}
function skipChain(node, parents) {
  let top = node;
  let up = parents.get(top);
  while (up && (up.type === 'ChainExpression' || (up.type === 'TSNonNullExpression'))) { top = up; up = parents.get(up); }
  return { top, up };
}
function propName(member) {
  if (!member.computed) return member.property.name;
  if (member.property.type === 'Literal') return String(member.property.value);
  return '[computed]';
}
function srcSnippet(code, node, max = 90) {
  return code.slice(node.start, node.end).replace(/\s+/g, ' ').slice(0, max);
}
function calleeName(callee) {
  if (!callee) return '?';
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression') return `${calleeName(callee.object)}.${callee.computed ? '[]' : callee.property.name}`;
  if (callee.type === 'ChainExpression') return calleeName(callee.expression);
  if (callee.type === 'CallExpression') return `${calleeName(callee.callee)}()`;
  return callee.type;
}

/**
 * What happens to `expr` (a node that is `X` or `X.a`) when it is the object of a member access.
 * Returns { field, mode, nestedField } where mode ∈ read|write|call|delete|nested-mutate|chain.
 */
function classifyMember(expr, parents) {
  const parent = parents.get(expr);
  if (!parent || parent.type !== 'MemberExpression' || parent.object !== expr) return null;
  const field = propName(parent);
  const { top, up } = skipChain(parent, parents);
  if (up?.type === 'AssignmentExpression' && up.left === top) return { field, mode: up.operator === '=' ? 'write' : 'readwrite', node: parent };
  if (up?.type === 'UpdateExpression') return { field, mode: 'readwrite', node: parent };
  if (up?.type === 'UnaryExpression' && up.operator === 'delete') return { field, mode: 'delete', node: parent };
  if (up?.type === 'CallExpression' && up.callee === top) return { field, mode: 'call', node: parent };
  if ((up?.type === 'Property' && parents.get(up)?.type === 'ObjectPattern' && up.value === top) || up?.type === 'ArrayPattern' || (up?.type === 'ForOfStatement' && up.left === top) || (up?.type === 'ForInStatement' && up.left === top)) {
    return { field, mode: 'write', node: parent };
  }
  if (up?.type === 'MemberExpression' && up.object === top) {
    // nested chain X.field.sub...: find what happens at the end of the chain
    let cur = up;
    let last = propName(up);
    for (;;) {
      const s = skipChain(cur, parents);
      const u = s.up;
      if (u?.type === 'MemberExpression' && u.object === s.top) { cur = u; last = propName(u); continue; }
      if (u?.type === 'AssignmentExpression' && u.left === s.top) return { field, mode: 'nested-mutate', nested: last, node: parent };
      if (u?.type === 'UpdateExpression' || (u?.type === 'UnaryExpression' && u.operator === 'delete')) return { field, mode: 'nested-mutate', nested: last, node: parent };
      if (u?.type === 'CallExpression' && u.callee === s.top && MUTATORS.has(last)) return { field, mode: 'nested-mutate', nested: last + '()', node: parent };
      return { field, mode: 'read', chained: true, node: parent };
    }
  }
  return { field, mode: 'read', node: parent };
}

/** Fields read/written via whole-object patterns: destructuring and Object.assign. */
function classifyWhole(idNode, parents) {
  const { top, up } = skipChain(idNode, parents);
  if (up?.type === 'VariableDeclarator' && up.init === top && up.id.type === 'ObjectPattern') {
    return up.id.properties.filter((p) => p.type === 'Property').map((p) => ({ field: p.computed ? '[computed]' : (p.key.name ?? String(p.key.value)), mode: 'read', node: idNode }));
  }
  if (up?.type === 'CallExpression' && up.arguments[0] === top && calleeName(up.callee) === 'Object.assign') {
    const out = [];
    for (const a of up.arguments.slice(1)) {
      if (a.type === 'ObjectExpression') for (const p of a.properties) out.push({ field: p.type === 'SpreadElement' ? '[spread]' : (p.key?.name ?? String(p.key?.value)), mode: 'write', node: idNode });
      else out.push({ field: '[assign-spread]', mode: 'write', node: idNode });
    }
    return out;
  }
  if (up?.type === 'SpreadElement') return [{ field: '[spread-read]', mode: 'read', node: idNode }];
  return [];
}

// ---------- parse ----------
const htmlPath = join(ROOT, 'index.html');
const html = existsSync(htmlPath) ? readFileSync(htmlPath, 'utf8') : '';
const htmlScripts = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => ({ attrs: m[1].trim(), src: (m[1].match(/\bsrc=["']([^"']+)["']/) || [])[1] || null }));
const htmlLinks = [...html.matchAll(/<link\b([^>]*)>/gi)].map((m) => m[1].trim());
const htmlIds = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]));

const files = walkJs(join(ROOT, 'src')).sort();
const mods = new Map();

for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true });
  const sm = scopeAnalyze(ast, { ecmaVersion: 2022, sourceType: 'module', childVisitorKeys: KEYS, fallback: 'iteration' });
  const parents = buildParents(ast);
  const moduleScope = sm.globalScope.childScopes.find((s) => s.type === 'module');
  mods.set(rel(file), { file, rel: rel(file), code, ast, sm, parents, moduleScope, lines: code.split('\n').length });
}

const resolveSpec = (fromRel, spec) => rel(resolve(dirname(join(ROOT, fromRel)), spec));
const isInternal = (r) => r.startsWith('src/');

// ---------- imports / exports ----------
for (const m of mods.values()) {
  m.imports = []; // { source, target, specifiers: [{imported, local, kind, uses, members?, wholeUses?, mutations[] }], dynamic }
  m.exports = []; // { name, local, kind, line, reexportFrom? }
  for (const node of m.ast.body) {
    if (node.type === 'ImportDeclaration') {
      const target = resolveSpec(m.rel, node.source.value);
      const specifiers = node.specifiers.map((s) => {
        const local = s.local.name;
        const kind = s.type === 'ImportNamespaceSpecifier' ? 'namespace' : s.type === 'ImportDefaultSpecifier' ? 'default' : 'named';
        const imported = kind === 'named' ? (s.imported.name ?? s.imported.value) : kind === 'default' ? 'default' : '*';
        const v = m.moduleScope.set.get(local);
        const refs = v ? v.references : [];
        const members = new Set();
        let wholeUses = 0;
        const mutations = [];
        for (const r of refs) {
          const c = classifyMember(r.identifier, m.parents);
          if (c) {
            if (kind === 'namespace') members.add(c.field);
            if (c.mode === 'write' || c.mode === 'readwrite' || c.mode === 'delete' || c.mode === 'nested-mutate' || (c.mode === 'call' && MUTATORS.has(c.field))) {
              mutations.push({ line: lineOf(r.identifier), what: `${local}.${c.field}${c.nested ? '.' + c.nested : ''} (${c.mode})` });
            }
          } else wholeUses++;
        }
        return { imported, local, kind, uses: refs.length, members: [...members], wholeUses, mutations };
      });
      m.imports.push({ source: node.source.value, target, specifiers, dynamic: false, line: lineOf(node) });
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.declaration) {
        const d = node.declaration;
        if (d.type === 'VariableDeclaration') {
          for (const decl of d.declarations) {
            for (const name of patternNames(decl.id)) m.exports.push({ name, local: name, kind: d.kind, line: lineOf(node), initType: decl.init?.type || null });
          }
        } else m.exports.push({ name: d.id.name, local: d.id.name, kind: d.type === 'FunctionDeclaration' ? 'function' : 'class', line: lineOf(node) });
      }
      for (const s of node.specifiers || []) {
        const name = s.exported.name ?? s.exported.value;
        const local = s.local.name ?? s.local.value;
        m.exports.push({ name, local, kind: node.source ? 're-export' : 'specifier', line: lineOf(node), reexportFrom: node.source ? resolveSpec(m.rel, node.source.value) : null });
        if (node.source) m.imports.push({ source: node.source.value, target: resolveSpec(m.rel, node.source.value), specifiers: [{ imported: local, local: null, kind: 're-export', uses: 1, members: [], wholeUses: 0, mutations: [] }], dynamic: false, line: lineOf(node) });
      }
    } else if (node.type === 'ExportDefaultDeclaration') {
      m.exports.push({ name: 'default', local: node.declaration.id?.name || null, kind: 'default', line: lineOf(node) });
    } else if (node.type === 'ExportAllDeclaration') {
      m.exports.push({ name: '*', local: null, kind: 'export-all', line: lineOf(node), reexportFrom: resolveSpec(m.rel, node.source.value) });
      m.imports.push({ source: node.source.value, target: resolveSpec(m.rel, node.source.value), specifiers: [{ imported: '*', local: null, kind: 're-export', uses: 1, members: [], wholeUses: 0, mutations: [] }], dynamic: false, line: lineOf(node) });
    }
  }
  // dynamic import()
  for (const [node] of m.parents) {
    if (node.type === 'ImportExpression') {
      const spec = node.source.type === 'Literal' ? node.source.value : null;
      m.imports.push({ source: spec ?? srcSnippet(m.code, node.source), target: spec ? resolveSpec(m.rel, spec) : null, specifiers: [], dynamic: true, line: lineOf(node) });
    }
  }
  // internal uses of exported locals
  for (const e of m.exports) {
    const v = e.local && m.moduleScope.set.get(e.local);
    e.internalUses = v ? v.references.filter((r) => !(r.init) && !isExportSpecifierRef(r, m.parents)).length : 0;
  }
}

function patternNames(p) {
  if (!p) return [];
  if (p.type === 'Identifier') return [p.name];
  if (p.type === 'ObjectPattern') return p.properties.flatMap((q) => patternNames(q.type === 'RestElement' ? q.argument : q.value));
  if (p.type === 'ArrayPattern') return p.elements.flatMap((q) => patternNames(q));
  if (p.type === 'AssignmentPattern') return patternNames(p.left);
  if (p.type === 'RestElement') return patternNames(p.argument);
  return [];
}
function isExportSpecifierRef(ref, parents) {
  const p = parents.get(ref.identifier);
  return p?.type === 'ExportSpecifier';
}

// consumers of each export
const consumers = new Map(); // key target::name -> [{ by, local, uses }]
const dynTargets = new Map(); // target -> [by:line]
for (const m of mods.values()) {
  for (const imp of m.imports) {
    if (!imp.target || !isInternal(imp.target)) continue;
    if (imp.dynamic) {
      (dynTargets.get(imp.target) || dynTargets.set(imp.target, []).get(imp.target)).push(`${m.rel}:${imp.line}`);
      // heuristic: an export of the target counts as dynamically consumed if the importer reads `<anything>.<exportName>`
      const target = mods.get(imp.target);
      if (!m.memberNames) { m.memberNames = new Set(); for (const [n] of m.parents) if (n.type === 'MemberExpression' && !n.computed) m.memberNames.add(n.property.name); }
      for (const e of target?.exports || []) if (m.memberNames.has(e.name)) {
        const k = `${imp.target}::${e.name}`;
        (consumers.get(k) || consumers.set(k, []).get(k)).push({ by: m.rel, local: null, uses: 1, kind: 'dynamic' });
      }
      continue;
    }
    for (const s of imp.specifiers) {
      const names = s.kind === 'namespace' ? s.members : [s.imported];
      for (const n of names) {
        const k = `${imp.target}::${n}`;
        (consumers.get(k) || consumers.set(k, []).get(k)).push({ by: m.rel, local: s.local, uses: s.uses, kind: s.kind });
      }
    }
  }
}

// ---------- cycles (Tarjan over internal static edges; dynamic separately) ----------
function sccs(edgeFn) {
  let idx = 0; const stack = []; const on = new Set(); const index = new Map(); const low = new Map(); const out = [];
  const nodes = [...mods.keys()];
  function strong(v) {
    index.set(v, idx); low.set(v, idx); idx++; stack.push(v); on.add(v);
    for (const w of edgeFn(v)) {
      if (!index.has(w)) { strong(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (on.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
    }
    if (low.get(v) === index.get(v)) {
      const comp = []; let w;
      do { w = stack.pop(); on.delete(w); comp.push(w); } while (w !== v);
      if (comp.length > 1) out.push(comp.sort());
    }
  }
  for (const v of nodes) if (!index.has(v)) strong(v);
  return out;
}
const staticEdges = (v) => [...new Set(mods.get(v).imports.filter((i) => !i.dynamic && i.target && mods.has(i.target)).map((i) => i.target))];
const allEdges = (v) => [...new Set(mods.get(v).imports.filter((i) => i.target && mods.has(i.target)).map((i) => i.target))];
const staticCycles = sccs(staticEdges);
const allCycles = sccs(allEdges);
// elementary 2-cycles and the symbols that create each direction
const directCycles = [];
for (const a of mods.keys()) for (const b of staticEdges(a)) if (a < b && staticEdges(b).includes(a)) directCycles.push([a, b]);
function edgeSymbols(a, b) {
  return mods.get(a).imports.filter((i) => i.target === b && !i.dynamic).flatMap((i) => i.specifiers.flatMap((s) => (s.kind === 'namespace' ? s.members.map((x) => `*.${x}`) : [s.imported])));
}
// does any top-level (import-time) code in a cycle member call into the other side? -> TDZ risk
function topLevelUsesOfImports(m) {
  const res = [];
  for (const imp of m.imports) {
    if (imp.dynamic || !mods.has(imp.target)) continue;
    for (const s of imp.specifiers) {
      const v = s.local && m.moduleScope.set.get(s.local);
      if (!v) continue;
      for (const r of v.references) if (r.from === m.moduleScope) res.push({ target: imp.target, name: s.local, line: lineOf(r.identifier) });
    }
  }
  return res;
}

// ---------- module-level mutable state ----------
function analyzeModuleState(m) {
  const out = [];
  const exportedLocals = new Set(m.exports.map((e) => e.local));
  for (const v of m.moduleScope.variables) {
    const def = v.defs[0];
    if (!def || def.type !== 'Variable') continue;
    const kind = def.parent.kind;
    const init = def.node.init;
    const initType = init ? (init.type === 'NewExpression' ? `new ${calleeName(init.callee)}` : init.type === 'CallExpression' ? `${calleeName(init.callee)}()` : init.type) : 'undefined';
    const reassign = v.references.filter((r) => r.isWrite() && !r.init).map((r) => lineOf(r.identifier));
    const memberMut = [];
    for (const r of v.references) {
      const c = classifyMember(r.identifier, m.parents);
      if (!c) continue;
      if (c.mode === 'write' || c.mode === 'readwrite' || c.mode === 'delete' || c.mode === 'nested-mutate' || (c.mode === 'call' && MUTATORS.has(c.field)) || (c.field === 'length' && c.mode === 'write')) {
        memberMut.push(lineOf(r.identifier));
      }
    }
    const isObjInit = init && /^(ArrayExpression|ObjectExpression|NewExpression)$/.test(init.type);
    if (kind === 'const' && !memberMut.length) continue; // immutable in practice (or only mutated via aliases we can't see)
    if (kind === 'const' && !isObjInit && !memberMut.length) continue;
    out.push({ name: v.name, kind, line: lineOf(def.name), init: initType, reassignedAt: reassign, mutatedAt: memberMut, exported: exportedLocals.has(v.name), refs: v.references.length });
  }
  return out;
}

// ---------- import-time side effects ----------
function topLevelSideEffects(m) {
  const res = [];
  function callsOutsideFunctions(node, acc) {
    if (!node) return acc;
    if (/^(FunctionExpression|ArrowFunctionExpression|FunctionDeclaration|ClassBody)$/.test(node.type)) return acc;
    if (node.type === 'CallExpression' || node.type === 'NewExpression' || node.type === 'TaggedTemplateExpression' || node.type === 'AwaitExpression') {
      const name = node.type === 'NewExpression' ? `new ${calleeName(node.callee)}` : node.type === 'CallExpression' ? calleeName(node.callee) : node.type;
      acc.push({ name, line: lineOf(node) });
    }
    for (const c of childNodes(node)) callsOutsideFunctions(c, acc);
    return acc;
  }
  for (const stmt of m.ast.body) {
    let s = stmt;
    if (s.type === 'ExportNamedDeclaration') { if (!s.declaration) continue; s = s.declaration; }
    if (s.type === 'ImportDeclaration' || s.type === 'FunctionDeclaration' || s.type === 'ExportAllDeclaration') continue;
    if (s.type === 'ExportDefaultDeclaration') s = s.declaration;
    if (s.type === 'VariableDeclaration') {
      for (const d of s.declarations) {
        const calls = callsOutsideFunctions(d.init, []);
        const effectful = calls.filter((c) => !BENIGN_CALLS.test(c.name));
        if (effectful.length) res.push({ line: lineOf(d), what: `${s.kind} ${patternNames(d.id).join(',')} = …`, calls: [...new Set(effectful.map((c) => c.name))], env: effectful.some((c) => ENV_CALL.test(c.name)) });
      }
    } else if (s.type === 'ClassDeclaration') {
      continue;
    } else {
      const calls = callsOutsideFunctions(s, []);
      res.push({ line: lineOf(s), what: `${s.type}: ${srcSnippet(m.code, s, 70)}`, calls: [...new Set(calls.map((c) => c.name))], env: true });
    }
  }
  return res;
}

// ---------- shared objects: combat ctx + player ----------
const CTX_KEYS = new Set();
{
  const mm = mods.get('src/main.js');
  for (const [node] of mm ? mm.parents : []) {
    if (node.type === 'VariableDeclarator' && node.id.name === 'combatCtx' && node.init?.type === 'ObjectExpression') for (const p of node.init.properties) if (p.key) CTX_KEYS.add(p.key.name ?? String(p.key.value));
  }
}
const fieldMap = { ctx: new Map(), player: new Map(), monster: new Map() };
const ctxServices = new Map(); // service -> field -> { file -> {read,call,write} }
function recService(svc, field, file, mode) {
  if (!ctxServices.has(svc)) ctxServices.set(svc, new Map());
  const f = ctxServices.get(svc);
  if (!f.has(field)) f.set(field, new Map());
  const byFile = f.get(field);
  const k = mode === 'readwrite' || mode === 'nested-mutate' ? 'write' : mode;
  const cur = byFile.get(file) || {};
  cur[k] = (cur[k] || 0) + 1;
  byFile.set(file, cur);
}
const ctxVarKinds = []; // per file: {file, name, line, kind}
function rec(obj, field, file, mode, line, extra) {
  const map = fieldMap[obj];
  if (!map.has(field)) map.set(field, { field, declared: null, reads: new Map(), writes: new Map(), calls: new Map(), nested: new Map(), deletes: new Map(), firstLines: new Map() });
  const f = map.get(field);
  const bucket = mode === 'read' ? f.reads : mode === 'call' ? f.calls : mode === 'nested-mutate' ? f.nested : mode === 'delete' ? f.deletes : f.writes;
  bucket.set(file, (bucket.get(file) || 0) + 1);
  if (mode !== 'read' && mode !== 'call') {
    const k = `${mode}@${file}`;
    if (!f.firstLines.has(k)) f.firstLines.set(k, []);
    const arr = f.firstLines.get(k);
    if (arr.length < 4) arr.push(line + (extra ? `(${extra})` : ''));
  }
}
function recordAccess(obj, exprNode, m) {
  const c = classifyMember(exprNode, m.parents);
  if (c) {
    rec(obj, c.field, m.rel, c.mode === 'readwrite' ? 'write' : c.mode, lineOf(exprNode), c.nested);
    if (obj === 'ctx' && c.field === 'player') recordAccess('player', c.node, m); // ctx.player.X
    else if (obj === 'ctx' && CTX_SERVICES.has(c.field)) { const sv = classifyMember(c.node, m.parents); if (sv) recService(c.field, sv.field, m.rel, sv.mode); }
    return;
  }
  for (const w of classifyWhole(exprNode, m.parents)) rec(obj, w.field, m.rel, w.mode, lineOf(exprNode));
}
for (const m of mods.values()) {
  for (const scope of m.sm.scopes) {
    for (const v of scope.variables) {
      if (!v.defs.length) continue;
      if (CTX_NAMES.has(v.name) || CTX_ALIAS_NAMES.has(v.name)) {
        const members = new Set();
        for (const r of v.references) { const c = classifyMember(r.identifier, m.parents); if (c) members.add(c.field); }
        const touchesCtx = [...members].some((x) => CTX_KEYS.has(x) || /^on[A-Z]|^request[A-Z]/.test(x));
        if (CTX_ALIAS_NAMES.has(v.name) && !touchesCtx) continue;
        const kind = [...members].some((x) => CANVAS_API.has(x)) ? 'canvas2d' : [...members].some((x) => AUDIO_API.has(x)) ? 'audio' : members.size === 0 ? 'passthrough' : touchesCtx ? 'combat' : 'combat?';
        if (kind === 'passthrough') { ctxVarKinds.push({ file: m.rel, name: v.name, line: lineOf(v.defs[0].name), kind, defType: v.defs[0].type }); continue; }
        ctxVarKinds.push({ file: m.rel, name: v.name, line: lineOf(v.defs[0].name), kind, defType: v.defs[0].type });
        if (kind !== 'combat' && kind !== 'combat?') continue;
        for (const r of v.references) if (!r.init) recordAccess('ctx', r.identifier, m);
      } else if (PLAYER_NAMES.has(v.name)) {
        for (const r of v.references) if (!r.init) recordAccess('player', r.identifier, m);
      } else if (MONSTER_NAMES.has(v.name) && /^src\/(game\/(skills|monsters)|engine\/renderer)\.js$/.test(m.rel)) {
        for (const r of v.references) if (!r.init) recordAccess('monster', r.identifier, m);
      }
    }
  }
}
// declared fields: combatCtx literal in main.js and player literal in heroes.js
function literalKeys(m, varName) {
  for (const scope of m.sm.scopes) {
    const v = scope.set.get(varName);
    const init = v?.defs[0]?.node?.init;
    if (init?.type === 'ObjectExpression') {
      return { line: lineOf(init), keys: init.properties.map((p) => (p.type === 'SpreadElement' ? { key: '...spread', kind: 'spread' } : { key: p.key.name ?? String(p.key.value), kind: p.kind !== 'init' ? p.kind : p.method || /Function/.test(p.value.type) ? 'method' : 'data', line: lineOf(p) })) };
    }
  }
  return null;
}
const ctxLit = mods.has('src/main.js') ? literalKeys(mods.get('src/main.js'), 'combatCtx') : null;
const playerLit = mods.has('src/game/heroes.js') ? literalKeys(mods.get('src/game/heroes.js'), 'player') : null;
for (const [obj, lit, file] of [['ctx', ctxLit, 'src/main.js'], ['player', playerLit, 'src/game/heroes.js']]) {
  if (!lit) continue;
  for (const k of lit.keys) {
    if (!fieldMap[obj].has(k.key)) fieldMap[obj].set(k.key, { field: k.key, declared: null, reads: new Map(), writes: new Map(), calls: new Map(), nested: new Map(), deletes: new Map(), firstLines: new Map() });
    const prev = fieldMap[obj].get(k.key).declared;
    fieldMap[obj].get(k.key).declared = prev ? { ...prev, kind: prev.kind + '+' + k.kind } : { file, line: k.line, kind: k.kind };
  }
}

// ---------- big functions / factory closures ----------
// A factory like createHUD() keeps its state in closure `let`s shared by inner functions:
// that shared closure state is what makes a split hard, so measure it.
function bigFunctions(m, minLines = 150) {
  const out = [];
  for (const stmt of m.ast.body) {
    const fn = stmt.type === 'ExportNamedDeclaration' ? stmt.declaration : stmt;
    if (!fn || fn.type !== 'FunctionDeclaration') continue;
    const span = fn.loc.end.line - fn.loc.start.line + 1;
    if (span < minLines) continue;
    const scope = m.sm.acquire(fn);
    let lets = 0; let closureWritten = 0; let consts = 0; let innerFns = 0; const sharedLets = [];
    for (const v of scope.variables) {
      const d = v.defs[0];
      if (!d) continue;
      if (d.type === 'FunctionName') { innerFns++; continue; }
      if (d.type !== 'Variable') continue;
      if (d.parent.kind === 'const') { consts++; continue; }
      lets++;
      const writers = new Set(v.references.filter((r) => r.isWrite() && !r.init && r.from.variableScope !== scope).map((r) => r.from.block));
      if (writers.size) { closureWritten++; sharedLets.push(v.name); }
    }
    // how widely each closure variable is shared among the factory's inner functions (direct child scopes)
    const shared = [];
    if (sharedLets.length >= 5) {
      const ownerOf = (s) => { while (s && s.upper !== scope) s = s.upper; return s; };
      for (const v of scope.variables) {
        const d = v.defs[0];
        if (!d || d.type !== 'Variable' || d.parent.kind !== 'let') continue;
        const users = new Set(); const writers = new Set();
        for (const r of v.references) {
          if (r.from === scope) continue;
          const o = ownerOf(r.from);
          const nm = o?.block.id?.name || (o?.block.type === 'ArrowFunctionExpression' || o?.block.type === 'FunctionExpression' ? `anon@${o.block.loc.start.line}` : null);
          if (!nm) continue;
          users.add(nm);
          if (r.isWrite() && !r.init) writers.add(nm);
        }
        shared.push({ name: v.name, users: users.size, writers: writers.size });
      }
      shared.sort((a, b) => b.users - a.users);
    }
    const ret = fn.body.body.find((x) => x.type === 'ReturnStatement' && x.argument?.type === 'ObjectExpression');
    out.push({ name: fn.id.name, line: fn.loc.start.line, span, exported: stmt.type === 'ExportNamedDeclaration', lets, consts, innerFns, closureWrittenLets: closureWritten, sharedLetsSample: sharedLets.slice(0, 12), closureSharing: shared, returnedApi: ret ? ret.argument.properties.length : null });
  }
  return out;
}

// members used on instances created by imported factories (createX(...)) — the de-facto API surface
const factoryApi = new Map(); // `${target}::${factory}` -> Map(file -> Set(members))
for (const m of mods.values()) {
  const factoryLocals = new Map();
  for (const imp of m.imports) for (const s of imp.specifiers) if (s.local && /^create[A-Z]/.test(s.imported)) factoryLocals.set(s.local, `${imp.target}::${s.imported}`);
  for (const scope of m.sm.scopes) for (const v of scope.variables) {
    const init = v.defs[0]?.node?.init;
    const key = init?.type === 'CallExpression' && init.callee.type === 'Identifier' ? factoryLocals.get(init.callee.name) : null;
    if (!key) continue;
    if (!factoryApi.has(key)) factoryApi.set(key, new Map());
    const set = factoryApi.get(key).get(m.rel) || new Set();
    for (const r of v.references) { const c = classifyMember(r.identifier, m.parents); if (c) set.add(c.field); }
    factoryApi.get(key).set(m.rel, set);
  }
}

// ---------- DOM coupling ----------
function domLookups(m) {
  const ids = new Map();
  let selectors = 0;
  for (const [node] of m.parents) {
    if (node.type !== 'CallExpression') continue;
    const n = calleeName(node.callee);
    const a0 = node.arguments[0];
    if (/getElementById$/.test(n) && a0?.type === 'Literal') ids.set(a0.value, (ids.get(a0.value) || 0) + 1);
    else if (/querySelector(All)?$/.test(n)) {
      selectors++;
      if (a0?.type === 'Literal') for (const mm of String(a0.value).matchAll(/#([\w-]+)/g)) ids.set(mm[1], (ids.get(mm[1]) || 0) + 1);
    }
  }
  return { ids, selectors };
}

// ---------- assemble ----------
const result = { root: ROOT, generatedAt: new Date().toISOString(), html: { scripts: htmlScripts, links: htmlLinks, idCount: htmlIds.size }, modules: {}, cycles: { static: staticCycles, withDynamic: allCycles, direct: directCycles.map(([a, b]) => ({ a, b, aToB: edgeSymbols(a, b), bToA: edgeSymbols(b, a) })) }, unusedExports: [], fields: {}, ctxVarKinds, ctxServices: {}, factoryApi: {} };
for (const m of mods.values()) {
  const dyn = dynTargets.get(m.rel) || [];
  const exportsOut = m.exports.map((e) => {
    const cons = consumers.get(`${m.rel}::${e.name}`) || [];
    return { ...e, consumers: cons.map((c) => `${c.by}${c.kind === 'namespace' ? ' (ns)' : c.kind === 'dynamic' ? ' (dyn)' : ''}`), dynamicallyImportedBy: dyn };
  });
  for (const e of exportsOut) if (!e.consumers.length && m.rel !== 'src/main.js') result.unusedExports.push({ file: m.rel, name: e.name, kind: e.kind, line: e.line, internalUses: e.internalUses, maybeDynamic: dyn.length > 0 });
  const importedBy = [...mods.values()].filter((o) => o.imports.some((i) => i.target === m.rel)).map((o) => o.rel + (o.imports.some((i) => i.target === m.rel && i.dynamic) && !o.imports.some((i) => i.target === m.rel && !i.dynamic) ? ' (dynamic)' : ''));
  const dom = domLookups(m);
  result.modules[m.rel] = {
    lines: m.lines,
    imports: m.imports.map((i) => ({ target: i.target, dynamic: i.dynamic, line: i.line, symbols: i.specifiers.map((s) => (s.kind === 'namespace' ? `* as ${s.local}${s.members.length ? ' [' + s.members.join(',') + ']' : ''}${s.wholeUses ? ' (passed whole x' + s.wholeUses + ')' : ''}` : s.local && s.local !== s.imported ? `${s.imported} as ${s.local}` : s.imported) + (s.uses === 0 && s.kind !== 're-export' ? ' (UNUSED)' : '')), mutationsOfImports: i.specifiers.flatMap((s) => s.mutations) })),
    importedBy,
    exports: exportsOut,
    mutableState: analyzeModuleState(m),
    bigFunctions: bigFunctions(m),
    sideEffects: topLevelSideEffects(m),
    topLevelUsesOfImports: topLevelUsesOfImports(m),
    dom: { ids: Object.fromEntries(dom.ids), selectors: dom.selectors, missingIds: [...dom.ids.keys()].filter((id) => !htmlIds.has(id)) },
  };
}
for (const obj of ['ctx', 'player', 'monster']) {
  result.fields[obj] = [...fieldMap[obj].values()].map((f) => ({
    field: f.field,
    declared: f.declared,
    reads: Object.fromEntries(f.reads),
    calls: Object.fromEntries(f.calls),
    writes: Object.fromEntries(f.writes),
    nestedMutations: Object.fromEntries(f.nested),
    deletes: Object.fromEntries(f.deletes),
    writeLines: Object.fromEntries(f.firstLines),
  })).sort((a, b) => a.field.localeCompare(b.field));
}

for (const [svc, fields] of ctxServices) result.ctxServices[svc] = Object.fromEntries([...fields].map(([f, byFile]) => [f, Object.fromEntries(byFile)]));
for (const [k, byFile] of factoryApi) result.factoryApi[k] = Object.fromEntries([...byFile].map(([f, set]) => [f, [...set].sort()]));

// ---------- duplicated top-level helpers across modules ----------
// Same name declared at top level in 2+ files; `identical` = same source text once whitespace is collapsed.
{
  const byName = new Map();
  for (const m of mods.values()) for (const st of m.ast.body) {
    const d = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
    const items = d.type === 'FunctionDeclaration' ? [[d.id.name, d]] : d.type === 'VariableDeclaration' ? d.declarations.filter((x) => x.id.type === 'Identifier').map((x) => [x.id.name, x]) : [];
    for (const [name, node] of items) {
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push({ file: m.rel, line: lineOf(node), text: m.code.slice(node.start, node.end).replace(/\s+/g, ' ') });
    }
  }
  result.duplicates = [...byName].filter(([, arr]) => new Set(arr.map((a) => a.file)).size > 1).map(([name, arr]) => ({ name, where: arr.map((a) => `${a.file}:${a.line}`), identical: new Set(arr.map((a) => a.text)).size === 1 }));
}

// ---------- markdown ----------
const short = (p) => p.replace(/^src\//, '').replace(/^vendor\/pixelfx\/src\//, 'pixelfx/');
const fmtCounts = (o) => Object.entries(o).map(([k, v]) => `${short(k)}×${v}`).join(', ');
const md = [];
md.push(`# Genesis RPG — dependency report (${result.generatedAt})`, '');
md.push(`index.html scripts: ${htmlScripts.map((s) => s.src || '(inline)').join(', ')}; links: ${htmlLinks.length}; ids: ${htmlIds.size}`, '');
md.push('## Import graph (internal edges)', '', '| file | lines | imports (internal, with symbols) | vendor imports | imported by |', '|---|---|---|---|---|');
for (const [r, mm] of Object.entries(result.modules)) {
  const internal = mm.imports.filter((i) => i.target && isInternal(i.target)).map((i) => `**${short(i.target)}**${i.dynamic ? ' (dynamic import())' : ''}: ${i.symbols.join(', ')}`);
  const vend = mm.imports.filter((i) => i.target && !isInternal(i.target));
  md.push(`| ${short(r)} | ${mm.lines} | ${internal.join('<br>') || '—'} | ${vend.length} | ${mm.importedBy.map(short).join(', ') || '— (entry)'} |`);
}
md.push('', '## Exports and consumers', '', '| file | export | kind | line | consumers | internal uses |', '|---|---|---|---|---|---|');
for (const [r, mm] of Object.entries(result.modules)) for (const e of mm.exports) md.push(`| ${short(r)} | ${e.name} | ${e.kind} | ${e.line} | ${e.consumers.map(short).join(', ') || (e.dynamicallyImportedBy.length ? '(dynamic only?)' : '**none**')} | ${e.internalUses} |`);
md.push('', '## Unused exports', '', '| file | export | kind | line | internal uses | target of dynamic import? |', '|---|---|---|---|---|---|');
for (const u of result.unusedExports) md.push(`| ${short(u.file)} | ${u.name} | ${u.kind} | ${u.line} | ${u.internalUses} | ${u.maybeDynamic ? 'yes' : ''} |`);
md.push('', '## Cycles', '', `Static SCCs: ${JSON.stringify(staticCycles.map((c) => c.map(short)))}`, `With dynamic edges: ${JSON.stringify(allCycles.map((c) => c.map(short)))}`, '', '| A | B | A imports from B | B imports from A |', '|---|---|---|---|');
for (const d of result.cycles.direct) md.push(`| ${short(d.a)} | ${short(d.b)} | ${d.aToB.join(', ')} | ${d.bToA.join(', ')} |`);
md.push('', '### Import-time use of imported bindings (TDZ risk inside cycles)', '');
for (const [r, mm] of Object.entries(result.modules)) if (mm.topLevelUsesOfImports.length) md.push(`- ${short(r)}: ${mm.topLevelUsesOfImports.map((u) => `${u.name}←${short(u.target)}:${u.line}`).join(', ')}`);
md.push('', '## Cross-module mutation of imported bindings', '');
for (const [r, mm] of Object.entries(result.modules)) for (const i of mm.imports) for (const x of i.mutationsOfImports) md.push(`- ${short(r)}:${x.line} mutates ${x.what} (from ${short(i.target)})`);
md.push('', '## Module-level mutable state', '', '| file | name | kind | line | init | reassigned at | member-mutated at | exported |', '|---|---|---|---|---|---|---|---|');
for (const [r, mm] of Object.entries(result.modules)) for (const s of mm.mutableState) md.push(`| ${short(r)} | ${s.name} | ${s.kind} | ${s.line} | ${s.init} | ${s.reassignedAt.slice(0, 6).join(',')}${s.reassignedAt.length > 6 ? '…(' + s.reassignedAt.length + ')' : ''} | ${s.mutatedAt.slice(0, 6).join(',')}${s.mutatedAt.length > 6 ? '…(' + s.mutatedAt.length + ')' : ''} | ${s.exported ? 'yes' : ''} |`);
md.push('', '## Import-time side effects (top-level statements / initializers with non-trivial calls)', '', '| file | line | statement | calls | touches env (DOM/window/storage/timers) |', '|---|---|---|---|---|');
for (const [r, mm] of Object.entries(result.modules)) for (const s of mm.sideEffects) md.push(`| ${short(r)} | ${s.line} | ${s.what.replace(/\|/g, '\\|')} | ${s.calls.join(', ').replace(/\|/g, '\\|')} | ${s.env ? 'YES' : 'no (pure init, order-dependent)'} |`);
for (const obj of ['ctx', 'player', 'monster']) {
  md.push('', `## Field map: ${obj}`, '', '| field | declared | reads | calls | writes (reassign) | nested mutations | deletes |', '|---|---|---|---|---|---|---|');
  for (const f of result.fields[obj]) md.push(`| ${f.field} | ${f.declared ? `${short(f.declared.file)}:${f.declared.line} ${f.declared.kind}` : '**ad-hoc**'} | ${fmtCounts(f.reads)} | ${fmtCounts(f.calls)} | ${fmtCounts(f.writes)} | ${fmtCounts(f.nestedMutations)} | ${fmtCounts(f.deletes)} |`);
}
md.push('', '## ctx.<service>.<member> used through the combat ctx', '');
for (const [svc, fields] of Object.entries(result.ctxServices)) {
  md.push(`- **ctx.${svc}**: ` + Object.entries(fields).map(([f, byFile]) => `${f} [${Object.entries(byFile).map(([file, o]) => `${short(file)}:${Object.entries(o).map(([k, v]) => k + v).join('/')}`).join('; ')}]`).join(', '));
}
md.push('', '## Factory instance API used by consumers', '');
for (const [k, byFile] of Object.entries(result.factoryApi)) for (const [file, members] of Object.entries(byFile)) md.push(`- ${short(k.split('::')[0])}::${k.split('::')[1]} used by ${short(file)} (${members.length}): ${members.join(', ')}`);
md.push('', '## Big functions (>=150 lines) and closure state', '', '| file | function | line | lines | let | const | inner fns | lets written by inner fns | returned API size | sample shared lets |', '|---|---|---|---|---|---|---|---|---|---|');
for (const [r, mm] of Object.entries(result.modules)) for (const b of mm.bigFunctions) md.push(`| ${short(r)} | ${b.name}${b.exported ? ' (export)' : ''} | ${b.line} | ${b.span} | ${b.lets} | ${b.consts} | ${b.innerFns} | ${b.closureWrittenLets} | ${b.returnedApi ?? ''} | ${b.sharedLetsSample.join(', ')} |`);
md.push('', '## Closure sharing inside big factories (let -> number of inner functions using / writing it)', '');
for (const [r, mm] of Object.entries(result.modules)) for (const b of mm.bigFunctions) if (b.closureSharing?.length) {
  md.push(`- **${short(r)}::${b.name}**: ` + b.closureSharing.map((x) => `${x.name}(${x.users}/${x.writers})`).join(', '));
}
md.push('', '## Same top-level name declared in several modules', '', '| name | where | identical text? |', '|---|---|---|', ...result.duplicates.map((d) => `| ${d.name} | ${d.where.map(short).join(', ')} | ${d.identical ? 'yes' : 'no'} |`));
md.push('', '## ctx-named variables classified', '', ...ctxVarKinds.map((c) => `- ${short(c.file)}:${c.line} ${c.name} (${c.defType}) → ${c.kind}`));
md.push('', '## DOM lookups per module', '', ...Object.entries(result.modules).filter(([, mm]) => Object.keys(mm.dom.ids).length || mm.dom.selectors).map(([r, mm]) => `- ${short(r)}: ${Object.keys(mm.dom.ids).length} ids, ${mm.dom.selectors} querySelector calls${mm.dom.missingIds.length ? `; ids NOT in index.html: ${mm.dom.missingIds.join(', ')}` : ''}`));

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'graph.json'), JSON.stringify(result, null, 2));
writeFileSync(join(OUT, 'report.md'), md.join('\n') + '\n');

// self-check: the analysis must see every static import the build tokenizer would see
let importCount = 0;
for (const m of mods.values()) importCount += m.imports.filter((i) => !i.dynamic).length;
console.assert(importCount > 0 && result.fields.ctx.length > 0 && result.fields.player.length > 0, 'analysis found nothing — parser or naming assumptions broke');
console.log(`[deps] ${mods.size} modules, ${importCount} static import/re-export decls, ${result.unusedExports.length} unused exports, ${staticCycles.length} static SCC(s); wrote ${rel(OUT) || OUT}/graph.json + report.md`);
