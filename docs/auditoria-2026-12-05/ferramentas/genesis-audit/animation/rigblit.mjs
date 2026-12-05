const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const R = await import(ROOT+'/src/engine/renderer.js');
const SK = await import(ROOT+'/src/game/skills.js');
const f=core.createFrame(800,450,0,0);
const pose={...core.READY, face:1, yaw:Math.PI, crouch:3, lean:2, fx:10, fy:-20, bx:9, by:-22, ffx:6, ffy:-4, fbx:-6, fby:-4, sa:-0.92};
for(let i=0;i<300;i++) R.blitPosed(f,pose,400,300,{yaw:Math.PI,paletteMap:SK.PALETTE_MAPS.skeleton,attachment:'axe',clock:i/60});
const N=5000,a=performance.now(); for(let i=0;i<N;i++) R.blitPosed(f,pose,400,300,{yaw:Math.PI,paletteMap:SK.PALETTE_MAPS.skeleton,attachment:'axe',clock:i/60});
console.log('rig skeleton+axe blitPosed (cache hit) ms/call', ((performance.now()-a)/N).toFixed(3));
