let now = 0, started = 0, maxLive = 0; const live = new Set();
const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {} });
class FakeCtx { constructor() { this.state = 'running'; this.sampleRate = 8000; this.destination = {}; }
  get currentTime() { return now; }
  createGain() { return { gain: param(), connect: (n) => n }; }
  createDynamicsCompressor() { return { threshold: param(), knee: param(), ratio: param(), release: param(), connect: (n) => n }; }
  createStereoPanner() { return { pan: param(), connect: (n) => n }; }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { const s = { playbackRate: param(), connect: (n) => n, start() { started++; live.add(s); maxLive = Math.max(maxLive, live.size); }, stop() { live.delete(s); } }; return s; }
  resume() {} }
globalThis.AudioContext = FakeCtx; globalThis.navigator = {};
const core = await import('/Users/rheavictor/Code/apps/genesis-rpg/vendor/plinkfx/core.js');
const S = await import('/Users/rheavictor/Code/apps/genesis-rpg/vendor/plinkfx/sounds.js');
// 1) 50 'hit' cues in the same frame (AoE)
for (let i = 0; i < 50; i++) core.play(S.hit, { volume: 0.85, cooldown: 0.035, voices: 4 });
console.log('50 hits same frame -> voices started', started);
// 2) 50 hits spread over 0.5 s (one every 10 ms) at 60 fps frame quantization
started = 0; maxLive = 0; now = 1;
for (let i = 0; i < 50; i++) { now = 1 + Math.floor((i * 0.01) * 60) / 60; core.play(S.hit, { volume: 0.85, cooldown: 0.035, voices: 4 }); }
console.log('50 hits over 0.5 s -> voices started', started, 'max simultaneous for this sound', maxLive);
// 3) shared sound object: frost (ice) then shatter (ice) same frame
started = 0; now = 5;
core.play(S.ice, { cooldown: 0.08, voices: 2 }); core.play(S.ice, { rate: 1.25, cooldown: 0.06, voices: 3 });
console.log("'frost' + 'shatter' (both use ice) same frame -> voices started", started);
