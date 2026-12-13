// Çok tablalı .gcode.3mf: her tablanın ayrı maliyet/fiyatı ve hepsinin toplamı.
// Tablalar tek bir ürünü oluşturur (ör. 4 karolu çerçeve): toplam fiyat 1 set içindir.
import { applyPlate, type RefPlate, type RefSpool } from "./calc-ref";
import { priceOptions, type PriceContext, type PriceOption, type PriceTier } from "./pricing";
import { computeCalc, type CalcState } from "./quote";

export interface PlateRow {
  index: number;
  pieces: number;
  printHours: number;
  grams: number;
  /** Tablanın üretim maliyeti (paketleme/kargo ve sipariş başı ekstralar hariç) */
  productionCost: number;
  /** Seçili kademeye göre bu tablanın tek başına satış fiyatı (set sayısı kadar) */
  price: PriceOption | null;
}

export interface AllPlatesSummary {
  /** Her tabla kaç kez basılıyor (set sayısı) */
  sets: number;
  rows: PlateRow[];
  printHours: number;
  grams: number;
  productionCost: number;
  fulfillmentCost: number;
  totalCost: number;
  ctx: PriceContext;
  options: PriceOption[];
  selected: PriceOption | null;
}

/** Tablanın durumu: süre/gram dosyadan, filament fiyatları (ör. elle 0) mevcut seçimden slot'a göre korunur. */
function plateState(s: CalcState, plate: RefPlate, spools: RefSpool[]): CalcState {
  const st = applyPlate(s, plate, spools);
  return {
    ...st,
    filaments: st.filaments.map((f) => {
      const cur = s.filaments.find((c) => c.slot === f.slot);
      return cur ? { ...f, spoolId: cur.spoolId, pricePerKg: cur.pricePerKg } : f;
    }),
  };
}

export function allPlatesSummary(s: CalcState, plates: RefPlate[], spools: RefSpool[]): AllPlatesSummary | null {
  if (plates.length < 2) return null;
  const sets = Math.max(1, Math.ceil(Math.max(1, s.quantity) / Math.max(1, s.piecesPerPlate)));
  const tier: PriceTier = ["MIN", "NORMAL", "PREMIUM", "MARGIN"].includes(s.selectedTier) ? s.selectedTier : "NORMAL";
  const perPieceExtras = s.extras.filter((e) => e.perPiece);
  const onceExtras = s.extras.filter((e) => !e.perPiece).reduce((a, e) => a + Math.max(0, e.cost), 0);

  const rows: PlateRow[] = plates.map((p) => {
    const base = plateState(s, p, spools);
    const r = computeCalc({
      ...base,
      quantity: base.piecesPerPlate * sets,
      extras: perPieceExtras,
      packagingCost: 0,
      shippingCost: 0,
      customUnitPrice: null,
      selectedTier: tier,
    });
    return {
      index: p.index,
      pieces: r.cost.quantity,
      printHours: r.cost.printHours,
      grams: r.cost.filamentGrams,
      productionCost: r.cost.productionCost,
      price: r.selected ?? r.options.find((o) => o.tier === "NORMAL") ?? null,
    };
  });

  const risk = Math.max(0, s.failureRiskPct) / 100;
  const productionCost = rows.reduce((a, r) => a + r.productionCost, 0) + onceExtras * (1 + risk);
  const fulfillmentCost = Math.max(0, s.packagingCost) + Math.max(0, s.shippingCost);
  const totalCost = productionCost + fulfillmentCost;
  const ctx: PriceContext = {
    quantity: sets,
    productionCost,
    fulfillmentCost,
    totalCost,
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
  return {
    sets,
    rows,
    printHours: rows.reduce((a, r) => a + r.printHours, 0),
    grams: rows.reduce((a, r) => a + r.grams, 0),
    productionCost,
    fulfillmentCost,
    totalCost,
    ctx,
    options,
    selected: options.find((o) => o.tier === tier) ?? options.find((o) => o.tier === "NORMAL") ?? null,
  };
}
