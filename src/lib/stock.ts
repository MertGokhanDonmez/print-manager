// Filament stoğu hesapları. Saf fonksiyonlar.

/** Tartı değerinden kalan net filament: tartı - boş makara. */
export function remainingFromScale(scaleG: number, emptySpoolG: number): number {
  return Math.max(0, scaleG - Math.max(0, emptySpoolG));
}

/** Makaraya özel eşik varsa o, yoksa genel eşik. */
export function lowStockThreshold(spoolThresholdG: number | null, globalThresholdG: number): number {
  return spoolThresholdG ?? globalThresholdG;
}

export function isLowStock(remainingG: number, thresholdG: number): boolean {
  return remainingG <= thresholdG;
}

/** Kalan yüzdesi (0-100 arası sınırlanır). */
export function remainingPct(remainingG: number, initialG: number): number {
  if (initialG <= 0) return 0;
  return Math.min(100, Math.max(0, (remainingG / initialG) * 100));
}
