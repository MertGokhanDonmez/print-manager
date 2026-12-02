// Satış fiyatı önerisi. Saf fonksiyonlar.
//
// Kurallar (onaylandı):
// - Çarpan sadece üretim maliyetine uygulanır, paketleme/kargo çarpansız eklenir.
// - KDV açıksa gösterilen fiyatlar KDV dahildir, kâr KDV hariç hesaplanır.
// - Komisyon KDV dahil satış tutarından (% + sipariş başına sabit) hesaplanır ve kârdan düşülür.
// - Yuvarlama birim fiyata ve hep yukarı uygulanır.

export type RoundingMode = "NONE" | "END_9" | "END_0";

export function roundPrice(value: number, mode: RoundingMode | string): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (mode === "END_9") {
    const n = Math.ceil(value - 1e-9);
    return n + ((9 - (n % 10) + 10) % 10);
  }
  if (mode === "END_0") return Math.ceil(value / 10 - 1e-9) * 10;
  return Math.ceil(value * 100 - 1e-6) / 100;
}

export interface PriceContext {
  quantity: number;
  productionCost: number;
  fulfillmentCost: number;
  totalCost: number;
  /** null veya 0: KDV yok */
  vatPct: number | null;
  commissionPct: number;
  commissionFixed: number;
  roundingMode: RoundingMode | string;
}

export interface PriceEvaluation {
  unitPrice: number;
  /** Müşterinin ödediği toplam (KDV dahil) */
  grossTotal: number;
  /** KDV hariç gelir */
  netRevenue: number;
  vat: number;
  commission: number;
  profit: number;
  /** profit / netRevenue (%) */
  marginPct: number;
}

const vatRate = (ctx: PriceContext) => (ctx.vatPct && ctx.vatPct > 0 ? ctx.vatPct / 100 : 0);

/** Verilen birim fiyatta (KDV dahil) siparişin kârı ve marjı. */
export function evaluatePrice(unitPrice: number, ctx: PriceContext): PriceEvaluation {
  const qty = Math.max(1, Math.floor(ctx.quantity));
  const grossTotal = Math.max(0, unitPrice) * qty;
  const netRevenue = grossTotal / (1 + vatRate(ctx));
  const vat = grossTotal - netRevenue;
  const commission = grossTotal > 0 ? grossTotal * (Math.max(0, ctx.commissionPct) / 100) + Math.max(0, ctx.commissionFixed) : 0;
  const profit = netRevenue - commission - ctx.totalCost;
  return {
    unitPrice,
    grossTotal,
    netRevenue,
    vat,
    commission,
    profit,
    marginPct: netRevenue > 0 ? (profit / netRevenue) * 100 : 0,
  };
}

/** Çarpan fiyatı: (üretim × çarpan + paketleme/kargo) × (1 + KDV) / adet, yuvarlanmış. */
export function multiplierUnitPrice(multiplier: number, ctx: PriceContext): number {
  const qty = Math.max(1, Math.floor(ctx.quantity));
  const net = ctx.productionCost * Math.max(0, multiplier) + ctx.fulfillmentCost;
  return roundPrice((net * (1 + vatRate(ctx))) / qty, ctx.roundingMode);
}

/**
 * Hedef kâr marjı (KDV hariç gelire göre) için birim fiyat.
 * N = (maliyet + sabit komisyon) / (1 - komisyon% × (1 + KDV) - marj). Mümkün değilse null.
 */
export function marginUnitPrice(targetMarginPct: number, ctx: PriceContext): number | null {
  const qty = Math.max(1, Math.floor(ctx.quantity));
  const v = vatRate(ctx);
  const c = Math.max(0, ctx.commissionPct) / 100;
  const m = targetMarginPct / 100;
  const denom = 1 - c * (1 + v) - m;
  if (denom <= 0) return null;
  const net = (ctx.totalCost + Math.max(0, ctx.commissionFixed)) / denom;
  return roundPrice((net * (1 + v)) / qty, ctx.roundingMode);
}

export type PriceTier = "MIN" | "NORMAL" | "PREMIUM" | "MARGIN" | "CUSTOM";

export const PRICE_TIER_LABELS: Record<PriceTier, string> = {
  MIN: "Minimum",
  NORMAL: "Normal",
  PREMIUM: "Premium",
  MARGIN: "Hedef marj",
  CUSTOM: "Özel fiyat",
};

export interface PriceOption extends PriceEvaluation {
  tier: PriceTier;
  label: string;
  multiplier: number | null;
}

export function priceOptions(
  ctx: PriceContext,
  multipliers: { min: number; normal: number; premium: number },
  targetMarginPct: number | null,
): PriceOption[] {
  const tiers: [PriceTier, number][] = [
    ["MIN", multipliers.min],
    ["NORMAL", multipliers.normal],
    ["PREMIUM", multipliers.premium],
  ];
  const out: PriceOption[] = tiers.map(([tier, mult]) => ({
    tier,
    label: `${PRICE_TIER_LABELS[tier]} (×${mult})`,
    multiplier: mult,
    ...evaluatePrice(multiplierUnitPrice(mult, ctx), ctx),
  }));
  if (targetMarginPct != null) {
    const unit = marginUnitPrice(targetMarginPct, ctx);
    if (unit != null) {
      out.push({ tier: "MARGIN", label: `${PRICE_TIER_LABELS.MARGIN} (%${targetMarginPct})`, multiplier: null, ...evaluatePrice(unit, ctx) });
    }
  }
  return out;
}
