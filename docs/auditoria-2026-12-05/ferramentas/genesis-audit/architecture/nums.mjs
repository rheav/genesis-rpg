import { readFileSync } from 'node:fs';
const R = '/Users/rheavictor/Code/apps/genesis-rpg/src/';
for (const f of ['game/skills.js', 'game/monsters.js', 'game/heroes.js', 'game/upgrades.js', 'game/inventory.js', 'engine/renderer.js', 'ui/hud.js', 'main.js']) {
  const code = readFileSync(R + f, 'utf8').replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`[^`]*`/g, '""');
  const nums = code.match(/(?<![\w$.#])\d+(?:\.\d+)?(?![\w$])/g) || [];
  const magic = nums.filter((n) => !['0', '1', '2', '0.5', '1.0'].includes(n));
  const lines = code.split('\n').length;
  console.log(f.padEnd(20), String(magic.length).padStart(6), 'numeric literals (excl 0/1/2/0.5)', (magic.length / lines).toFixed(2), 'per line');
}
