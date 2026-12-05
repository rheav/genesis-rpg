const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const R = await import(ROOT+'/src/engine/renderer.js');
const org = await import(ROOT+'/src/engine/organicSprites.js');
const SK = await import(ROOT+'/src/game/skills.js').catch(e=>({err:e.message}));
const {createFrame, READY, STAND} = core;
const pal = SK.PALETTE_MAPS;
function draw(fn){ const f=createFrame(120,120,0,0); fn(f); return f.color.slice(); }
const diff=(a,b)=>{let n=0; for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++; return n;};
const opaque=(a)=>{let n=0; for(const v of a) if(v>>>24) n++; return n;};
const idleArcher = { ...STAND, face:1, yaw:Math.PI, crouch:2, lean:-0.5, fx:8, fy:-22, bx:-3, by:-18, ffx:4, ffy:-4, fbx:-4, fby:-4, sa:-1.3 };
const clock=1.234;
// archer enemy as the renderer calls it (monster branch: attachment = weaponType 'ranger', paletteMap archer)
const a = draw(f=>R.blitPosed(f, idleArcher, 60, 90, {face:-1, yaw:Math.PI, paletteMap: pal?.archer, attachment:'ranger', clock}));
const h = draw(f=>org.renderOrganicHero(f, 60, 90, {heroId:'ranger', pose: idleArcher, yaw:Math.PI, face:-1, clock}));
console.log('archer enemy vs organic ranger hero: px diff', diff(a,h), 'opaque', opaque(a));
const ov = draw(f=>R.blitPosed(f, {...READY, face:1, yaw:Math.PI}, 60, 90, {face:-1, yaw:Math.PI, paletteMap: null, attachment:'knight', enraged:true, clock}));
const kh = draw(f=>org.renderOrganicHero(f, 60, 90, {heroId:'knight', pose:{...READY,yaw:Math.PI}, yaw:Math.PI, face:-1, clock}));
console.log('overlord boss (attachment knight, enraged) vs organic knight hero: px diff', diff(ov,kh), 'opaque', opaque(ov));
const sk = draw(f=>R.blitPosed(f, {...READY, face:1, yaw:Math.PI}, 60, 90, {face:-1, yaw:Math.PI, paletteMap: pal?.skeleton, attachment:'axe', clock}));
let y0=999,y1=-1; for(let i=0;i<sk.length;i++) if(sk[i]>>>24){const y=(i/120)|0; y0=Math.min(y0,y); y1=Math.max(y1,y);} console.log('skeleton (rig+axe) height px', y1-y0+1);
let z0=999,z1=-1; for(let i=0;i<a.length;i++) if(a[i]>>>24){const y=(i/120)|0; z0=Math.min(z0,y); z1=Math.max(z1,y);} console.log('archer enemy height px', z1-z0+1);
