const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const sk = await import(root + '/src/game/skills.js');
const mo = await import(root + '/src/game/monsters.js');
const he = await import(root + '/src/game/heroes.js');
console.log(Object.keys(sk).length, Object.keys(mo).length, Object.keys(he).length);
