export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function formatHpInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num < 1 ? 1 : Math.round(num);
}

export function formatDuration(seconds, dashOnZero = false) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num < 0 || (dashOnZero && num <= 0)) {
    return dashOnZero ? '--:--' : '00:00';
  }
  const total = Math.floor(num);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function shortResourceTag(resourceLabel) {
  const upper = String(resourceLabel || 'STM').toUpperCase();
  if (upper.includes('MANA')) return 'MP';
  if (upper.includes('STAM')) return 'STM';
  if (upper.includes('FOC')) return 'FOC';
  if (upper.includes('FAITH')) return 'FTH';
  if (upper.includes('SOUL')) return 'SOL';
  if (upper.includes('GRACE')) return 'GRC';
  return upper.slice(0, 3);
}

export function normalizeClearedCount(value) {
  if (Array.isArray(value)) return value.length;
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

export const TORMENT_NAMES = ['NORMAL', 'TORMENT I', 'TORMENT II', 'TORMENT III'];
