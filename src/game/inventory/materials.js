import { VALID_FARM_MATERIAL_IDS, FARM_MATERIALS } from '../../data/items.js';

export function createDefaultMaterials() {
  return {
    slime_gel: 0,
    bone_shard: 0,
    frost_essence: 0,
    ember_dust: 0,
  };
}

export function normalizeMaterials(raw = {}) {
  const out = createDefaultMaterials();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of VALID_FARM_MATERIAL_IDS) {
    const n = Number(raw[id]);
    out[id] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return out;
}

export function addFarmMaterial(player, materialId, count = 1, ctx = null) {
  if (!player) return 0;
  const id = String(materialId || '').trim().toLowerCase();
  const mat = FARM_MATERIALS[id];
  if (!mat) return 0;
  const add = Math.max(1, Math.floor(Number(count) || 1));
  if (!player.materials || typeof player.materials !== 'object') {
    player.materials = createDefaultMaterials();
  }
  player.materials[id] = Math.max(0, Math.floor(player.materials[id] || 0)) + add;
  if (ctx) {
    ctx?.playSfx?.('coin', { wx: player.wx });
    ctx?.showBanner?.(`+${add} ${mat.name}`, 1400);
  }
  return player.materials[id];
}
