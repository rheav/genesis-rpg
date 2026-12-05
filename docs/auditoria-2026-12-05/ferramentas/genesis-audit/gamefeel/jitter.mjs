import { createCamera } from '/Users/rheavictor/Code/apps/genesis-rpg/src/engine/camera.js';
for (const speed of [86, 107.5]) {
  for (const fps of [60, 144]) {
    const cam = createCamera(3072, 800, 2304, 450);
    let wx = 1000, wz = 1000; cam.snap(wx, wz);
    let prevWorldPx = null, back = 0, stall = 0, frames = 0, nonRound = 0;
    for (let f = 0; f < fps * 4; f++) {
      const dt = 1 / fps; wx += speed * dt; cam.follow(wx, wz, dt); cam.update(dt);
      const spriteScreen = cam.worldToScreen(wx, wz).sx;     // renderer sprite path
      const groundOrigin = Math.round(cam.x);                // renderer bg path (camX)
      const spriteWorldPx = spriteScreen + groundOrigin;     // where the sprite lands on the ground grid
      if (spriteWorldPx !== Math.round(wx)) nonRound++;
      if (prevWorldPx !== null && spriteWorldPx < prevWorldPx) back++;
      prevWorldPx = spriteWorldPx; frames++;
    }
    console.log(`speed ${speed}px/s @${fps}fps: frames ${frames}, sprite steps BACKWARD vs ground ${back}x, frames off-by-1 vs round(wx) ${nonRound} (${(nonRound/frames*100).toFixed(0)}%)`);
  }
}
