// Can the player walk out of each AoE after seeing the warning? reaction 0.25 s, no dash, no sprint.
const RT = 0.25; const speeds = { 'mage/necro': 80, 'paladin/cleric': 82, knight: 86, ranger: 94 };
const aoes = [
  ['slime splat (centro no jogador)', 0.84, 50],
  ['cultist void-circle', 0.92 + 0.52, 42],
  ['skeleton cleave (lateral)', 0.92, 28],
  ['boss cone (lateral, a 40px)', 0.92, 34], ['boss cone enraged', 0.92 * 0.76, 34],
  ['boss ring (de 40px até 108)', 1.05, 68], ['boss ring enraged', 1.05 * 0.76, 68],
  ['meteor 1º impacto (parado)', 0.62, 50], ['pillar 1º impacto (parado)', 0.56, 46], ['storm 1º impacto (parado)', 0.76, 46],
];
const rows = aoes.map(([n, t, need]) => { const r = { ataque: n, janela_s: +t.toFixed(2), precisa_px: need }; for (const [h, v] of Object.entries(speeds)) r[h] = (Math.max(0, t - RT) * v >= need) ? 'ok' : `NAO (${Math.round(Math.max(0, t - RT) * v)}px)`; return r; });
console.table(rows);
// moving-in-straight-line case for barrages (no reaction needed)
for (const [n, t, R] of [['meteor', 0.62, 50], ['pillar', 0.56, 46], ['storm', 0.76, 46]]) console.log(n, 'correndo em linha reta:', Object.entries(speeds).map(([h, v]) => `${h}=${(t * v > R) ? 'escapa' : 'ATINGIDO'}(${(t * v).toFixed(1)}px vs ${R})`).join('  '));
