const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const R = await import(ROOT+'/src/engine/renderer.js');
const SK = await import(ROOT+'/src/game/skills.js');
const f=core.createFrame(800,450,0,0);
const pose={...core.READY, face:1, yaw:Math.PI, crouch:3, lean:2, fx:10, fy:-20, bx:9, by:-22, ffx:6, ffy:-4, fbx:-6, fby:-4, sa:-0.92};
function t(label,opts){ for(let i=0;i<500;i++) R.blitPosed(f,pose,400,300,{...opts,clock:i/60}); const N=5000,a=performance.now(); for(let i=0;i<N;i++) R.blitPosed(f,pose,400,300,{...opts,clock:i/60}); console.log(label.padEnd(40),((performance.now()-a)/N).toFixed(3),'ms'); }
t('no attachment, no palette',{yaw:Math.PI});
t('palette only',{yaw:Math.PI,paletteMap:SK.PALETTE_MAPS.skeleton});
t('palette + axe',{yaw:Math.PI,paletteMap:SK.PALETTE_MAPS.skeleton,attachment:'axe'});
t('palette + staff (cultist)',{yaw:Math.PI,paletteMap:SK.PALETTE_MAPS.cultist,attachment:'staff'});
t('npc_blacksmith',{yaw:Math.PI,attachment:'npc_blacksmith'});
