import { createCamera } from '/Users/rheavictor/Code/apps/genesis-rpg/src/engine/camera.js';
const cases = [[0.5,0.1],[0.6,0.12],[0.65,0.1],[0.75,0.14],[1.0,0.14],[1.4,0.16],[1.6,0.2],[2.0,0.22],[3.2,0.22],[4.8,0.36],[5.0,0.36]];
for (const [amp, dur] of cases) {
  const cam = createCamera(3072, 800, 2304, 450);
  cam.update(0.37); // arbitrary clock offset
  cam.addShake(amp, dur);
  let frames = 0, nz = 0, maxX = 0, maxY = 0, nzY = 0;
  // frame where shake was added already has recomputed values
  for (let i = 0; i < Math.ceil(dur * 60) + 2; i++) {
    if (cam.shakeX || cam.shakeY) nz++;
    if (cam.shakeY) nzY++;
    maxX = Math.max(maxX, Math.abs(cam.shakeX)); maxY = Math.max(maxY, Math.abs(cam.shakeY));
    frames++;
    cam.update(1 / 60);
  }
  console.log(`amp ${amp} dur ${dur}s: frames ${Math.round(dur*60)} | frames with visible offset ${nz} (Y ${nzY}) | max |x| ${maxX}px |y| ${maxY}px`);
}
// Stacking: 20 small hits in 0.3 s
const cam = createCamera(3072, 800, 2304, 450);
for (let i = 0; i < 20; i++) { cam.addShake(0.75, 0.14); cam.update(1/60); }
console.log('after 20 stacked 0.75 shakes: |x|', Math.abs(cam.shakeX), '(max-of, not additive)');
