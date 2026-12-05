import { PLAN } from './plan.mjs';
import { readFileSync } from 'node:fs';
const used = new Set(Object.values(PLAN).flatMap(p => Object.entries(p.imports).filter(([k]) => k === 'fx' || k === 'core').flatMap(([, v]) => v)));
const src = readFileSync('/Users/rheavictor/Code/apps/genesis-rpg/src/game/skills.js', 'utf8');
const mods = [...src.matchAll(/import \* as (\w+)/g)].map(m => m[1]);
console.log('namespaces:', mods.length, 'not imported anywhere in plan:', mods.filter(m => !used.has(m)));
console.log('core names not imported anywhere:', ['createFx','poseAt','posed','STAND','READY','DUMMY_PAL','PAL','hex','clamp'].filter(n => !used.has(n)));
