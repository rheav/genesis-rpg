export function resolveBootTorment(records, initialSave) {
  const bootUnlockedTorment = Math.max(
    records.unlockedTorment || 0,
    initialSave?.unlockedTorment || 0,
    (records.dungeonsCleared || 0) >= 3 ? 3 : 0
  );
  const bootTormentLevel = Math.min(
    bootUnlockedTorment,
    records.tormentLevel ?? initialSave?.tormentLevel ?? 0
  );
  return { bootUnlockedTorment, bootTormentLevel };
}
