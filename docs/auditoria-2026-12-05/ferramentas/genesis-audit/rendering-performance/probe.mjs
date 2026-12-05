const P='/Users/rheavictor/Code/apps/genesis-rpg/';
const sk = await import(P+'src/game/skills.js');
console.log(Object.keys(sk).length, typeof sk.PALETTE_MAPS, typeof sk.buildActorFromPose);
const h = await import(P+'src/game/heroes.js');
const pl = h.createPlayer('knight', 500, 500);
console.log(Object.keys(pl).slice(0,40), pl.pose, pl.id, pl.attachment, pl.visualStyle);
