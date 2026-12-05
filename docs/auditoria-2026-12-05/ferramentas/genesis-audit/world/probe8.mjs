const store = new Map();
globalThis.localStorage = { getItem:k=>store.has(k)?store.get(k):null, setItem:(k,v)=>store.set(k,String(v)), removeItem:k=>store.delete(k) };
const S = await import('/Users/rheavictor/Code/apps/genesis-rpg/src/game/storage.js');
const { createSceneManager } = await import('/Users/rheavictor/Code/apps/genesis-rpg/src/world/sceneManager.js');
const sm = createSceneManager();
// enter crypt, solve puzzle + open gate, then export
const player = { wx: 0, wz: 0, radius: 10, hp: 100, maxHp: 100 };
sm.enterDungeon('crypt_courtyard', player, null);
sm.activeScene.openGate(null); sm.activeScene.solvePuzzle(null);
const ws = sm.exportWorldState(player);
console.log('exported dungeonStates:', JSON.stringify(ws.dungeonStates), 'bossRushCleared', ws.bossRushCleared);
S.saveCampaignRun({ heroId: 'knight', level: 3, worldState: ws, activeScene: ws.activeId, playerPos: ws.playerPos });
const loaded = S.loadCampaignRun();
console.log('loaded worldState keys:', Object.keys(loaded.worldState), 'dungeonStates' in loaded.worldState ? 'HAS dungeonStates' : 'NO dungeonStates');
const sm2 = createSceneManager();
const p2 = { radius: 10 };
sm2.restoreWorldState(loaded.worldState, null, p2);
console.log('after reload: scene', sm2.activeId, 'gateUnlocked', sm2.activeScene.gateUnlocked, 'puzzleSolved', sm2.activeScene.puzzleSolved, 'spikesDisabled', sm2.activeScene.spikesDisabled);
