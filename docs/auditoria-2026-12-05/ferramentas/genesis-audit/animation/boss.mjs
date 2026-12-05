const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const R = await import(ROOT+'/src/engine/renderer.js');
const SK = await import(ROOT+'/src/game/skills.js');
const pose={...core.READY, face:1, yaw:Math.PI, crouch:3, lean:2, fx:10, fy:-20, bx:9, by:-22, ffx:6, ffy:-4, fbx:-6, fby:-4, sa:-0.92};
function mask(opts){ const f=core.createFrame(120,120,0,0); R.blitPosed(f,pose,60,90,{yaw:Math.PI,clock:0,...opts}); const m=[]; let n=0,y0=999,y1=-1,x0=999,x1=-1; for(let i=0;i<f.color.length;i++){const on=(f.color[i]>>>24)?1:0; m.push(on); if(on){n++;const x=i%120,y=(i/120)|0;y0=Math.min(y0,y);y1=Math.max(y1,y);x0=Math.min(x0,x);x1=Math.max(x1,x);}} return {m,n,w:x1-x0+1,h:y1-y0+1}; }
const sk=mask({paletteMap:SK.PALETTE_MAPS.skeleton,attachment:'axe'});
const wd=mask({paletteMap:null,attachment:'axe'}); // warden palette differs only in colors; mask is palette-independent
let d=0; for(let i=0;i<sk.m.length;i++) if(sk.m[i]!==wd.m[i]) d++;
console.log('skeleton',sk.w+'x'+sk.h,sk.n,'px | warden (axe)',wd.w+'x'+wd.h,wd.n,'px | silhouette px differing:',d);
const cu=mask({paletteMap:SK.PALETTE_MAPS.cultist,attachment:'staff'}); console.log('cultist/lich(staff)',cu.w+'x'+cu.h);
