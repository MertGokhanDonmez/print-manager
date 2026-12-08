// Hesaplayıcı durumu ve ondan türeyen sonuçlar. İstemci (canlı hesap) ve sunucu (kayıt) aynı fonksiyonu kullanır.
import { calculateCost, type CostResult } from "./calculate";
import { A1_BED, DEFAULT_TIME_MODEL, packPlates, plateTimeSec, type LayoutItem, type TimeModel } from "./layout";
import { estimateStlGrams } from "../parsers/stl";
import { evaluatePrice, priceOptions, type PriceContext, type PriceOption, type PriceTier } from "./pricing";

export type CalcKind = "GCODE_3MF" | "GCODE" | "STL" | "MANUAL";

export interface CalcFilament {
  slot: number | null;
  material: string;
  colorHex: string | null;
  /** Tek plate için gram */
  grams: number;
  spoolId: number | null;
  pricePerKg: number;
}

export interface CalcExtra {
  name: string;
  cost: number;
  perPiece: boolean;
}

export interface CalcStlPart {
  modelFileId: number | null;
  name: string;
  volumeCm3: number;
  areaCm2: number;
  sizeMm: { x: number; y: number; z: number };
  /** Set başına adet */
  count: number;
}

export interface CalcStl {
  /** Tek parçalı eski kayıtlar için; çok parçalıda toplamlar (bilgi amaçlı) */
  volumeCm3: number;
  areaCm2: number;
  infillPct: number;
  wallCount: number;
  densityGcm3: number;
  /** Doluysa otomatik yerleşim: tabla sayısı ve süre bu parçalardan hesaplanır */
  parts?: CalcStlPart[] | null;
  /** Parçalar arası boşluk (mm) */
  spacingMm?: number;
  timeModel?: TimeModel | null;
}

export interface StlPlateSummary {
  grams: number;
  sec: number;
  pieces: { name: string; count: number }[];
}

export interface StlLayoutResult {
  plates: StlPlateSummary[];
  /** Tablaya sığmayan parça adları */
  tooBig: string[];
  totalSec: number;
  totalGrams: number;
  totalPieces: number;
  /** Parça başı tahmini gram (parts sırasıyla) */
  partGrams: number[];
  /** Çok fazla parça: yerleşim yapılmadı */
  tooMany: boolean;
}

export interface CalcState {
  kind: CalcKind;
  modelFileId: number | null;
  plateIndex: number | null;
  name: string;
  customer: string;
  notes: string;
  printerId: number;
  printTimeSec: number;
  piecesPerPlate: number;
  quantity: number;
  filaments: CalcFilament[];
  stl: CalcStl | null;
  wastePct: number;
  powerW: number;
  electricityTariff: number;
  wearPerHour: number;
  depreciationPerHour: number;
  prepMin: number;
  postMinPerPiece: number;
  laborHourlyRate: number;
  extras: CalcExtra[];
  failureRiskPct: number;
  packagingCost: number;
  shippingCost: number;
  platformId: number | null;
  commissionPct: number;
  commissionFixed: number;
  vatEnabled: boolean;
  vatPct: number;
  multiplierMin: number;
  multiplierNormal: number;
  multiplierPremium: number;
  targetMarginPct: number | null;
  roundingMode: string;
  selectedTier: PriceTier;
  customUnitPrice: number | null;
  /** Utku için: filament ve elektrik maliyete eklenmez */
  forUtku?: boolean;
}

export interface CalcResult {
  /** Hesapta kullanılan durum (otomatik yerleşimde süre ve gram buradan) */
  state: CalcState;
  layout: StlLayoutResult | null;
  cost: CostResult;
  ctx: PriceContext;
  options: PriceOption[];
  selected: PriceOption | null;
}

/** STL için gram tahmini (yoğunluk dahil). */
export function stlGrams(stl: CalcStl): number {
  return Math.round(estimateStlGrams(stl) * 100) / 100;
}

export const MAX_LAYOUT_PIECES = 1500;

/** Tek STL parçasının tahmini gramı. */
export function stlPartGrams(part: CalcStlPart, stl: CalcStl): number {
  return estimateStlGrams({ ...stl, volumeCm3: part.volumeCm3, areaCm2: part.areaCm2 });
}

/** Parçaları (set sayısı kadar) A1 tablalarına yerleştirir, tabla başı süre ve gramı tahmin eder. */
export function stlLayout(stl: CalcStl, sets: number): StlLayoutResult | null {
  const parts = stl.parts;
  if (!parts || parts.length === 0) return null;
  const model = stl.timeModel ?? DEFAULT_TIME_MODEL;
  const partGrams = parts.map((p) => stlPartGrams(p, stl));
  const n = Math.max(1, Math.floor(sets));
  const totalPieces = parts.reduce((a, p) => a + Math.max(0, Math.floor(p.count)) * n, 0);
  const empty = { plates: [], tooBig: [], totalSec: 0, totalGrams: 0, totalPieces, partGrams };
  if (totalPieces > MAX_LAYOUT_PIECES) return { ...empty, tooMany: true };

  const items: LayoutItem[] = [];
  parts.forEach((p, i) => {
    for (let k = 0; k < Math.max(0, Math.floor(p.count)) * n; k++) {
      items.push({ key: String(i), w: p.sizeMm.x, d: p.sizeMm.y, h: p.sizeMm.z, grams: partGrams[i] });
    }
  });
  const packed = packPlates(items, A1_BED, stl.spacingMm ?? 5);
  const plates = packed.plates.map((items): StlPlateSummary => {
    const grams = items.reduce((a, it) => a + it.grams, 0);
    const counts = new Map<number, number>();
    for (const it of items) counts.set(Number(it.key), (counts.get(Number(it.key)) ?? 0) + 1);
    return {
      grams,
      sec: plateTimeSec(grams, model),
      pieces: [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([i, count]) => ({ name: parts[i].name, count })),
    };
  });
  return {
    plates,
    tooBig: [...new Set(packed.tooBig.map((it) => parts[Number(it.key)].name))],
    totalSec: plates.reduce((a, p) => a + p.sec, 0),
    totalGrams: plates.reduce((a, p) => a + p.grams, 0),
    totalPieces,
    partGrams,
    tooMany: false,
  };
}

export function computeCalc(input: CalcState): CalcResult {
  const layout = input.stl ? stlLayout(input.stl, input.quantity) : null;
  let s = input;
  let platesOverride: number | null = null;
  if (layout && !layout.tooMany) {
    const plates = Math.max(1, layout.plates.length);
    platesOverride = plates;
    s = {
      ...input,
      printTimeSec: Math.round(layout.totalSec / plates),
      piecesPerPlate: Math.max(1, Math.ceil(layout.totalPieces / plates)),
      filaments: input.filaments.map((f, i) => (i === 0 ? { ...f, grams: Math.round((layout.totalGrams / plates) * 100) / 100 } : f)),
    };
  }
  const cost = calculateCost({
    platesOverride,
    printTimeSec: s.printTimeSec,
    piecesPerPlate: s.piecesPerPlate,
    quantity: s.quantity,
    filaments: s.filaments.map((f) => ({ grams: f.grams, pricePerGram: s.forUtku ? 0 : f.pricePerKg / 1000 })),
    wastePct: s.wastePct,
    powerW: s.powerW,
    electricityTariff: s.forUtku ? 0 : s.electricityTariff,
    wearPerHour: s.wearPerHour,
    depreciationPerHour: s.depreciationPerHour,
    prepMinPerPlate: s.prepMin,
    postMinPerPiece: s.postMinPerPiece,
    laborHourlyRate: s.laborHourlyRate,
    extras: s.extras,
    failureRiskPct: s.failureRiskPct,
    packagingCost: s.packagingCost,
    shippingCost: s.shippingCost,
  });
  const ctx: PriceContext = {
    quantity: cost.quantity,
    productionCost: cost.productionCost,
    fulfillmentCost: cost.fulfillmentCost,
    totalCost: cost.totalCost,
    vatPct: s.vatEnabled ? s.vatPct : null,
    commissionPct: s.commissionPct,
    commissionFixed: s.commissionFixed,
    roundingMode: s.roundingMode,
  };
  const options = priceOptions(
    ctx,
    { min: s.multiplierMin, normal: s.multiplierNormal, premium: s.multiplierPremium },
    s.targetMarginPct,
  );
  if (s.customUnitPrice != null && s.customUnitPrice > 0) {
    options.push({ tier: "CUSTOM", label: "Özel fiyat", multiplier: null, ...evaluatePrice(s.customUnitPrice, ctx) });
  }
  const selected = options.find((o) => o.tier === s.selectedTier) ?? null;
  return { state: s, layout, cost, ctx, options, selected };
}
