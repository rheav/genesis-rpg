// Golden: heroes / organicSprites / upgrades / inventory. API surface, data tables, organic sprites pixel-exact,
// a player simulation per hero, inventory actions, and (section 6) campfire, cursor aim, input-less
// triggerAction, guarded hit and death. usage: node data.mjs [projectRoot]
import { createHash } from 'node:crypto';
import { rootArg, imp as impFrom } from './lib.mjs';

const ROOT = rootArg();
let s = 0x9e3779b9;
Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const imp = (p) => impFrom(ROOT, p);
const heroes = await imp('src/game/heroes.js');
const organic = await imp('src/engine/organicSprites.js');
const upg = await imp('src/game/upgrades.js');
const inv = await imp('src/game/inventory.js');
const { createFrame } = await imp('vendor/pixelfx/src/core/index.js');

const h = (v) => createHash('sha1').update(typeof v === 'string' ? v : Buffer.from(v.buffer, v.byteOffset, v.byteLength)).digest('hex').slice(0, 16);
const ser = (v) => JSON.stringify(v, (k, x) => (typeof x === 'function' ? 'fn:' + x.toString() : x instanceof Set ? [...x] : x instanceof Map ? [...x] : ArrayBuffer.isView(x) ? 'buf:' + h(x) : k === 'fx' ? 'fx' : x));
const out = {};

// 1. API surface
for (const [n, m] of Object.entries({ heroes, organic, upg, inv })) out['exports:' + n] = Object.keys(m).sort().join(',');
// 2. Data tables
for (const [n, m] of Object.entries({ heroes, organic, upg, inv }))
  for (const [k, v] of Object.entries(m)) if (typeof v !== 'function') out[`data:${n}.${k}`] = h(ser(v));

// 3. Organic sprites, pixel exact
const sprite = createHash('sha1');
const stances = { knight: [null], mage: [null, 'ice'], ranger: [null], paladin: ['hammer', 'sword_shield'], necromancer: ['scythe', 'staff'], cleric: ['holy_bow', 'censer'] };
for (const heroId of Object.keys(stances)) for (const visualStyle of organic.ORGANIC_MODEL_IDS) for (const weaponStance of stances[heroId])
  for (const dir of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']) for (const animMode of ['idle', 'walk', 'cast', 'attack', 'guard']) for (const clock of [0, 0.37, 1.9]) {
    const f = createFrame(96, 96, 0, 0);
    organic.renderOrganicHero(f, 48, 88, { heroId, visualStyle, dir, animMode, weaponStance, clock, skin: clock > 1 ? 'flash' : null, skinAlpha: 0.8 });
    for (const k of Object.keys(f)) if (ArrayBuffer.isView(f[k])) sprite.update(Buffer.from(f[k].buffer, f[k].byteOffset, f[k].byteLength));
  }
for (const yaw of [-2.5, -1.2, 0, 0.7, 1.6, 3.0]) { const f = createFrame(96, 96, 0, 0); organic.renderOrganicHero(f, 48, 88, { attachment: 'ranger', yaw, pose: { fy: -30 } }); sprite.update(Buffer.from(f.color.buffer)); }
out['sprites:renderOrganicHero'] = sprite.digest('hex').slice(0, 16);
const fakeCanvas = (w, hh) => { const c = { width: w, height: hh, last: null, getContext: () => ({ imageSmoothingEnabled: true, createImageData: (W, H) => ({ data: new Uint8ClampedArray(W * H * 4) }), putImageData: (d) => { c.last = d.data; } }) }; return c; };
const prev = createHash('sha1');
for (const heroId of Object.keys(stances)) for (const m of organic.ORGANIC_MODEL_IDS) { const c = fakeCanvas(64, 80); organic.renderOrganicHeroPreview(c, heroId, m, { dir: 'SE' }); prev.update(Buffer.from(c.last.buffer)); }
out['sprites:preview'] = prev.digest('hex').slice(0, 16);

// 4. Player simulation per hero
const ctx = { camera: { zScale: 0.5 }, playSfx() {}, showBanner() {}, addShake() {}, addHitstop() {}, monsters: [], projectiles: [] };
const input = (mx, mz, def = false) => ({ getMoveVector: () => ({ moveX: mx, moveZ: mz }), consumeActions: () => [], isDefendHeld: () => def, isAimActive: () => false, getAimWorld: () => null });
const strip = (p) => { const o = {}; for (const k of Object.keys(p)) { const v = p[k]; if (typeof v === 'function') continue; o[k] = k === 'fxList' ? v.map((e) => e.tag ?? 1) : k === 'companion' ? (v ? Object.keys(v).length : null) : k === 'pose' ? v : v; } return o; };
for (const heroId of Object.keys(heroes.HEROES)) {
  const log = [];
  const tryDo = (label, f) => { try { log.push([label, f()]); } catch (e) { log.push([label, 'ERR ' + e.message]); } };
  const p = heroes.createPlayer(heroId, { wx: 580, wz: 220, visualStyle: 'snes_compact' });
  for (let i = 0; i < 40; i++) tryDo('walk', () => (p.update(1 / 60, input(1, 0.3), ctx), [p.wx, p.wz, p.animMode, p.yaw]));
  for (let i = 0; i < 10; i++) tryDo('guard', () => (p.update(1 / 60, input(0, 0, true), ctx), [p.defending, p.animMode]));
  for (let i = 0; i < 20; i++) tryDo('idle', () => (p.update(1 / 60, input(0, 0), ctx), p.pose));
  tryDo('dmg', () => p.takeDamage(25, 500, 220, ctx));
  for (let i = 0; i < 20; i++) tryDo('hurt', () => (p.update(1 / 60, input(0, 0), ctx), p.pose));
  tryDo('xp', () => p.gainXp(900, ctx));
  tryDo('rollUp', () => { const r = p.rollUpgrades(3); p.applyUpgrade(r[0], ctx); return r; });
  tryDo('mastery', () => { const r = p.rollMasteries(5); return p.applyMastery(r[0], ctx); });
  tryDo('stance', () => p.toggleWeaponStance(ctx));
  tryDo('potion', () => p.usePotion('hp', ctx));
  tryDo('loot', () => { for (let i = 0; i < 6; i++) p.addGearItem(inv.rollLootItem(null, heroId, i % 3), ctx); return p.backpack.length; });
  tryDo('equip', () => p.equipItem(0, ctx));
  tryDo('unequip', () => p.unequipSlot('ring', ctx));
  tryDo('salvage', () => p.salvageItem(0, ctx));
  tryDo('mat', () => p.addMaterial('bone_shard', 3, ctx));
  tryDo('atk', () => p.triggerAction('1', ctx, input(0, 0)));
  for (let i = 0; i < 30; i++) tryDo('act', () => (p.update(1 / 60, input(0, 0), ctx), [p.animMode, p.action?.id ?? null]));
  tryDo('sprint', () => p.toggleSprint());
  tryDo('style', () => p.setVisualStyle('tiny_sturdy'));
  const run = p.exportRunData();
  tryDo('restore', () => { const q = heroes.createPlayer(heroId, 0, 0); q.restoreRunData(run); return strip(q); });
  tryDo('hud', () => p.getHudSnapshot());
  tryDo('revive', () => (p.revive(), p.hp));
  out['player:' + heroId] = h(ser({ log, run, final: strip(p) }));
  out['player-errs:' + heroId] = log.filter(([, v]) => typeof v === 'string' && v.startsWith('ERR')).map(([l, v]) => l + ':' + v).slice(0, 3).join(' | ');
}

// 5. Inventory actions on a bare player object
const bare = () => ({ id: 'mage', gold: 5000, crystalCores: 20, materials: inv.createDefaultMaterials(), equipment: { weapon: null, helm: null, ring: null, rune: null }, backpack: [], fxList: [], hpPotions: 1, mpPotions: 1, hp: 50, maxHp: 100, resource: 10, maxResource: 100, blacksmithRanks: { temper: 0, fortify: 0, celerity: 0 }, quests: inv.createQuestState(), level: 1, xp: 0, xpToNext: 100, recomputeStats() {} });
const ilog = [];
const iDo = (l, f) => { try { ilog.push([l, f()]); } catch (e) { ilog.push([l, 'ERR ' + e.message]); } };
const b = bare();
for (const k of Object.keys(inv.FARM_MATERIALS)) inv.addFarmMaterial(b, k, 30);
iDo('loot', () => Array.from({ length: 40 }, (_, i) => inv.rollLootItem(i % 5 === 0 ? 'rare+' : i % 7 === 0 ? 'epic+' : null, 'mage', i % 4)));
iDo('give', () => Array.from({ length: 20 }, () => inv.giveItemToPlayer(b, inv.rollLootItem(), ctx)));
iDo('gearStats', () => inv.computeGearStats(b.equipment, { temper: 2, fortify: 1, celerity: 3 }));
for (const id of Object.keys(inv.BLACKSMITH_OFFERS)) iDo('bs:' + id, () => [inv.getBlacksmithOffers(b), inv.applyBlacksmithUpgrade(b, id, ctx), inv.upgradeBlacksmithRank === inv.applyBlacksmithUpgrade]);
for (const id of Object.keys(inv.ALCHEMIST_OFFERS)) iDo('al:' + id, () => [inv.getAlchemistOffers(b), inv.buyAlchemistOffer(b, id, ctx)]);
for (const el of Object.keys(inv.ENCHANT_ELEMENTS)) iDo('ench:' + el, () => inv.enchantItem(b, 0, el, ctx));
iDo('fuse', () => inv.fuseBackpackItems(b, [0, 1, 2], ctx));
const stash = [];
iDo('stash', () => [inv.stashStoreItem(b, 0, stash, ctx), inv.stashTakeItem(b, 0, stash, ctx), stash.length]);
iDo('quest', () => { const r = []; r.push(inv.acceptQuest(b, ctx)); for (const def of inv.QUEST_CHAIN) { for (let i = 0; i < def.target; i++) r.push(inv.advanceQuests(b, def.eventType, { dungeonId: ['crypt', 'frost', 'storm'][i] }, ctx)); r.push(inv.claimQuest(b, ctx), inv.acceptQuest(b, ctx), inv.getQuestSnapshot(b.quests, ['crypt'])); } r.push(inv.normalizeQuestState(JSON.parse(JSON.stringify(b.quests)))); return r; });
iDo('mods', () => [upg.createDefaultMods(), upg.xpRequiredForLevel(7), upg.getActiveMasteryForSkill({ masteries: { 5: 'fire-tornado' } }, '3')]);
out['inventory'] = h(ser({ ilog, b: strip(b) }));
out['inventory-errs'] = ilog.filter(([, v]) => typeof v === 'string' && v.startsWith('ERR')).map(([l, v]) => l + ':' + v).slice(0, 3).join(' | ');
out['rng-after'] = Math.random();
// 6. Branches the base golden misses: campfire, cursor aim, input-less triggerAction, guarded hit, death frame
for (const heroId of Object.keys(heroes.HEROES)) {
  const log = []; const T = (l, f) => { try { log.push([l, f()]); } catch (e) { log.push([l, "ERR " + e.message]); } };
  const fire = { ...ctx, sceneManager: { getActiveCampfireAt: () => ({ id: "c" }) } };
  const aim = { getMoveVector: () => ({ moveX: 0.2, moveZ: -1 }), consumeActions: () => [], isDefendHeld: () => false, isAimActive: () => true, getAimWorld: () => ({ wx: 700, wz: 260 }) };
  const p = heroes.createPlayer(heroId, { wx: 580, wz: 220, visualStyle: "hd_tactics" });
  p.hp = 10; p.resource = 0;
  for (let i = 0; i < 100; i++) T("fire", () => (p.update(1 / 30, aim, fire), [p.hp, p.resource, p.fxList.map((e) => e.tag ?? 1), p.aimAngle, p.aimCursor, p.yaw]));
  T("trigNoInput", () => p.triggerAction("1", ctx));
  for (let i = 0; i < 25; i++) T("act2", () => (p.update(1 / 60, input(0, 0), ctx), [p.animMode, p.action?.id ?? null]));
  for (let i = 0; i < 10; i++) T("guard2", () => (p.update(1 / 60, input(0, 0, true), ctx), p.defending));
  p.invulnTimer = 0; T("guardHit", () => [p.takeDamage(30, 640, 220, ctx), p.hp, p.vx]);
  p.invulnTimer = 0; T("lethal", () => p.takeDamage(99999, 500, 220, ctx));
  for (let i = 0; i < 3; i++) T("dead", () => (p.update(1 / 60, input(1, 0), ctx), [p.pose, p.alpha, p.yaw]));
  out["branches:" + heroId] = h(ser(log));
  out["branches-errs:" + heroId] = log.filter(([, v]) => typeof v === "string" && v.startsWith("ERR")).map(([l, v]) => l + ":" + v).slice(0, 3).join(" | ");
}
// 7. An older save with B already on skill5 and no 'back' bind: back must move to a free button (X = 2)
out['gamepadBinds:oldSave'] = JSON.stringify((await imp('src/game/storage.js')).sanitizeGamepadBinds({ skill5: 1 }));
console.log(JSON.stringify(out, null, 1));
