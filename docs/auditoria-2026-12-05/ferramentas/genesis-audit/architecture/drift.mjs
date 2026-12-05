const H = await import('./hudcopy.mjs');
const R = '/Users/rheavictor/Code/apps/genesis-rpg/src/';
const { HEROES } = await import(R + 'game/heroes.js');
const S = await import(R + 'game/storage.js');
const I = await import(R + 'game/inventory.js');
let drift = 0, compared = 0;
const cmp = (label, a, b) => { compared++; if (JSON.stringify(a) !== JSON.stringify(b)) { drift++; console.log('DRIFT', label, '| hud:', JSON.stringify(a)?.slice(0, 90), '| game:', JSON.stringify(b)?.slice(0, 90)); } };
for (const id of Object.keys(HEROES)) {
  const h = H.DEFAULT_HEROES[id], g = HEROES[id];
  if (!h) { console.log('hud missing hero', id); continue; }
  for (const k of ['name', 'subtitle', 'maxHp', 'maxResource', 'resourceLabel', 'fantasy']) cmp(`${id}.${k}`, h[k], g[k]);
  for (const k of ['attack', 'defense']) { cmp(`${id}.${k}.name`, h[k]?.name, g[k]?.name); cmp(`${id}.${k}.desc`, h[k]?.desc, g[k]?.desc); }
  (g.skills || []).forEach((s, i) => { cmp(`${id}.skills[${i}].name`, h.skills?.[i]?.name, s.name); cmp(`${id}.skills[${i}].desc`, h.skills?.[i]?.desc, s.desc); cmp(`${id}.skills[${i}].cost`, h.skills?.[i]?.cost, s.cost); cmp(`${id}.skills[${i}].cooldown`, h.skills?.[i]?.cooldown, s.cooldown); });
}
cmp('mouseBinds', H.DEFAULT_MOUSE_BINDS, { ...S.DEFAULT_MOUSE_BINDS });
cmp('gamepadBinds', H.FALLBACK_GAMEPAD_BINDS, { ...S.DEFAULT_GAMEPAD_BINDS });
cmp('gamepadLabels', H.FALLBACK_GAMEPAD_BUTTON_LABELS, [...S.GAMEPAD_BUTTON_LABELS]);
cmp('salvage', H.SALVAGE_DEFAULTS, Object.fromEntries(Object.entries(I.RARITY_META).map(([k, v]) => [k, v.sellGold])));
for (const o of H.DEFAULT_BLACKSMITH_OFFERS) { const g = I.BLACKSMITH_OFFERS[o.id]; cmp(`blacksmith.${o.id}.maxRank`, o.maxRank, g?.maxRank); cmp(`blacksmith.${o.id}.desc`, o.desc, g?.desc); }
for (const o of H.DEFAULT_ALCHEMIST_OFFERS) { const g = I.ALCHEMIST_OFFERS[o.id]; cmp(`alchemist.${o.id}.cost`, o.cost, g?.cost); cmp(`alchemist.${o.id}.desc`, o.desc, g?.desc); }
console.log(`\n${drift} of ${compared} compared fields differ between hud.js fallbacks and the game modules`);
