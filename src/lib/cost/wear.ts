// Parça yıpranması ve yazıcı amortismanı. Saf fonksiyonlar, veritabanı erişimi yok.

export interface PartCostInput {
  price: number;
  expectedLifeHours: number | null;
  flatCostPerHour: number | null;
}

/** Parçanın saatlik maliyeti. Sabit saatlik tutar tanımlıysa o kullanılır, yoksa fiyat / ömür. */
export function partCostPerHour(part: PartCostInput): number {
  if (part.flatCostPerHour != null) return Math.max(0, part.flatCostPerHour);
  if (!part.expectedLifeHours || part.expectedLifeHours <= 0) return 0;
  return Math.max(0, part.price) / part.expectedLifeHours;
}

/** Aktif parçaların saatlik yıpranma maliyetleri toplamı. */
export function wearCostPerHour(parts: PartCostInput[]): number {
  return parts.reduce((sum, p) => sum + partCostPerHour(p), 0);
}

export interface DepreciationInput {
  purchasePrice: number;
  expectedLifeHours: number;
}

/** Yazıcı amortismanı: alış fiyatı / beklenen ömür saati. */
export function depreciationPerHour(printer: DepreciationInput): number {
  if (printer.purchasePrice <= 0 || printer.expectedLifeHours <= 0) return 0;
  return printer.purchasePrice / printer.expectedLifeHours;
}

export type LifeLevel = "ok" | "warn" | "over" | "na";

export interface PartLifeInput {
  installedAtHours: number;
  expectedLifeHours: number | null;
}

export interface PartLifeStatus {
  usedHours: number;
  remainingHours: number | null;
  usedPct: number | null;
  remainingPct: number | null;
  level: LifeLevel;
}

/**
 * Parçanın ömür durumu. Kullanılan saat = yazıcının şu anki saati - takıldığı saat.
 * Ömür tanımlı değilse (sabit saatlik maliyetli parçalar) seviye "na".
 */
export function partLifeStatus(part: PartLifeInput, printerHours: number, warnPct = 80): PartLifeStatus {
  const usedHours = Math.max(0, printerHours - part.installedAtHours);
  const life = part.expectedLifeHours;
  if (!life || life <= 0) {
    return { usedHours, remainingHours: null, usedPct: null, remainingPct: null, level: "na" };
  }
  const usedPct = (usedHours / life) * 100;
  const level: LifeLevel = usedPct >= 100 ? "over" : usedPct >= warnPct ? "warn" : "ok";
  return {
    usedHours,
    remainingHours: Math.max(0, life - usedHours),
    usedPct,
    remainingPct: Math.max(0, 100 - usedPct),
    level,
  };
}

/** Geçerli (pozitif) gerçek ömürlerin ortalaması. Kayıt yoksa null. */
export function averageLife(lives: number[]): number | null {
  const valid = lives.filter((l) => Number.isFinite(l) && l > 0);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

/**
 * Yeni takılan parçanın beklenen ömrü.
 * useActualAverage açıksa ve gerçek ömür kaydı varsa ortalama (tam sayıya yuvarlanmış), yoksa varsayılan.
 */
export function nextExpectedLife(
  defaultLife: number | null,
  actualLives: number[],
  useActualAverage: boolean,
): number | null {
  if (useActualAverage) {
    const avg = averageLife(actualLives);
    if (avg != null) return Math.round(avg);
  }
  return defaultLife;
}
