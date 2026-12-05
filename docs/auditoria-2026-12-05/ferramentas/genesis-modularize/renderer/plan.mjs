// Assign each top-level symbol of renderer.js to a proposed module; report cut ranges (incl. leading comments),
// line counts, per-module imports, cross-module graph and cycles. Read-only.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const FILE = process.env.SRC || '/Users/rheavictor/Code/apps/genesis-rpg/src/engine/renderer.js';
const code = readFileSync(FILE, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

const M = {
  'render/palette.js': 'STEEL_HEX SYMBOL_UINT32 SHADOW_RGB GHOST_DEFAULT GEAR ELEMENT_AURA RARITY_COLORS NPC_PALETTES PIL_THEMES DESTR HP_INK HP_BG HP_FILL HP_HI POSTURE_FILL POSTURE_HI STAGGER_FILL STAGGER_HI ENRAGE_RIM TEL_FILL_RGB TEL_HOT_RGB TEL_EDGE TEL_BRIGHT AIM_DEFAULT AIM_CORE INTERACT_RING_DEFAULT INTERACT_RING_CORE KEYCAP_INK KEYCAP_FACE KEYCAP_HI KEYCAP_SHADE KEYCAP_GLYPH WORLD_VOID_COL LAVA_GLOW_RGB SLIME_GLOW_RGB MINE_GLOW_RGB CHEST_GLOW_RGB KEYCAP_GLOW_RGB BUTTON_BLUE_RGB BUTTON_RED_RGB EVENT_RIFT_COL EVENT_RIFT_HI EVENT_AMBUSH_COL EVENT_AMBUSH_HI CORE_COL CORE_MID CORE_HI WEATHER_COL TEXT_OUTLINE_DEFAULT TEXT_DEFAULT_WHITE TEXT_DEFAULT_GOLD',
  'render/spriteTables.js': 'AUTO_ANIM_FPS FLAT_GROUND_SPRITES NO_SHADOW_SPRITES KEY_GLYPHS NPC_BADGE_GLYPHS TEXT_OUTLINE_OFFSETS',
  'render/pixel.js': 'BAYER toUint32Color resolveSkin tintColor putPixel addLightPixel addGlow blendTelegraphPixel',
  'render/gear/gearCore.js': 'commitGearPixels setGear tintGearCol computeWeaponDir drawBackCloak drawPauldron drawKiteShield drawBuckler',
  'render/gear/legacyHeroParts.js': 'drawQuiver drawRecurveBow drawPaladinHalo drawBoneRibPauldron drawPhylacterySkull drawClericHalo drawHolyGreatbow drawSacredChaliceOrTome drawWarlockSleeve',
  'render/gear/legacyHeroFrontA.js': 'drawWarlockRobeAndGear drawRangerGear drawPaladinFrontGear',
  'render/gear/legacyHeroFrontB.js': 'drawNecroFrontGear drawClericFrontGear',
  'render/gear/npcGear.js': 'drawNpcFrontGear',
  'render/gear/backAttachments.js': 'drawBackAttachments',
  'render/gear/frontAttachments.js': 'drawFrontAttachments',
  'render/gear/handWeapon.js': 'drawHandWeapon',
  'render/posedSprite.js': 'PAL_CACHE normalizePaletteMap YAW_STEPS YAW_STEP normalizeSnappedYaw resolveAim3D resolveVisualOverrides blitPosed',
  'render/worldObjects.js': 'PILLAR_CACHE DESTR_CACHE buildPillarSprite drawPillar buildDestructibleSprite drawDestructible drawStashOverlay drawBossRushShrine',
  'render/groundMarks.js': 'resolveTelegraphAngle paintTelegraphCell drawTelegraph drawAimCursor drawPoisonPoolGround drawSprintTrail',
  'render/sprites.js': 'resolveDoorSpriteId resolveSpriteFrame isGroundOverlayProp drawSpriteEntity drawGroundShadow drawPillarShadow drawEntityShadow',
  'render/interactables.js': 'drawGroundRing drawKeyPrompt drawNpcBadge drawEventBeaconGround drawEventBeaconColumn drawSpecialPickup',
  'render/environment.js': 'drawTileGridToSlice copyBgSlice resolveNightFactor resolveTwilightFactor applyAmbientTint drawWeatherOverlay',
  'render/companion.js': 'drawCompanion',
  'render/overlays.js': 'drawTinyBar drawMonsterBars shouldDrawMonsterBar drawCompactFloatingText blitTransitionFrame',
  'render/fxEntry.js': 'ROT_SIZE ROT_HALF rotFramePool getRotFrame drawFxEntry drawFxGroup',
  'render/minimap.js': 'minimapTerrainCanvas isMainMinimapNpc drawMinimap',
  'renderer.js (facade, createRenderer)': 'createRenderer',
};
const owner = new Map();
for (const [mod, s] of Object.entries(M)) for (const n of s.split(/\s+/)) owner.set(n, mod);

const EXTERNAL = new Map();
const top = [];
let prevEnd = 0;
for (const st of ast.body) {
  const n = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
  if (st.type === 'ImportDeclaration') {
    for (const s of st.specifiers) EXTERNAL.set(s.local.name, st.source.value);
    prevEnd = st.loc.end.line; continue;
  }
  const names = n.type === 'FunctionDeclaration' ? [n.id.name] : n.declarations.map((d) => d.id.name);
  // leading span: first non-blank line after previous node
  const lines = code.split('\n');
  let s = prevEnd + 1;
  while (s < st.loc.start.line && lines[s - 1].trim() === '') s++;
  top.push({ names, start: s, declStart: st.loc.start.line, end: st.loc.end.line, node: st });
  prevEnd = st.loc.end.line;
}
const unassigned = top.flatMap((t) => t.names).filter((n) => !owner.has(n));
if (unassigned.length) console.log('UNASSIGNED:', unassigned.join(' '));

// identifier usage per top-level node (cheap: all Identifier names inside, minus property keys)
function idents(node, out = new Set()) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { node.forEach((c) => idents(c, out)); return out; }
  if (node.type === 'Identifier') out.add(node.name);
  for (const k of Object.keys(node)) {
    if (k === 'loc') continue;
    const v = node[k];
    if (node.type === 'MemberExpression' && k === 'property' && !node.computed) continue;
    if (node.type === 'Property' && k === 'key' && !node.computed && !node.shorthand) continue;
    if (v && typeof v === 'object') idents(v, out);
  }
  return out;
}

const mods = {};
for (const t of top) {
  const mod = owner.get(t.names[0]);
  mods[mod] ??= { spans: [], lines: 0, uses: new Map(), ext: new Map(), exportsNeeded: new Set() };
  const m = mods[mod];
  const last = m.spans[m.spans.length - 1];
  if (last && last[1] + 1 >= t.start - 1 && code.split('\n').slice(last[1], t.start - 1).every((l) => l.trim() === '')) last[1] = t.end; else m.spans.push([t.start, t.end]);
  m.lines += t.end - t.start + 1;
  for (const id of idents(t.node)) {
    if (t.names.includes(id)) continue;
    if (owner.has(id) && owner.get(id) !== mod) {
      const om = owner.get(id);
      if (!m.uses.has(om)) m.uses.set(om, new Set());
      m.uses.get(om).add(id);
    } else if (EXTERNAL.has(id)) {
      const src = EXTERNAL.get(id);
      if (!m.ext.has(src)) m.ext.set(src, new Set());
      m.ext.get(src).add(id);
    }
  }
}
for (const [mod, m] of Object.entries(mods)) for (const [om, ids] of m.uses) ids.forEach((i) => mods[om].exportsNeeded.add(i));

for (const [mod, m] of Object.entries(mods)) {
  console.log(`\n## ${mod}  (~${m.lines} linhas movidas)`);
  console.log('  cortes:', m.spans.map(([a, b]) => `${a}-${b}`).join(', '));
  console.log('  exports usados fora:', [...m.exportsNeeded].sort().join(', ') || '-');
  for (const [src, ids] of m.ext) console.log(`  import ext ${src}: ${[...ids].sort().join(', ')}`);
  for (const [om, ids] of m.uses) console.log(`  import ${om}: ${[...ids].sort().join(', ')}`);
}

// cycle detection
const graph = Object.fromEntries(Object.entries(mods).map(([k, m]) => [k, [...m.uses.keys()]]));
const color = {};
const cycles = [];
function dfs(u, stack) {
  color[u] = 1; stack.push(u);
  for (const v of graph[u] || []) {
    if (color[v] === 1) cycles.push([...stack.slice(stack.indexOf(v)), v].join(' -> '));
    else if (!color[v]) dfs(v, stack);
  }
  stack.pop(); color[u] = 2;
}
for (const k of Object.keys(graph)) if (!color[k]) dfs(k, []);
if (process.env.DUMP) { const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.DUMP, JSON.stringify({ top: top.map(t => ({ names: t.names, start: t.start, declStart: t.declStart, end: t.end, exported: t.node.type === 'ExportNamedDeclaration' })), mods: Object.fromEntries(Object.entries(mods).map(([k, m]) => [k, { spans: m.spans, uses: Object.fromEntries([...m.uses].map(([a, b]) => [a, [...b]])), ext: Object.fromEntries([...m.ext].map(([a, b]) => [a, [...b]])), exportsNeeded: [...m.exportsNeeded] }])), owner: Object.fromEntries(owner) })); }
console.log('\nCYCLES:', cycles.length ? cycles.join('\n') : 'none');
