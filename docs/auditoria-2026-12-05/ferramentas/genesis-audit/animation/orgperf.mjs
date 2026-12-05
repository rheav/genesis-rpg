const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const org = await import(ROOT+'/src/engine/organicSprites.js');
const f=core.createFrame(800,450,0,0);
for (const hero of ['knight','cleric','necromancer']) for (const mode of ['idle','walk','attack']) {
  for(let i=0;i<3000;i++) org.renderOrganicHero(f,400,300,{heroId:hero,visualStyle:'hd_tactics',yaw:0.3,animMode:mode,clock:i/60});
  const N=2000, a=performance.now(); for(let i=0;i<N;i++) org.renderOrganicHero(f,400,300,{heroId:hero,visualStyle:'hd_tactics',yaw:0.3,animMode:mode,clock:i/60});
  console.log(hero.padEnd(12), mode.padEnd(7), 'ms/call', ((performance.now()-a)/N).toFixed(3));
}
