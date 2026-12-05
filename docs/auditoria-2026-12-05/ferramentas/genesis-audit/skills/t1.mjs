globalThis.localStorage = { _m:{}, getItem(k){return this._m[k]??null}, setItem(k,v){this._m[k]=String(v)}, removeItem(k){delete this._m[k]} };
const S = './snap/src/game/';
const he = await import(S + 'heroes.js');
const p = he.createPlayer('knight', 400, 220);
console.log(p.id, p.hp, p.skills.map(s=>[s.key,s.id,s.maxCooldown,s.cost]));
