const mod = await import(process.argv[2]);
const defs = mod.DUNGEON_DEFS;
for (const [id, d] of Object.entries(defs)) {
  const lay = d.layout || [];
  let c = {1:0,2:0,3:0};
  for (const row of lay) for (const ch of row) if (c[ch] !== undefined) c[ch]++;
  const n = c[1]+c[2]+c[3];
  const maxA = d.encounterMaxActive||2, iv = d.waveSpawnIntervalSec||4.5;
  const waves = Math.ceil(n/maxA);
  console.log(id, 'skull',c[1],'skel',c[2],'cult',c[3],'total',n,'maxActive',maxA,'interval',iv,'waves',waves,'lastWaveAt',((waves-1)*iv).toFixed(1)+'s','levelScale',d.levelScale);
}
