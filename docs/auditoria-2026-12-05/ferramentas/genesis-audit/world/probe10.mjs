import { DUNGEON_DEFS, createDungeonScene } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/dungeons.js';
const ids=['crypt_courtyard','frozen_catacombs','storm_sanctum'];
const wallMask = id => DUNGEON_DEFS[id].layout.join('').split('').map(ch=>ch==='#'?'#':'.');
for (let i=0;i<3;i++) for (let j=i+1;j<3;j++){ const a=wallMask(ids[i]), b=wallMask(ids[j]); let same=0; for(let k=0;k<a.length;k++) if(a[k]===b[k]) same++; console.log(ids[i],'vs',ids[j],'wall-mask identical tiles', (100*same/a.length).toFixed(1)+'%'); }
for (const id of ids){ const d=createDungeonScene(id); const L=DUNGEON_DEFS[id].layout; let floor=0; for(const row of L) for(const ch of row) if(ch!=='#'&&ch!=='~') floor++;
 const pos=(ch)=>{const out=[]; L.forEach((row,r)=>{[...row].forEach((c,cc)=>{if(c===ch) out.push(`${cc},${r}`);});}); return out.join(' ');};
 console.log(id, 'floor tiles', floor, '| S', pos('S'), '| L', pos('L'), '| Z', pos('Z'), '| X', pos('X'), '| U', pos('U'), '| E', pos('E'), '| D', pos('D').split(' ')[0], '| buttons r/b', pos('r'), pos('b'), '| M', pos('M'), '| C', pos('C'), '| spikes', d.spikes.length, 'spikeDmg', d.spikes[0]?.damage, '| vanguard kinds', d.vanguardSpawns.map(v=>v.kind).join('/'), '| delays', d.vanguardSpawns.map(v=>v.spawnDelaySec).join('/'));
}
