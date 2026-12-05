export const DEFAULT_MOUSE_BINDS = {
  left: '1',
  right: '2',
  middle: '3',
  back: '4',
  forward: '5',
};

export const MOUSE_BUTTON_ROWS = [
  { key: 'left', badge: 'LMB', label: 'Left Click', hint: 'Primary mouse button' },
  { key: 'right', badge: 'RMB', label: 'Right Click', hint: 'Secondary mouse button' },
  { key: 'middle', badge: 'MMB', label: 'Middle Click', hint: 'Scroll wheel click' },
  { key: 'back', badge: 'M4', label: 'Side Back', hint: 'Thumb back button' },
  { key: 'forward', badge: 'M5', label: 'Side Forward', hint: 'Thumb forward button' },
];

export const VALID_BIND_VALUES = new Set(['1', '2', '3', '4', '5', 'none']);

export const FALLBACK_GAMEPAD_BINDS = {
  attack: 7,
  defend: 6,
  skill3: 5,
  skill4: 4,
  skill5: 3,
  interact: 0,
  toggleStance: 12,
  potionHp: 14,
  potionMp: 15,
  toggleSprint: 13,
  toggleInventory: 8,
  toggleMap: 9,
  back: 1,
};

export const FALLBACK_GAMEPAD_BUTTON_LABELS = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  'D-Pad ↑',
  'D-Pad ↓',
  'D-Pad ←',
  'D-Pad →',
];

export const XBOX_CHIP_LABELS = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  'D↑',
  'D↓',
  'D←',
  'D→',
];

export const XBOX_ACTION_ROWS = [
  { key: 'attack', label: 'Ataque [1]', sub: 'Golpe / projétil primário' },
  { key: 'defend', label: 'Defesa / Aparar [2]', sub: 'Guarda ou esquiva tática' },
  { key: 'skill3', label: 'Habilidade [3]', sub: 'Slot de habilidade 3' },
  { key: 'skill4', label: 'Habilidade [4]', sub: 'Slot de habilidade 4' },
  { key: 'skill5', label: 'Habilidade [5]', sub: 'Ultimate / Slot 5' },
  { key: 'interact', label: 'Interagir (A)', sub: 'NPCs, portais e baú' },
  { key: 'toggleStance', label: 'Trocar Arma / Postura', sub: 'Alternar postura [X]' },
  { key: 'potionHp', label: 'Poção de HP', sub: 'Cura instantânea [Q]' },
  { key: 'potionMp', label: 'Elixir', sub: 'Restaurar recurso [C]' },
  { key: 'toggleSprint', label: 'Sprint', sub: 'Corrida fora de combate [V]' },
  { key: 'toggleInventory', label: 'Inventário', sub: 'Equipamentos e mochila [I]' },
  { key: 'toggleMap', label: 'Mapa', sub: 'Mapa-múndi e viagem rápida [M]' },
  { key: 'back', label: 'Voltar / Pausa', sub: 'Fecha janelas, abre o menu [Esc]' },
];

export const XBOX_ACTION_KEY_SET = new Set(XBOX_ACTION_ROWS.map((r) => r.key));

export function normalizeMouseBinds(raw) {
  const next = { ...DEFAULT_MOUSE_BINDS };
  if (raw && typeof raw === 'object') {
    for (const { key } of MOUSE_BUTTON_ROWS) {
      if (raw[key] != null) {
        const val = String(raw[key]).trim().toLowerCase();
        if (VALID_BIND_VALUES.has(val)) {
          next[key] = val;
        }
      }
    }
  }
  return next;
}
