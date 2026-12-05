import { DEFAULT_HEROES } from './heroCatalog.js';

export const ORGANIC_MODEL_IDS = ['hd_tactics', 'snes_compact', 'tiny_sturdy'];

export const VALID_VISUAL_STYLES = new Set(ORGANIC_MODEL_IDS);

export const DEFAULT_MODEL_META = {
  hd_tactics: {
    id: 'hd_tactics',
    title: 'Modelo 1 · Orgânico HD',
    badge: 'Padrão',
    worldScale: 0.72,
    aspect: '56×56 · 1:1.68',
    summary: 'Proporção humana natural 32-bit com rosto expressivo e equipamento detalhado.',
  },
  snes_compact: {
    id: 'snes_compact',
    title: 'Modelo 2 · 16-bit Compacto',
    badge: '16-bit',
    worldScale: 0.82,
    aspect: '48×48 · 1:1.48',
    summary: 'Silhueta JRPG 16-bit equilibrada, contraste marcante e leitura imediata.',
  },
  tiny_sturdy: {
    id: 'tiny_sturdy',
    title: 'Modelo 3 · Robusto Tiny Swords',
    badge: 'Tiny Swords',
    worldScale: 0.78,
    aspect: '52×48 · 1:1.38',
    summary: 'Porte encorpado harmonizado com árvores, pontes e props do mapa.',
  },
};

export const DEFAULT_CLASS_MODEL_DESCRIPTIONS = {
  knight: {
    hd_tactics: 'Armadura articulada, elmo emplumado e manto natural com proporção heroica clássica.',
    snes_compact: 'Cavaleiro 16-bit compacto com elmo de viseira e ombreiras marcantes.',
    tiny_sturdy: 'Guerreiro robusto com escudo largo e silhueta encorpada estilo Tiny Swords.',
  },
  paladin: {
    hd_tactics: 'Templário com placa dourada, capa rubra esvoaçante e rosto nítido de cruzado.',
    snes_compact: 'Paladino 16-bit com elmo alado, tabardo sagrado e ombreiras solares.',
    tiny_sturdy: 'Guardião robusto com armadura pesada, martelo/escudo largos e postura firme.',
  },
  mage: {
    hd_tactics: 'Arcanista com vestes em camadas, capuz detalhado, rosto e cajado sólido.',
    snes_compact: 'Mago 16-bit com capuz pontudo clássico e manto violeta contrastado.',
    tiny_sturdy: 'Feiticeiro compacto com ombros amplos, cajado grosso e cinto com grimório.',
  },
  ranger: {
    hd_tactics: 'Patrulheira ágil com capa de folhas, aljava visível, trança e arco recurvo.',
    snes_compact: 'Arqueira 16-bit com capuz esmeralda e silhueta leve estilo SNES.',
    tiny_sturdy: 'Caçadora robusta com botas altas, arco reforçado e porte equilibrado.',
  },
  necromancer: {
    hd_tactics: 'Ocultista com chifres de osso, manto sombrio esfarrapado e foice/cajado detalhado.',
    snes_compact: 'Necromante 16-bit com capuz caveira estilizado e aura sombria nítida.',
    tiny_sturdy: 'Ceifador robusto com ombreiras de crânio e manto largo estilo Tiny Swords.',
  },
  cleric: {
    hd_tactics: 'Clérigo orgânico com rosto humano nítido, cajado de carvalho+ouro e livro aberto.',
    snes_compact: 'Clérigo 16-bit clássico de manto marfim e estola azul com leitura instantânea.',
    tiny_sturdy: 'Oráculo robusto estilo Tiny Swords com livro sagrado e cajado firme.',
  },
};

export function normalizeVisualStyleId(styleId) {
  const clean = typeof styleId === 'string' ? styleId.trim().toLowerCase() : '';
  return VALID_VISUAL_STYLES.has(clean) ? clean : 'hd_tactics';
}

export const SLOT_KEYS = ['1', '2', '3', '4', '5'];

export function normalizeStatsList(raw, fallback) {
  if (Array.isArray(raw?.stats) && raw.stats.length > 0) {
    return raw.stats.slice(0, 4).map((s) => ({
      label: String(s.label ?? s.k ?? ''),
      value: String(s.value ?? s.v ?? ''),
    }));
  }
  if (raw?.stats && typeof raw.stats === 'object') {
    const entries = Object.entries(raw.stats).slice(0, 4);
    if (entries.length > 0) {
      return entries.map(([k, v]) => ({
        label: k.toUpperCase(),
        value: String(v),
      }));
    }
  }
  const next = fallback.stats.map((item) => ({ ...item }));
  if (raw?.maxHp != null) next[0] = { label: 'HP', value: String(raw.maxHp) };
  if (raw?.maxResource != null) {
    next[1] = {
      label: String(raw.resourceLabel || fallback.resourceLabel).toUpperCase(),
      value: String(raw.maxResource),
    };
  }
  return next;
}

export function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function normalizeHeroMeta(raw, fallbackId = 'knight') {
  if (!raw || typeof raw !== 'object') {
    return structuredCloneSafe(DEFAULT_HEROES[fallbackId] || DEFAULT_HEROES.knight);
  }
  const id = String(raw.id || raw.heroId || fallbackId).toLowerCase();
  const base = DEFAULT_HEROES[id] || DEFAULT_HEROES[fallbackId] || DEFAULT_HEROES.knight;

  const resourceLabel = String(
    raw.resourceLabel || raw.resourceName || raw.resourceType || base.resourceLabel
  ).toUpperCase();

  let attack = { ...base.attack };
  if (typeof raw.attack === 'string') {
    attack.name = raw.attack;
  } else if (raw.attack && typeof raw.attack === 'object') {
    attack = { ...attack, ...raw.attack };
  }

  let defense = { ...base.defense };
  if (typeof raw.defense === 'string') {
    defense.name = raw.defense;
    defense.fullName = raw.defense;
  } else if (raw.defense && typeof raw.defense === 'object') {
    defense = { ...defense, ...raw.defense };
    if (!raw.defense.fullName && raw.defense.name) {
      defense.fullName = raw.defense.name;
    }
  }

  let skills = base.skills.map((s) => ({ ...s }));
  if (Array.isArray(raw.skills) && raw.skills.length > 0) {
    const byKey = new Map();
    for (const s of raw.skills) {
      if (s && s.key != null) byKey.set(String(s.key).toUpperCase(), s);
    }
    if (!raw.attack && raw.skills.length === 5) {
      attack = { ...attack, ...(byKey.get('1') || raw.skills[0]), key: '1' };
    }
    if (!raw.defense && raw.skills.length === 5) {
      const defRaw = byKey.get('2') || raw.skills[1];
      defense = { ...defense, ...defRaw, fullName: defRaw?.fullName || defRaw?.name || defense.fullName, key: '2' };
    }
    const specialSlots = raw.skills.filter((s) => {
      const k = String(s?.key ?? '');
      return k === '3' || k === '4' || k === '5';
    });
    const sourceThree =
      raw.skills.length === 5
        ? [byKey.get('3') || raw.skills[2], byKey.get('4') || raw.skills[3], byKey.get('5') || raw.skills[4]]
        : specialSlots.length >= 3
          ? specialSlots.slice(0, 3)
          : raw.skills.slice(0, 3);
    skills = [0, 1, 2].map((idx) => ({
      ...base.skills[idx],
      ...(sourceThree[idx] || {}),
      key: String(idx + 3),
    }));
  }
  attack.key = String(attack.key || '1');
  defense.key = String(defense.key || '2');

  return {
    id,
    name: raw.name || raw.heroName || base.name,
    subtitle:
      raw.subtitle ??
      base.subtitle ??
      (id === 'mage'
        ? 'Warlock'
        : id === 'ranger'
          ? 'Shadow Stalker'
          : id === 'paladin'
            ? 'Celestial Templar'
            : id === 'necromancer'
              ? 'Blightcaster'
              : id === 'cleric'
                ? 'Luminary Oracle'
                : ''),
    resourceLabel,
    defenseLabel:
      raw.defenseLabel ||
      base.defenseLabel ||
      (resourceLabel === 'MANA'
        ? 'ARCANE WARD'
        : resourceLabel === 'FOCUS'
          ? 'SHADOW EVASION'
          : resourceLabel === 'FAITH'
            ? 'SACRED AEGIS'
            : resourceLabel === 'SOUL'
              ? 'SOUL WARD'
              : resourceLabel === 'GRACE'
                ? 'SERAPHIC WARD'
                : 'SHIELD GUARD'),
    maxHp: Number(raw.maxHp ?? raw.hp ?? base.maxHp),
    maxResource: Number(raw.maxResource ?? raw.resource ?? base.maxResource),
    fantasy: raw.fantasy || raw.description || raw.desc || base.fantasy || raw.subtitle || '',
    stats: normalizeStatsList(raw, { ...base, resourceLabel }),
    attack,
    defense,
    skills,
  };
}

export function normalizeHeroesCollection(heroesMeta) {
  const fallbackIds = ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric'];
  if (!heroesMeta) {
    return fallbackIds.map((id) => normalizeHeroMeta(DEFAULT_HEROES[id], id));
  }
  if (Array.isArray(heroesMeta)) {
    return heroesMeta.map((item, idx) =>
      normalizeHeroMeta(item, fallbackIds[idx] || 'knight')
    );
  }
  if (typeof heroesMeta === 'object') {
    const list = Object.entries(heroesMeta).map(([key, val]) =>
      normalizeHeroMeta({ id: key, ...(val || {}) }, key)
    );
    if (list.length > 0) return list;
  }
  return fallbackIds.map((id) => normalizeHeroMeta(DEFAULT_HEROES[id], id));
}

export function buildFiveSlots(heroMeta) {
  const atk = heroMeta.attack || DEFAULT_HEROES.knight.attack;
  const def = heroMeta.defense || DEFAULT_HEROES.knight.defense;
  const skl = heroMeta.skills || DEFAULT_HEROES.knight.skills;
  return [
    { id: atk.id || 'attack', key: String(atk.key || '1'), name: atk.name, desc: atk.desc || atk.name, cost: Number(atk.cost) || 0 },
    { id: def.id || 'defend', key: String(def.key || '2'), name: def.name, desc: def.fullName || def.desc || def.name, cost: Number(def.cost) || 0 },
    { id: skl[0]?.id || 'skill-1', key: String(skl[0]?.key || '3'), name: skl[0]?.name || 'Skill 1', desc: skl[0]?.desc || '', cost: Number(skl[0]?.cost) || 0 },
    { id: skl[1]?.id || 'skill-2', key: String(skl[1]?.key || '4'), name: skl[1]?.name || 'Skill 2', desc: skl[1]?.desc || '', cost: Number(skl[1]?.cost) || 0 },
    { id: skl[2]?.id || 'skill-3', key: String(skl[2]?.key || '5'), name: skl[2]?.name || 'Skill 3', desc: skl[2]?.desc || '', cost: Number(skl[2]?.cost) || 0 },
  ];
}

export function resolveModelListAndDescriptions(heroId, organicMod, heroesMod) {
  const hId = String(heroId || 'knight').toLowerCase();
  const ids = Array.isArray(organicMod?.ORGANIC_MODEL_IDS) && organicMod.ORGANIC_MODEL_IDS.length > 0
    ? organicMod.ORGANIC_MODEL_IDS
    : ORGANIC_MODEL_IDS;
  const metaSrc = organicMod?.ORGANIC_MODEL_META;
  const heroModelLabels = new Map();
  if (Array.isArray(heroesMod?.HERO_VISUAL_MODELS)) {
    for (const item of heroesMod.HERO_VISUAL_MODELS) {
      if (item?.id && item?.label) {
        heroModelLabels.set(String(item.id).toLowerCase(), String(item.label));
      }
    }
  }
  const descMap =
    organicMod?.CLASS_MODEL_DESCRIPTIONS?.[hId] ||
    DEFAULT_CLASS_MODEL_DESCRIPTIONS[hId] ||
    DEFAULT_CLASS_MODEL_DESCRIPTIONS.knight;

  return ids.map((id) => {
    const rawMeta = Array.isArray(metaSrc)
      ? metaSrc.find((m) => m?.id === id)
      : metaSrc?.[id];
    const fallbackMeta = DEFAULT_MODEL_META[id] || DEFAULT_MODEL_META.hd_tactics;
    const descEntry = descMap?.[id];
    const descText =
      typeof descEntry === 'string'
        ? descEntry
        : descEntry?.summary || descEntry?.desc || descEntry?.description ||
          DEFAULT_CLASS_MODEL_DESCRIPTIONS[hId]?.[id] ||
          rawMeta?.summary ||
          fallbackMeta.summary;
    const title =
      heroModelLabels.get(id) ||
      rawMeta?.title ||
      rawMeta?.label ||
      fallbackMeta.title;
    const badge = rawMeta?.badge || fallbackMeta.badge;
    const aspect =
      rawMeta?.gridW && rawMeta?.gridH && rawMeta?.aspect
        ? `${rawMeta.gridW}×${rawMeta.gridH} · ${rawMeta.aspect}`
        : rawMeta?.aspect ||
          (rawMeta?.worldScale != null
            ? `${fallbackMeta.aspect.split('·')[0].trim()} · ${Number(rawMeta.worldScale).toFixed(2)}×`
            : fallbackMeta.aspect);

    return {
      id,
      title,
      badge,
      isDefault: id === 'hd_tactics' || String(badge).toLowerCase().includes('padr'),
      aspect,
      desc: descText,
    };
  });
}
