globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const { createPlayer } = await import(root + '/src/game/heroes.js');
const inv = await import(root + '/src/game/inventory.js');
const player = createPlayer('knight', { wx: 100, wz: 100 });
for (let i=0;i<16;i++) player.backpack.push(inv.rollLootItem('epic','knight',2));
for (const slot of ['weapon','helm','ring','rune']) { const it = inv.rollLootItem('legendary','knight',2); player.equipment[slot] = player.equipment[slot] || it; }
const snap = player.getHudSnapshot();
const st = snap.inventory;
const f = () => JSON.stringify({ gold: st.gold, stats: st.stats, equipped: st.equipped, backpack: st.backpack });
console.log('sig length', f().length);
for (let i=0;i<500;i++) f();
const N=5000; let t0=performance.now(); for(let i=0;i<N;i++) f(); console.log('inventory sig JSON.stringify us', ((performance.now()-t0)/N*1000).toFixed(1));
t0=performance.now(); for(let i=0;i<N;i++) player.getHudSnapshot(); console.log('getHudSnapshot full bag us', ((performance.now()-t0)/N*1000).toFixed(1));
// separation O(n^2) cost at n
for (const n of [30, 60, 120, 240]) {
  const arr = Array.from({length:n}, (_,i)=>({wx:Math.random()*800, wz:Math.random()*600, radius:10, kind:'skeleton'}));
  const sep = () => { for (let i=0;i<arr.length;i++){ const a=arr[i]; for (let j=i+1;j<arr.length;j++){ const b=arr[j]; const dx=b.wx-a.wx, dz=(b.wz-a.wz); const md=a.radius+b.radius+4; const d2=dx*dx+dz*dz; if(d2>0&&d2<md*md){ const d=Math.sqrt(d2); const push=(md-d)*0.5; a.wx-=dx/d*push; b.wx+=dx/d*push; } } } };
  for (let i=0;i<200;i++) sep();
  t0=performance.now(); for(let i=0;i<2000;i++) sep(); console.log('separation n='+n, ((performance.now()-t0)/2000*1000).toFixed(1),'us');
}
