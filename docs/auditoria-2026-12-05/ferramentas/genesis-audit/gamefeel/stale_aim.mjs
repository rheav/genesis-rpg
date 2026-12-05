const winH = {}, canH = {};
globalThis.window = { addEventListener: (t, f) => ((winH[t] ||= []).push(f)) };
globalThis.document = { documentElement: { addEventListener() {} }, addEventListener() {}, hidden: false };
globalThis.performance ??= { now: () => Date.now() };
const canvas = { width: 800, height: 450, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }), addEventListener: (t, f) => ((canH[t] ||= []).push(f)) };
const camera = { screenToWorld: (sx, sy) => ({ wx: sx + 1000, wz: sy + 1000 }) };
let stick = { x: 0.9, y: 0 };
const pad = { poll: (player) => ({ connected: true, moveX: -1, moveZ: 0, defendHeld: false, actions: [], aimActive: Math.hypot(stick.x, stick.y) > 0, aimWorld: Math.hypot(stick.x, stick.y) > 0 ? { wx: player.wx + stick.x * 165, wz: player.wz + stick.y * 165 } : null }), isConnected: () => true, getName: () => 'pad', rumble() {} };
const { createInput } = await import('/Users/rheavictor/Code/apps/genesis-rpg/src/game/input.js');
const input = createInput(canvas, camera, null, { gamepad: pad });
// Mouse moved once over the canvas (cursor parked right of centre), then user picks up the pad
for (const f of canH.pointermove) f({ clientX: 1500, clientY: 450, target: canvas });
const player = { wx: 1400, wz: 1225 };
input.pollGamepad(player);
console.log('stick held right  -> aim', input.getAimWorld(), 'active', input.isAimActive());
stick = { x: 0, y: 0 }; input.pollGamepad(player);
console.log('stick released (moving LEFT with left stick) -> aim', input.getAimWorld(), 'active', input.isAimActive(), 'move', input.getMoveVector());
