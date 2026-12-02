// Filament maliyeti. Saf fonksiyonlar.

/** Makaranın gram fiyatı: makara fiyatı / makaradaki net filament gramı. */
export function pricePerGram(spoolPrice: number, spoolNetG: number): number {
  if (spoolPrice <= 0 || spoolNetG <= 0) return 0;
  return spoolPrice / spoolNetG;
}

/** Filament maliyeti: gram × gram fiyatı, üzerine fire payı (%). */
export function filamentCost(grams: number, perGram: number, wastePct: number): number {
  if (grams <= 0 || perGram <= 0) return 0;
  return grams * perGram * (1 + Math.max(0, wastePct) / 100);
}
