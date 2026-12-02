// Sipariş maliyeti. Saf fonksiyon, tüm girdiler dışarıdan gelir.
import { electricityCost } from "./electricity";
import { filamentCost } from "./filament";

export interface CostFilamentInput {
  /** Tek plate için gram */
  grams: number;
  pricePerGram: number;
}

export interface CostExtraInput {
  name: string;
  cost: number;
  /** true: adet başına, false: sipariş başına */
  perPiece: boolean;
}

export interface CostInput {
  /** Tek plate baskı süresi (sn) */
  printTimeSec: number;
  piecesPerPlate: number;
  /** Toplam adet */
  quantity: number;
  filaments: CostFilamentInput[];
  wastePct: number;
  powerW: number;
  electricityTariff: number;
  wearPerHour: number;
  depreciationPerHour: number;
  prepMinPerPlate: number;
  postMinPerPiece: number;
  laborHourlyRate: number;
  extras: CostExtraInput[];
  failureRiskPct: number;
  /** Sipariş başına */
  packagingCost: number;
  /** Sipariş başına */
  shippingCost: number;
  /**
   * Tabla sayısı dışarıdan (çoklu STL yerleşimi). Verilirse printTimeSec ve filament gramları
   * tabla başına ORTALAMA kabul edilir, piecesPerPlate kullanılmaz.
   */
  platesOverride?: number | null;
}

export type CostLineKey =
  | "filament"
  | "electricity"
  | "wear"
  | "depreciation"
  | "labor"
  | "extras"
  | "failureRisk"
  | "packaging"
  | "shipping";

export const COST_LINE_LABELS: Record<CostLineKey, string> = {
  filament: "Filament (fire dahil)",
  electricity: "Elektrik",
  wear: "Parça yıpranması",
  depreciation: "Yazıcı amortismanı",
  labor: "İşçilik",
  extras: "Ek malzeme",
  failureRisk: "Başarısız baskı riski",
  packaging: "Paketleme",
  shipping: "Kargo",
};

export interface CostLine {
  key: CostLineKey;
  label: string;
  amount: number;
}

export interface CostResult {
  plates: number;
  quantity: number;
  printHours: number;
  filamentGrams: number;
  lines: CostLine[];
  /** Çarpana giren üretim maliyeti (risk payı dahil) */
  productionCost: number;
  /** Paketleme + kargo (çarpansız) */
  fulfillmentCost: number;
  totalCost: number;
  unitProductionCost: number;
  unitTotalCost: number;
}

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Kaç plate basılacağı: adet / plate başına adet, yukarı yuvarlanır. */
export function plateCount(quantity: number, piecesPerPlate: number): number {
  const q = Math.max(1, Math.floor(quantity));
  const per = Math.max(1, Math.floor(piecesPerPlate));
  return Math.ceil(q / per);
}

export function calculateCost(i: CostInput): CostResult {
  const quantity = Math.max(1, Math.floor(i.quantity));
  const plates =
    i.platesOverride != null && i.platesOverride > 0 ? Math.round(i.platesOverride) : plateCount(quantity, i.piecesPerPlate);
  const printHours = (pos(i.printTimeSec) / 3600) * plates;

  const filamentGrams = i.filaments.reduce((s, f) => s + pos(f.grams), 0) * plates;
  const filament = i.filaments.reduce((s, f) => s + filamentCost(pos(f.grams) * plates, pos(f.pricePerGram), i.wastePct), 0);
  const electricity = electricityCost(pos(i.powerW), printHours, pos(i.electricityTariff));
  const wear = pos(i.wearPerHour) * printHours;
  const depreciation = pos(i.depreciationPerHour) * printHours;
  const laborMin = pos(i.prepMinPerPlate) * plates + pos(i.postMinPerPiece) * quantity;
  const labor = (laborMin / 60) * pos(i.laborHourlyRate);
  const extras = i.extras.reduce((s, e) => s + pos(e.cost) * (e.perPiece ? quantity : 1), 0);

  const base = filament + electricity + wear + depreciation + labor + extras;
  const failureRisk = base * (pos(i.failureRiskPct) / 100);
  const productionCost = base + failureRisk;
  const packaging = pos(i.packagingCost);
  const shipping = pos(i.shippingCost);
  const fulfillmentCost = packaging + shipping;
  const totalCost = productionCost + fulfillmentCost;

  const amounts: Record<CostLineKey, number> = {
    filament,
    electricity,
    wear,
    depreciation,
    labor,
    extras,
    failureRisk,
    packaging,
    shipping,
  };
  const lines = (Object.keys(amounts) as CostLineKey[]).map((key) => ({
    key,
    label: COST_LINE_LABELS[key],
    amount: amounts[key],
  }));

  return {
    plates,
    quantity,
    printHours,
    filamentGrams,
    lines,
    productionCost,
    fulfillmentCost,
    totalCost,
    unitProductionCost: productionCost / quantity,
    unitTotalCost: totalCost / quantity,
  };
}
