import fs from 'node:fs';
const base = process.argv[2];
const inv = await import(base + '/src/game/inventory.js');
const up = await import(base + '/src/game/upgrades.js');
const mon = fs.readFileSync(base + '/src/game/monsters.js', 'utf8');
const ow = fs.readFileSync(base + '/src/world/overworld.js', 'utf8');

// ---- 1. XP curve
const xpTab = [];
let cum = 0;
for (let l = 1; l <= 30; l++) { const r = up.xpRequiredForLevel(l); cum += r; xpTab.push({ l, r, cum }); }
console.log('XP curve (level -> need, cumulative to reach l+1)');
console.log(xpTab.map(x => `${x.l}:${x.r}/${x.cum}`).join('  '));

// ---- 2. monster HP formulas parsed from monsters.js
const hpForm = {};
for (const m of mon.matchAll(/function make(\w+)\(wx, wz, wave, opts = \{\}\) \{\s*const scale = opts\.levelScale \|\| 1;\s*const maxHp = Math\.round\(\((\d+) \+ \(wave - 1\) \* (\d+)\) \* scale\)/g)) {
  hpForm[m[1].toLowerCase()] = { b: +m[2], s: +m[3] };
}
{ const m = /function makeSkull[\s\S]*?const maxHp = Math\.round\(\((\d+) \+ \(wave - 1\) \* (\d+)\) \* scale\)/.exec(mon); hpForm.skull = { b: +m[1], s: +m[2] }; }
console.log('HP formulas', JSON.stringify(hpForm));
const xpBaseRe = /\(m\.kind === 'skeleton' \|\| m\.kind === 'summoner' \? (\d+) : m\.kind === 'cultist' \? (\d+) : (\d+)\)/.exec(mon);
const coinRe = /\(m\.kind === 'skeleton' \|\| m\.kind === 'summoner' \? (\d+) : (\d+)\) \* scale \* eliteBonus/.exec(mon);
console.log('XP base', xpBaseRe.slice(1), 'coin base', coinRe.slice(1));
const xpBase = (k) => (k === 'skeleton' || k === 'summoner' ? +xpBaseRe[1] : k === 'cultist' ? +xpBaseRe[2] : +xpBaseRe[3]);
const coinBase = (k) => (k === 'skeleton' || k === 'summoner' ? +coinRe[1] : +coinRe[2]);

// ---- camp specs
const camps = [];
for (const m of ow.matchAll(/\{ id: '(\w+)', campId: '(\w+)', kind: '(\w+)'.*?campRespawnSec: (\d+), levelScale: ([\d.]+)(, elite: true)? \}/g)) {
  camps.push({ id: m[1], camp: m[2], kind: m[3], respawn: +m[4], ls: +m[5], elite: !!m[6] });
}
const zoneOf = (id) => id.split('_')[0];
const zoneName = { ec: 'Emerald Crossing (1-4)', ao: 'Ashen Outpost (5-8)', fr: 'Frostwatch (9-12)', sc: 'Storm Citadel (13-16)', sd: 'Scorched Dunes (12-15)', tm: 'Toxic Mire (15-18)' };

const rarityAvgSell = (dist) => Object.entries(dist).reduce((a, [k, p]) => a + p * inv.RARITY_META[k].sellGold, 0);
function rarityDist(hint, t, n = 200000) {
  const c = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let i = 0; i < n; i++) c[inv.rollLootItem(hint, 'knight', t).rarity]++;
  for (const k in c) c[k] /= n;
  return c;
}
const distNormal = [0, 1, 2, 3].map(t => rarityDist(null, t));
const distRarePlus = [0, 1, 2, 3].map(t => rarityDist('rare+', t));
const distEpicPlus = [0, 1, 2, 3].map(t => rarityDist('epic+', t));
const fmt = (d) => Object.entries(d).map(([k, v]) => `${k[0].toUpperCase()}${(v * 100).toFixed(1)}%`).join(' ');
console.log('\nRarity distribution (knight):');
for (let t = 0; t <= 3; t++) console.log(`T${t} normal: ${fmt(distNormal[t])} | rare+: ${fmt(distRarePlus[t])} | epic+: ${fmt(distEpicPlus[t])}`);
console.log('mystery box (rare+, torment ignored):', fmt(distRarePlus[0]), 'avg sell', rarityAvgSell(distRarePlus[0]).toFixed(1));

function monsterStats(c, t) {
  const f = hpForm[c.kind];
  const approxWave = Math.max(1, Math.round((c.ls - 1) * 4) + 1);
  let hp = Math.round((f.b + (approxWave - 1) * f.s) * c.ls);
  let dm = c.ls;
  if (c.elite) { hp = Math.round(hp * 1.72); dm = Number((dm * 1.22).toFixed(2)); }
  if (t > 0) { hp = Math.round(hp * (1 + 0.45 * t)); dm = Number((dm * (1 + 0.3 * t)).toFixed(2)); }
  const eb = c.elite ? 1.85 : 1;
  const xp = Math.round(xpBase(c.kind) * dm * eb);
  const coin = Math.round(coinBase(c.kind) * dm * eb);
  const gearP = c.elite ? 1 : 0.18 + 0.06 * t;
  const gearSell = c.elite ? rarityAvgSell(distRarePlus[t]) : rarityAvgSell(distNormal[t]);
  const shield = c.elite ? 0 : 0; // arcane_shield adds 32% hp as shield for 1/5 of elites (+ second affix at torment)
  return { hp, dm, xp, coin, gearEV: gearP * gearSell, cores: c.elite ? 1 : 0, legP: gearP * (c.elite ? distRarePlus[t].legendary : distNormal[t].legendary) };
}

const DPS0 = Number(process.argv[3] || 32); // baseline single-target DPS of a fresh knight (13 dmg / 0.56 s swing + skills)
const TRAVEL = 25; // seconds of walking per zone loop (2-3 camps ~250-500 px apart at ~86 px/s)
console.log(`\nZone loop model (DPS ${DPS0} x powerMult, travel ${TRAVEL}s, loop = max(respawn, kill+travel))`);
const zones = {};
for (const c of camps) (zones[zoneOf(c.id)] ||= []).push(c);
const zoneRows = [];
for (const [z, list] of Object.entries(zones)) {
  for (const t of [0, 3]) {
    for (const pm of [1, 2, 4]) {
      const s = list.map(c => monsterStats(c, t));
      const hp = s.reduce((a, b) => a + b.hp, 0);
      const xp = s.reduce((a, b) => a + b.xp, 0);
      const coin = s.reduce((a, b) => a + b.coin, 0);
      const gearEV = s.reduce((a, b) => a + b.gearEV, 0);
      const cores = s.reduce((a, b) => a + b.cores, 0);
      const legP = s.reduce((a, b) => a + b.legP, 0);
      const respawn = Math.max(...list.map(c => c.respawn));
      const kill = hp / (DPS0 * pm);
      const loop = Math.max(respawn, kill + TRAVEL);
      zoneRows.push({ z, t, pm, mobs: list.length, elites: list.filter(c => c.elite).length, hp, xp, coin, gearEV: Math.round(gearEV), loop: Math.round(loop), xpMin: Math.round(xp / loop * 60), goldMin: Math.round(coin / loop * 60), goldMinInclSalvage: Math.round((coin + gearEV) / loop * 60), coresMin: +(cores / loop * 60).toFixed(2), legPerHour: +(legP / loop * 3600).toFixed(1) });
    }
  }
}
console.table(zoneRows.filter(r => r.t === 0));
console.table(zoneRows.filter(r => r.t === 3));

// R-key exploit: kill only the elite of the cheapest elite camp, then R respawns everything instantly
const ecElite = camps.find(c => c.id === 'ec_4c');
const es = monsterStats(ecElite, 0);
console.log('\nR-key elite farm (ec_4c Grove Warlock, T0): hp', es.hp, 'xp', es.xp, 'coin', es.coin, 'gearEV', es.gearEV.toFixed(1));
for (const pm of [1, 2, 4]) { const loop = es.hp / (DPS0 * pm) + 4; console.log(` power x${pm}: loop ${loop.toFixed(1)}s -> ${(60 / loop).toFixed(1)} rare+ items/min, ${(60 / loop).toFixed(1)} cores/min, ${(es.coin + es.gearEV) * 60 / loop | 0} g/min, legendaries/h ${(3600 / loop * distRarePlus[0].legendary).toFixed(1)}`); }

// ---- minutes to each level using Emerald->Ashen->Frost->Storm progression (power mult grows slowly)
console.log('\nMinutes to reach level (zone by level band, powerMult 1 at L1 -> ~2 at L12 via gear)');
const bandZone = (l) => (l <= 4 ? 'ec' : l <= 8 ? 'ao' : l <= 12 ? 'fr' : l <= 15 ? 'sd' : l <= 18 ? 'tm' : 'sc');
let minutes = 0; const out = [];
const questXp = { 2: 90, 6: 150, 8: 220, 13: 360 }; // approximate claim points
for (let l = 1; l < 30; l++) {
  const z = bandZone(l);
  const pm = Math.min(4, 1 + (l - 1) * 0.09);
  const list = zones[z];
  const s = list.map(c => monsterStats(c, 0));
  const hp = s.reduce((a, b) => a + b.hp, 0), xp = s.reduce((a, b) => a + b.xp, 0);
  const loop = Math.max(Math.max(...list.map(c => c.respawn)), hp / (DPS0 * pm) + TRAVEL);
  const xpMin = xp / loop * 60;
  const need = Math.max(0, up.xpRequiredForLevel(l) - (questXp[l] || 0));
  const m = need / xpMin;
  minutes += m;
  out.push(`L${l}->${l + 1}: ${m.toFixed(1)}m (cum ${minutes.toFixed(0)}m, ${Math.round(xpMin)} xp/min @${z})`);
}
console.log(out.join('\n'));

// ---- sinks
let bs = 0; const bsList = [];
for (let r = 0; r < 10; r++) { const c = inv.getBlacksmithCost('temper', r); bs += c; bsList.push(c); }
console.log('\nBlacksmith per-rank cost:', bsList.join(','), 'total per track', bs, 'all 3 tracks', bs * 3);
const mats = { temper: {}, fortify: {}, celerity: {} };
for (const k of Object.keys(mats)) for (let r = 0; r < 10; r++) { const mc = inv.getBlacksmithMaterialCost(k, r); if (mc) mats[k][mc.materialId] = (mats[k][mc.materialId] || 0) + mc.count; }
console.log('Blacksmith material totals', JSON.stringify(mats));

// ---- gear budgets
console.log('\nGear stat budget by rarity (avg over templates):');
for (const r of inv.RARITY_ORDER) {
  const l = inv.GEAR_POOL.filter(g => g.rarity === r);
  const avg = (k) => (l.reduce((a, g) => a + g.bonuses[k], 0) / l.length);
  console.log(r, 'n=' + l.length, 'dmg', avg('dmgMult').toFixed(3), 'hp', avg('maxHp').toFixed(1), 'crit', avg('critBonus').toFixed(3), 'cd', avg('cooldownMult').toFixed(3), 'mit', avg('armorMitigation').toFixed(3), 'ls', avg('lifesteal').toFixed(3));
}
const heroes = ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric'];
for (const h of heroes) {
  const usable = inv.GEAR_POOL.filter(g => g.hero === 'all' || g.hero === h);
  const legs = usable.filter(g => g.rarity === 'legendary').map(g => g.templateId);
  const bis = {};
  for (const slot of inv.GEAR_SLOTS) { const c = usable.filter(g => g.slot === slot).sort((a, b) => b.bonuses.dmgMult - a.bonuses.dmgMult)[0]; bis[slot] = c; }
  const st = inv.computeGearStats(bis, {});
  const st10 = inv.computeGearStats(bis, { temper: 10, fortify: 10, celerity: 10 });
  const allLeg = inv.GEAR_POOL.filter(g => g.rarity === 'legendary').length;
  console.log(h, 'usable', usable.length, '/', inv.GEAR_POOL.length, 'legendaries usable', legs.length, '/', allLeg, legs.join(','), '| BiS dmg', st.dmgMult, 'hp', st.maxHp, 'mit', st.armorMitigation, 'cd', st.cooldownMult, '| +BS10 dmg', st10.dmgMult, 'hp', st10.maxHp, 'mit', st10.armorMitigation, 'cd', st10.cooldownMult);
}
// maxResource stat is dropped
const withRes = inv.GEAR_POOL.filter(g => /SOUL|GRACE/.test(g.desc)).map(g => `${g.templateId}:${JSON.stringify(g.bonuses).includes('maxResource')}`);
console.log('items advertising SOUL/GRACE, bonus kept?', withRes.join(' '));

// ---- chest drops without heroId
let ok = 0; const N = 100000;
for (let i = 0; i < N; i++) { const it = inv.rollLootItem('epic', null, 0); if (it.hero === 'all' || it.hero === 'knight') ok++; }
console.log('\nDungeon chest epic (no heroId) usable by knight:', (ok / N * 100).toFixed(1) + '%');

// ---- upgrade draft simulation
function simDraft(hero, picks, strategy = 'random') {
  const p = { id: hero, upgrades: [] };
  let dead = 0, heroCardSeen = 0, firstFallback = -1;
  for (let i = 0; i < picks; i++) {
    const cards = up.rollUpgradeChoices(p, 3);
    if (cards.some(c => c.hero === hero)) heroCardSeen++;
    const live = cards.filter(c => c.stacks < c.maxStacks);
    if (live.length < 3 && firstFallback < 0) firstFallback = i + 1;
    const pick = (strategy === 'hero' ? cards.find(c => c.hero === hero && c.stacks < c.maxStacks) : null) || live[0] || cards[0];
    if (pick.stacks >= pick.maxStacks) dead++;
    const ex = p.upgrades.find(u => u.id === pick.id);
    if (ex) ex.stacks = Math.min(pick.maxStacks, ex.stacks + 1); else p.upgrades.push({ id: pick.id, stacks: 1 });
  }
  return { dead, heroCardSeen, firstFallback };
}
for (const h of heroes) {
  const cap = up.UPGRADE_POOL.filter(u => u.hero === 'all' || u.hero === h).reduce((a, u) => a + (u.maxStacks ?? 3), 0);
  let hs = 0, ff = 0, dead = 0; const R = 2000;
  for (let i = 0; i < R; i++) { const r = simDraft(h, 40); hs += r.heroCardSeen; ff += r.firstFallback; dead += r.dead; }
  let p1 = 0; for (let i = 0; i < 20000; i++) { const c = up.rollUpgradeChoices({ id: h, upgrades: [] }, 3); if (c.some(x => x.hero === h)) p1++; }
  console.log(h, 'total stack cap', cap, '| P(hero card in first draft)', (p1 / 20000 * 100).toFixed(1) + '%', '| first draft with <3 live cards ~ pick #', (ff / R).toFixed(1), '| dead cards picked in 40 drafts', (dead / R).toFixed(1));
}
// mods NaN check
const pl = { id: 'necromancer', upgrades: [{ id: 'ossuary-synergy', stacks: 1 }], baseMaxHp: 108, level: 1 };
const mods = up.recomputePlayerMods(pl);
console.log('\nossuary-synergy -> mods.cooldownMult =', mods.cooldownMult, '| player.cooldownMult =', pl.cooldownMult);
const cl = { id: 'cleric', weaponStance: 'holy_bow', upgrades: [], baseMaxHp: 122, level: 1 };
up.recomputePlayerMods(cl);
console.log('cleric holy_bow stance: mods.dmgMult', cl.mods.dmgMult, 'but player.dmgMult', cl.dmgMult);
// crit value
console.log('crit value: +12% crit at x1.35 =', (0.12 * 0.35 * 100).toFixed(1) + '% DPS');
