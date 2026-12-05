const m = await import('./snap/src/game/monsters.js');
console.log(Object.keys(m));
const cam = await import('./snap/src/engine/camera.js');
console.log('Z_SCALE', cam.Z_SCALE);
