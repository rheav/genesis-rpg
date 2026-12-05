// (1) updateState locals crossing proposed section boundaries; (2) per-section free closure refs.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/package.json');
const eslintScope = require('eslint-scope');
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const hudFn = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
const hudScope = sm.acquire(hudFn);
const usFn = hudFn.body.body.find((s) => s.type === 'FunctionDeclaration' && s.id.name === 'updateState');
const usScope = sm.acquire(usFn);
const SECTIONS = {
  'hud:core': '4140-4182,4238,4262-4266,4460-4462,4620-4621,4675-4677,4697-4706,4801-4804',
  'heroPanel.updateVitals': '4184-4237,4239-4260',
  'heroPanel.updateQuestTracker': '4268-4348',
  'heroPanel.updateDefenseBadge': '4350-4368',
  'topCenter.updateZonePanels': '4370-4458',
  'bottomBar.updateInteractPrompt': '4464-4479',
  'topCenter.updateCombo': '4481-4502',
  'topCenter.updateBossAndTarget': '4504-4618',
  'bottomBar.updateActionBar': '4622-4663',
  'menu.syncMuteButton': '4665-4673',
  'bottomBar.updatePotions': '4679-4695',
  'npc.refreshNpcFromSnapshot': '4707-4717',
  'topCenter.updateEnvPills': '4719-4770',
  'controls.syncGamepadFromSnapshot': '4772-4785',
  'bottomBar.updateSprint': '4787-4799',
};
const parseR = (s) => s.split(',').map((x) => { const [a, b] = x.split('-').map(Number); return [a, b ?? a]; });
const secOf = (line) => Object.entries(SECTIONS).find(([, r]) => parseR(r).some(([a, b]) => line >= a && line <= b))?.[0] ?? `UNASSIGNED@${line}`;
// coverage of updateState statements
for (const st of usFn.body.body) { const s = secOf(st.loc.start.line), e = secOf(st.loc.end.line); if (s !== e || s.startsWith('UN')) console.log('COVERAGE', st.loc.start.line, st.loc.end.line, s, e); }
const refsIn = [];
for (const sc of sm.scopes) for (const r of sc.references) refsIn.push(r);
console.log('--- updateState locals used outside their declaring section');
for (const v of usScope.variables) {
  if (v.name === 'arguments') continue;
  const decl = v.defs[0]?.name.loc.start.line;
  if (!decl) continue;
  const ds = secOf(decl);
  const uses = new Map();
  for (const r of v.references) { const s = secOf(r.identifier.loc.start.line); if (s !== ds) { const k = s + (r.isWrite() ? '(W)' : ''); uses.set(k, [...(uses.get(k) || []), r.identifier.loc.start.line]); } }
  if (uses.size) console.log(`  ${v.name} declared@${decl} [${ds}] -> ${[...uses].map(([k, l]) => k + '@' + l.join(',')).join('; ')}`);
}
console.log('--- closure/module refs per section');
for (const [sec, spec] of Object.entries(SECTIONS)) {
  const rs = parseR(spec);
  const m = new Map();
  for (const r of refsIn) {
    const line = r.identifier.loc.start.line;
    if (!rs.some(([a, b]) => line >= a && line <= b)) continue;
    if (!r.resolved || r.resolved.scope !== hudScope) continue;
    const k = r.resolved.name + (r.isWrite() ? '(W)' : '');
    m.set(k, (m.get(k) || 0) + 1);
  }
  console.log(`  ${sec}: ${[...m.keys()].sort().join(', ')}`);
}
