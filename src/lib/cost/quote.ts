// Hesaplayıcı durumu ve ondan türeyen sonuçlar. İstemci (canlı hesap) ve sunucu (kayıt) aynı fonksiyonu kullanır.
import { calculateCost, type CostResult } from "./calculate";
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

export interface CalcStl {
  volumeCm3: number;
  areaCm2: number;
  infillPct: number;
  wallCount: number;
  densityGcm3: number;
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
}

export interface CalcResult {
  cost: CostResult;
  ctx: PriceContext;
  options: PriceOption[];
  selected: PriceOption | null;
}

/** STL için gram tahmini (yoğunluk dahil). */
export function stlGrams(stl: CalcStl): number {
  return Math.round(estimateStlGrams(stl) * 100) / 100;
}

export function computeCalc(s: CalcState): CalcResult {
  const cost = calculateCost({
    printTimeSec: s.printTimeSec,
    piecesPerPlate: s.piecesPerPlate,
    quantity: s.quantity,
    filaments: s.filaments.map((f) => ({ grams: f.grams, pricePerGram: f.pricePerKg / 1000 })),
    wastePct: s.wastePct,
    powerW: s.powerW,
    electricityTariff: s.electricityTariff,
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
  return { cost, ctx, options, selected };
}
