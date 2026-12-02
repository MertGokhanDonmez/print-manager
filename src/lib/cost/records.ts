// Baskı ve satış kayıtlarının gerçekleşen maliyet/kâr hesabı. Saf fonksiyonlar.
import { electricityCost } from "./electricity";

export interface JobCostInput {
  hours: number;
  /** Gerçek harcanan gram (fire payı eklenmez, ölçülen/girilen değer). */
  filaments: { grams: number; pricePerKg: number }[];
  powerW: number;
  electricityTariff: number;
  wearPerHour: number;
  depreciationPerHour: number;
}

export interface JobCost {
  filaments: number[];
  filament: number;
  electricity: number;
  wear: number;
  depreciation: number;
  total: number;
}

/** Baskının makine maliyeti: filament + elektrik + parça yıpranması + amortisman. İşçilik dahil değil. */
export function jobCost(i: JobCostInput): JobCost {
  const hours = Math.max(0, i.hours);
  const filaments = i.filaments.map((f) => (Math.max(0, f.grams) * Math.max(0, f.pricePerKg)) / 1000);
  const filament = filaments.reduce((a, b) => a + b, 0);
  const electricity = electricityCost(i.powerW, hours, i.electricityTariff);
  const wear = hours * Math.max(0, i.wearPerHour);
  const depreciation = hours * Math.max(0, i.depreciationPerHour);
  return { filaments, filament, electricity, wear, depreciation, total: filament + electricity + wear + depreciation };
}

export interface SaleInput {
  quantity: number;
  /** Müşterinin ödediği birim fiyat (KDV açıksa KDV dahil). */
  unitPrice: number;
  /** Müşteriden alınan kargo ücreti (KDV açıksa KDV dahil). */
  shippingCharged: number;
  vatPct: number | null;
  commissionPct: number;
  commissionFixed: number;
  /** Ürünlerin üretim maliyeti. */
  costBasis: number;
  /** Satıcının ödediği kargo ve paketleme. */
  shippingCost: number;
  packagingCost: number;
}

export interface SaleResult {
  /** Müşteriden alınan toplam (KDV dahil). */
  revenue: number;
  vatAmount: number;
  netRevenue: number;
  commission: number;
  profit: number;
  marginPct: number | null;
}

/**
 * Satışın gerçek kârı. Teklif fiyatlamasıyla aynı kurallar:
 * komisyon KDV dahil brüt tutardan alınır, kâr KDV hariç gelirden hesaplanır.
 */
export function saleProfit(i: SaleInput): SaleResult {
  const revenue = Math.max(0, i.quantity) * Math.max(0, i.unitPrice) + Math.max(0, i.shippingCharged);
  const vat = i.vatPct && i.vatPct > 0 ? i.vatPct / 100 : 0;
  const netRevenue = revenue / (1 + vat);
  const vatAmount = revenue - netRevenue;
  const commission = revenue > 0 ? (revenue * Math.max(0, i.commissionPct)) / 100 + Math.max(0, i.commissionFixed) : 0;
  const profit = netRevenue - commission - i.costBasis - i.shippingCost - i.packagingCost;
  return { revenue, vatAmount, netRevenue, commission, profit, marginPct: netRevenue > 0 ? (profit / netRevenue) * 100 : null };
}
