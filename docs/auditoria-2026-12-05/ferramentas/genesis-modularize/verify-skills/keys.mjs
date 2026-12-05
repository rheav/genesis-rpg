const root = process.argv[2];
const s = await import(root + '/src/game/skills.js');
for (const m of ['monsters','heroes']) await import(root + `/src/game/${m}.js`);
console.log(Object.keys(s).sort().join(' '));
