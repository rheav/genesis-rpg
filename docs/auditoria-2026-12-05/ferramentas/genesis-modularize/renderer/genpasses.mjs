// Dry-run of step "render() -> passes" on the scratch copy. Bodies are copied verbatim from the ORIGINAL renderer.js
// line ranges; each pass destructures its inputs from fc (frame context) and L (scene lists) so the bodies stay identical.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ORIG = readFileSync('/Users/rheavictor/Code/apps/genesis-rpg/src/engine/renderer.js', 'utf8').split('\n');
const ENGINE = process.argv[2];
const plan = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const body = (a, b) => ORIG.slice(a - 1, b).map((l) => l.replace(/^  /, '')).join('\n'); // de-indent 1 level (render -> fn)
const L_ALL = 'arenaProps pillars sceneProps chests levers doors buttons npcs shrines stashChest bossShrine poisonPools activeEvent destructibles pickups portal player companion monsters projectiles worldFx floatingTexts overlayFx'.split(' ');

const EXT = { clamp: 'pixelfx', clearFrame: 'pixelfx', createFrame: 'pixelfx', STAND: 'pixelfx', ORGANIC_HERO_IDS: 'organic' };
const extPath = { pixelfx: '../../../../vendor/pixelfx/src/core/index.js', organic: '../../organicSprites.js' };
function importsFor(text) {
  const ids = new Set(text.match(/\b[A-Za-z_$][\w$]*\b/g));
  const by = {};
  for (const id of ids) {
    const mod = plan.owner[id];
    if (mod && !mod.startsWith('renderer.js')) (by['../' + mod.replace(/^render\//, '')] ??= new Set()).add(id);
    else if (EXT[id]) (by[extPath[EXT[id]]] ??= new Set()).add(id);
  }
  return Object.entries(by).map(([p, s]) => `import { ${[...s].sort().join(', ')} } from '${p}';`).join('\n');
}
const fn = (sig, fcKeys, lKeys, text, ret = '') =>
  `export function ${sig} {\n  const { ${fcKeys} } = fc;\n${lKeys ? `  const { ${lKeys} } = L;\n` : ''}${text.split('\n').map((l) => (l ? l : l)).join('\n')}\n${ret}}\n`;

const files = {
  'groundPass.js': [
    `export function renderGroundArray(fc, arr, camera, shakeX, shakeY, clock) {\n  const { frame, inFrustum } = fc;\n${body(4445, 4458)}\n}\n`,
    fn('drawBackgroundPass(fc, scene, bgSource, viewX, viewY)', 'bgSlice, curFrameW, curFrameH, clock', '', body(4479, 4488)),
    fn('drawGroundOverlays(fc, state, scene, L)', 'frame, camera, shakeX, shakeY, clock, inFrustum', 'buttons, poisonPools, sceneProps', body(4518, 4543).replace(/renderGroundArray\(/g, 'renderGroundArray(fc, ')),
    fn('drawShadowPass(fc, L)', 'frame, camera, shakeX, shakeY, inFrustum, renderedRefs', 'pillars, arenaProps, sceneProps, chests, levers, destructibles, pickups, portal, stashChest, bossShrine, shrines, player, companion, monsters, npcs, projectiles', body(4545, 4694)),
    fn('drawGroundMarkers(fc, state, L)', 'frame, camera, shakeX, shakeY, clock', 'activeEvent, monsters, player', body(4696, 4713)),
  ],
  'drawList.js': [
    fn('buildDrawList(fc, L)', 'camera, shakeX, shakeY, inFrustum, drawList, renderedRefs', 'arenaProps, sceneProps, pillars, doors, chests, levers, destructibles, pickups, stashChest, bossShrine, shrines, portal, activeEvent, npcs, worldFx, monsters, player, companion, projectiles', body(4715, 4858)),
  ],
  'drawItems.js': [
    fn('drawSortedItems(fc, state, L)', 'frame, camera, shakeX, shakeY, clock, drawList', 'player', body(4860, 5138)),
  ],
  'postPass.js': [
    fn('drawAtmosphereAndPrompt(fc, state, nightFactor, twilightFactor, weather)', 'frame, bgSlice, camera, shakeX, shakeY, clock', '', body(5140, 5147)),
    fn('drawFloatingTexts(fc, floatingTexts)', 'frame, camera, shakeX, shakeY', '', body(5149, 5158)),
    fn('drawOverlayFx(fc, overlayFx)', 'frame', '', body(5160, 5170)),
    fn('drawTransitionPass(fc, state, transFrame)', 'frame, curFrameW, curFrameH', '', body(5172, 5194), '  return transFrame;\n'),
  ],
};
mkdirSync(join(ENGINE, 'render/passes'), { recursive: true });
for (const [f, parts] of Object.entries(files)) {
  const text = parts.join('\n');
  writeFileSync(join(ENGINE, 'render/passes', f), `${importsFor(text)}\n\n${text}`);
  console.log(f, text.split('\n').length);
}

// rewrite createRenderer in the facade
const facadePath = join(ENGINE, 'renderer.js');
const fac = readFileSync(facadePath, 'utf8').split('\n');
const start = fac.findIndex((l) => l.startsWith('export function createRenderer'));
const head = fac.slice(0, start).filter((l) => !/^import .* from '\.\/render\/(?!posedSprite|minimap)/.test(l) || false);
const keepHead = fac.slice(0, start).filter((l) => !l.startsWith('import') || /camera\.js|pixelfx/.test(l));
const passImports = [
  `import { drawBackgroundPass, drawGroundOverlays, drawShadowPass, drawGroundMarkers } from './render/passes/groundPass.js';`,
  `import { buildDrawList } from './render/passes/drawList.js';`,
  `import { drawSortedItems } from './render/passes/drawItems.js';`,
  `import { drawAtmosphereAndPrompt, drawFloatingTexts, drawOverlayFx, drawTransitionPass } from './render/passes/postPass.js';`,
  `import { resolveNightFactor, resolveTwilightFactor } from './render/environment.js';`,
  `import { drawMinimap } from './render/minimap.js';`,
];
const O = (a, b) => ORIG.slice(a - 1, b).join('\n');
const collect = `function collectSceneLists(state, scene, arena) {\n${ORIG.slice(4489, 4512).map((l) => l.replace(/^  /, '')).join('\n')}\n  return { ${L_ALL.join(', ')} };\n}\n`;
const create = `${O(4405, 4443)}
${O(4461, 4477)}

    const fc = { frame, bgSlice, curFrameW, curFrameH, clock, camera, shakeX, shakeY, inFrustum, drawList, renderedRefs };
    drawBackgroundPass(fc, scene, bgSource, viewX, viewY);
    const L = collectSceneLists(state, scene, arena);

${O(4514, 4516)}

    drawGroundOverlays(fc, state, scene, L);
    drawShadowPass(fc, L);
    drawGroundMarkers(fc, state, L);
    buildDrawList(fc, L);
    drawSortedItems(fc, state, L);
    drawAtmosphereAndPrompt(fc, state, nightFactor, twilightFactor, weather);
    drawFloatingTexts(fc, L.floatingTexts);
    drawOverlayFx(fc, L.overlayFx);
    transFrame = drawTransitionPass(fc, state, transFrame);

${O(5196, 5221)}
`;
writeFileSync(facadePath, [...keepHead.filter((l) => l.startsWith('import')), ...passImports, ...keepHead.filter((l) => l.startsWith('export')), '', collect, create].join('\n'));
console.log('renderer.js', readFileSync(facadePath, 'utf8').split('\n').length);
