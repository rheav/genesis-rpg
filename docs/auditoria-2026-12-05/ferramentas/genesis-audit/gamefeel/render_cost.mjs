import { render } from '/Users/rheavictor/Code/apps/genesis-rpg/vendor/plinkfx/core.js';
import * as S from '/Users/rheavictor/Code/apps/genesis-rpg/vendor/plinkfx/sounds.js';
import fs from 'fs';
const audioSrc = fs.readFileSync('/Users/rheavictor/Code/apps/genesis-rpg/src/game/audio.js', 'utf8');
const used = [...new Set([...audioSrc.matchAll(/sound:\s*([a-zA-Z]+)/g)].map(m => m[1]).concat(['windLoop']))];
const rows = [];
let total = 0;
for (const name of used) {
  const snd = S[name]; if (!snd) { console.log('missing', name); continue; }
  // warm JIT
  render(snd, { sampleRate: 48000, seed: 0 });
  const t0 = performance.now();
  let len = 0;
  for (let v = 0; v < 4; v++) len = render(snd, { sampleRate: 48000, seed: v }).length;
  const ms = (performance.now() - t0) / 4;
  total += ms * 4;
  rows.push([name, ms.toFixed(2), (len / 48000).toFixed(2), snd.vary ?? 'def0.4', snd.varyF ?? 0, snd.varyG ?? 0]);
}
rows.sort((a, b) => b[1] - a[1]);
console.log('sound\tms/variant\tlen_s\tvary\tvaryF\tvaryG');
for (const r of rows) console.log(r.join('\t'));
console.log('distinct sounds', rows.length, 'total preload (4 takes) ms', total.toFixed(0));
