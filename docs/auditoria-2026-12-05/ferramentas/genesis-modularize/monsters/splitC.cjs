// Layer C prototype: per-kind AI branches of updateMonsterAI -> ai/behaviours.js
const fs = require('fs');
const ROOT = process.argv[2];
process.argv[2] = process.env.ORIG_ROOT; const { L, topRefs, imports } = require('./split.cjs');
const branches = [
  ['aiSkull', 3231, 3259], ['aiGhost', 3261, 3297], ['aiSlime', 3299, 3332], ['aiSkeletonOrMimic', 3334, 3370],
  ['aiArcher', 3372, 3428], ['aiSummoner', 3430, 3507], ['aiCultist', 3509, 3585], ['aiBoss', 3588, 3694],
];
const ARGS = 'm, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz';
const ded = (a, b) => L.slice(a - 1, b).map((l) => (l.startsWith('  ') ? l.slice(2) : l)).join('\n');
let ai = ['export ' + L[2918 - 1], ...L.slice(2918, 3230)];
const fns = [];
for (const [name, s, e] of branches) {
  const cond = L[s - 1];
  const isLast = name === 'aiBoss';
  if (isLast) ai.push(L[3587 - 1]);
  ai.push(cond, `    ${name}(${ARGS});`); if (!isLast) ai.push('    return;'); ai.push('  }'); if (!isLast) ai.push('');
  fns.push(`export function ${name}(${ARGS}) {\n${ded(s + 1, e - 1)}\n}`);
}
ai.push('}');
// imports for behaviours.js: refs inside branch ranges
const homes = { steerMonsterYaw: './steering.js', steerMonsterYawToAngle: './steering.js', findChaseTarget: '../steering.js', stepChaseWithSlide: '../steering.js', dealMonsterDamage: './attacks.js' };
const refs = new Set(); for (const [, s, e] of branches) for (const r of topRefs(s, e)) refs.add(r);
console.error('behaviour refs:', [...refs].join(' '));
const by = new Map(); const add = (sp, n) => { if (!by.has(sp)) by.set(sp, new Set()); by.get(sp).add(n); }; const ns = [];
const local = { steerMonsterYaw: '../steering.js', steerMonsterYawToAngle: '../steering.js', findChaseTarget: '../steering.js', stepChaseWithSlide: '../steering.js', dealMonsterDamage: './attacks.js', makeAnglePair: '../steering.js' };
for (const r of refs) {
  if (imports.has(r)) { const im = imports.get(r); const sp = im.spec.replace(/^\.\.\/\.\.\//, '../../../../').replace(/^\.\//, '../../').replace(/^\.\.\/engine/, '../../../engine'); if (im.imported === '*') ns.push(`import * as ${r} from '${sp}';`); else add(sp, r); }
  else if (local[r]) add(local[r], r); else throw new Error('unmapped ' + r);
}
const beh = [...ns, ...[...by].map(([sp, s]) => `import { ${[...s].sort().join(', ')} } from '${sp}';`)].join('\n') + '\n\n' + fns.join('\n\n') + '\n';
fs.writeFileSync(`${ROOT}/src/game/monsters/ai/behaviours.js`, beh);
// rewrite monsterAI.js: keep its import block, replace body
const p = `${ROOT}/src/game/monsters/ai/monsterAI.js`; const cur = fs.readFileSync(p, 'utf8');
const body = cur.replace(/^(import[^;]+;\n)+\n?/, ''); const head = cur.slice(0, cur.length - body.length);
fs.writeFileSync(p, head.trimEnd() + `\nimport { ${branches.map((b) => b[0]).join(', ')} } from './behaviours.js';\n\n` + ai.join('\n') + '\n');
console.log('layer C done');
