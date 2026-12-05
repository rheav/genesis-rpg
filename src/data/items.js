export const GEAR_SLOTS = ['weapon', 'helm', 'ring', 'rune'];
export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'];
export const MAX_BACKPACK_SIZE = 16;
export const MAX_STASH_SIZE = 24;
export const ENCHANT_GOLD_COST = 80;
export const ENCHANT_CORE_COST = 1;
export const FUSE_GOLD_COST = 60;

export const VALID_FARM_MATERIAL_IDS = ['slime_gel', 'bone_shard', 'frost_essence', 'ember_dust'];

export const FARM_MATERIALS = Object.freeze({
  slime_gel: {
    id: 'slime_gel',
    name: 'Gel de Slime',
    shortName: 'Gel',
    color: '#63e675',
    biomeHint: 'Emerald Crossing (Nv. 1–4)',
  },
  bone_shard: {
    id: 'bone_shard',
    name: 'Fragmento Ósseo',
    shortName: 'Osso',
    color: '#dfd8c8',
    biomeHint: 'Ashen Outpost (Nv. 5–8)',
  },
  frost_essence: {
    id: 'frost_essence',
    name: 'Essência Gélida',
    shortName: 'Gelo',
    color: '#6be6ff',
    biomeHint: 'Frostwatch Ridge (Nv. 9–12)',
  },
  ember_dust: {
    id: 'ember_dust',
    name: 'Pó de Brasa',
    shortName: 'Brasa',
    color: '#ff9648',
    biomeHint: 'Dunas / Pântano (Nv. 12–18)',
  },
});

export const RARITY_META = {
  common: { label: 'Common', color: '#dce4f0', sellGold: 18, weight: 52 },
  rare: { label: 'Rare', color: '#4ca6ff', sellGold: 38, weight: 30 },
  epic: { label: 'Epic', color: '#c25bff', sellGold: 78, weight: 14 },
  legendary: { label: 'Legendary', color: '#ffb830', sellGold: 155, weight: 4 },
};
