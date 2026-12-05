globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
const root = '/Users/rheavictor/Code/apps/genesis-rpg';
try { const m = await import(root + '/src/game/monsters.js'); console.log('monsters ok', Object.keys(m)); } catch (e) { console.log('monsters fail', e.message); }
try { const h = await import(root + '/src/game/heroes.js'); console.log('heroes ok', Object.keys(h)); } catch (e) { console.log('heroes fail', e.message); }
try { const s = await import(root + '/src/world/sceneManager.js'); console.log('scene ok', Object.keys(s)); } catch (e) { console.log('scene fail', e.message); }
