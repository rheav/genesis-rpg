const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const {posed, skeleton, READY, STAND} = core;
function walk(kind,t){const w=t*7.8,s=Math.sin(w),c=Math.cos(w);const heavy=kind==='skeleton';
return {...READY,face:1,crouch:3+Math.abs(s)*1.6,lean:(heavy?5:3)+Math.abs(c),fx:(heavy?10:8)-s*3.5,fy:-20+Math.abs(c)*1.4,bx:(heavy?7:-2)+s*4.5,by:-20+Math.abs(s)*1.4,ffx:s*5.8,ffy:-4-Math.max(0,c)*3.2,fbx:-s*5.8,fby:-4-Math.max(0,-c)*3.2,sa:(heavy?-0.82:-1.24)+s*0.14};}
function idle(kind,t){const b=Math.sin(t*2.4);if(kind==='skeleton')return{...READY,face:1,crouch:3+b*0.8,lean:2+b*0.5,fx:10,fy:-20+b,bx:9,by:-22+b*0.8,ffx:6,ffy:-4,fbx:-6,fby:-4,sa:-0.92+b*0.05};
return {...STAND,face:1,crouch:2+b*0.7,lean:-0.5+b*0.4,fx:8,fy:-22+b*1.1,bx:-3,by:-18-b*0.8,ffx:4,ffy:-4,fbx:-4,fby:-4,sa:-1.3+b*0.05};}
// unique keys: emulate keyOf via counting distinct posed() results identity
const seen=new Set(); let misses=0, t0=performance.now(), times=[];
for (const kind of ['skeleton','cultist']) for(let k=0;k<24;k++){ const yaw=((k*Math.PI/12+Math.PI)%(2*Math.PI))-Math.PI;
  for(let f=0;f<60*3;f++){ for (const p of [walk(kind,f/60), idle(kind,f/60)]) { const q={...p,yaw}; const a=performance.now(); const r=posed(q); const dt=performance.now()-a; if(!seen.has(r)){seen.add(r); times.push(dt);} } } }
times.sort((a,b)=>a-b);
console.log('distinct rendered rig poses (2 kinds x 24 yaw x walk+idle):', seen.size, ' (CACHE clears at >6000)');
console.log('cache-miss render ms: median',times[times.length>>1].toFixed(3),'p95',times[Math.floor(times.length*0.95)].toFixed(3),'max',times[times.length-1].toFixed(3));
// skeleton() per call cost (uncached, called per monster per frame in blitPosed when attachment set)
const p={...walk('skeleton',0.3),yaw:Math.PI}; let N=5000, a=performance.now(); for(let i=0;i<N;i++) skeleton(p); console.log('skeleton() per call ms', ((performance.now()-a)/N).toFixed(4));
// add skeleton windup (0.92s) + caster windup (0.82s) + recover poses across 24 yaws
for(let k=0;k<24;k++){ const yaw=((k*Math.PI/12+Math.PI)%(2*Math.PI))-Math.PI;
 for(let f=0;f<=55;f++){ const progress=f/55, raise=Math.min(1,progress*1.4);
  seen.add(posed({...READY,face:1,yaw,crouch:2+raise*2,lean:-3*raise,fx:10-raise*9,fy:-21-raise*20,bx:9-raise*3,by:-22-raise*8,ffx:8,ffy:-4,fbx:-8,fby:-4,sa:-0.8-raise*1.65}));
  const up=Math.sin(progress*Math.PI*0.5);
  seen.add(posed({...READY,face:1,yaw,crouch:3,lean:-2*up,fx:9-up*3,fy:-22-up*17,bx:5,by:-20-up*8,sa:-1.35-up*0.4}));
  seen.add(posed({...READY,face:1,yaw,crouch:3,lean:-1.5,fx:12,fy:-23,bx:3-progress*6,by:-23,sa:-1.1}));
 }
 for(let f=0;f<60;f++){ const daze=Math.sin(f/60*5)*3; seen.add(posed({...STAND,face:1,yaw,lean:daze,hx:daze*0.4,crouch:4,sa:-1.1})); }
}
console.log('with enemy windups + stun daze:', seen.size);
