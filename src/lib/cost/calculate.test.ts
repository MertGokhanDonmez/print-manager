import { describe, expect, it } from "vitest";
import { calculateCost, plateCount, type CostInput } from "./calculate";
import { evaluatePrice, marginUnitPrice, multiplierUnitPrice, priceOptions, roundPrice, type PriceContext } from "./pricing";

const base: CostInput = {
  printTimeSec: 2 * 3600,
  piecesPerPlate: 1,
  quantity: 1,
  filaments: [{ grams: 50, pricePerGram: 0.5 }],
  wastePct: 10,
  powerW: 100,
  electricityTariff: 6,
  wearPerHour: 2,
  depreciationPerHour: 1,
  prepMinPerPlate: 6,
  postMinPerPiece: 0,
  laborHourlyRate: 300,
  extras: [],
  failureRiskPct: 5,
  packagingCost: 10,
  shippingCost: 0,
};

const line = (r: ReturnType<typeof calculateCost>, key: string) => r.lines.find((l) => l.key === key)!.amount;

describe("plateCount", () => {
  it("adet / plate başına adet, yukarı", () => {
    expect(plateCount(1, 1)).toBe(1);
    expect(plateCount(4, 4)).toBe(1);
    expect(plateCount(5, 4)).toBe(2);
    expect(plateCount(0, 0)).toBe(1);
  });
});

describe("calculateCost", () => {
  const r = calculateCost(base);

  it("her kalem ayrı", () => {
    expect(line(r, "filament")).toBeCloseTo(27.5); // 50 × 0.5 × 1.1
    expect(line(r, "electricity")).toBeCloseTo(1.2); // 0.1 kW × 2 sa × 6
    expect(line(r, "wear")).toBeCloseTo(4);
    expect(line(r, "depreciation")).toBeCloseTo(2);
    expect(line(r, "labor")).toBeCloseTo(30); // 6 dk × 300/sa
    expect(line(r, "extras")).toBe(0);
    // risk %5 × 64.7
    expect(line(r, "failureRisk")).toBeCloseTo(3.235);
    expect(line(r, "packaging")).toBe(10);
  });

  it("toplamlar", () => {
    expect(r.productionCost).toBeCloseTo(67.935);
    expect(r.fulfillmentCost).toBe(10);
    expect(r.totalCost).toBeCloseTo(77.935);
    expect(r.unitTotalCost).toBeCloseTo(77.935);
    expect(r.printHours).toBe(2);
    expect(r.filamentGrams).toBe(50);
  });

  it("aynı plate'te 4 adet: birim maliyet düşer", () => {
    const one = calculateCost({ ...base, packagingCost: 0, failureRiskPct: 0 });
    const four = calculateCost({ ...base, piecesPerPlate: 4, quantity: 4, packagingCost: 0, failureRiskPct: 0 });
    expect(four.plates).toBe(1);
    expect(four.productionCost).toBeCloseTo(one.productionCost);
    expect(four.unitProductionCost).toBeCloseTo(one.productionCost / 4);
  });

  it("plate sayısı artınca süre, filament ve hazırlık katlanır; son işlem adet başına", () => {
    const r2 = calculateCost({ ...base, piecesPerPlate: 2, quantity: 3, postMinPerPiece: 2 });
    expect(r2.plates).toBe(2);
    expect(r2.printHours).toBe(4);
    expect(r2.filamentGrams).toBe(100);
    expect(line(r2, "labor")).toBeCloseTo(((6 * 2 + 2 * 3) / 60) * 300);
  });

  it("ek malzeme: adet başına ve sipariş başına", () => {
    const r3 = calculateCost({
      ...base,
      quantity: 3,
      piecesPerPlate: 3,
      extras: [
        { name: "Mıknatıs", cost: 2, perPiece: true },
        { name: "Boya", cost: 10, perPiece: false },
      ],
    });
    expect(line(r3, "extras")).toBe(16);
  });

  it("çok renk: filament kalemleri toplanır", () => {
    const r4 = calculateCost({
      ...base,
      wastePct: 0,
      filaments: [
        { grams: 10, pricePerGram: 1 },
        { grams: 20, pricePerGram: 0.5 },
      ],
    });
    expect(line(r4, "filament")).toBeCloseTo(20);
  });
});

const ctx: PriceContext = {
  quantity: 1,
  productionCost: 100,
  fulfillmentCost: 20,
  totalCost: 120,
  vatPct: null,
  commissionPct: 0,
  commissionFixed: 0,
  roundingMode: "NONE",
};

describe("roundPrice", () => {
  it("9 ile biten, yukarı", () => {
    expect(roundPrice(247.3, "END_9")).toBe(249);
    expect(roundPrice(249, "END_9")).toBe(249);
    expect(roundPrice(250.01, "END_9")).toBe(259);
    expect(roundPrice(3, "END_9")).toBe(9);
  });
  it("0 ile biten, yukarı", () => {
    expect(roundPrice(247.3, "END_0")).toBe(250);
    expect(roundPrice(250, "END_0")).toBe(250);
  });
  it("yuvarlama yok: kuruşa yukarı", () => {
    expect(roundPrice(12.341, "NONE")).toBe(12.35);
    expect(roundPrice(12.34, "NONE")).toBe(12.34);
  });
});

describe("fiyat önerisi", () => {
  it("çarpan sadece üretime, paketleme/kargo çarpansız", () => {
    expect(multiplierUnitPrice(3, ctx)).toBe(320);
  });

  it("adet başına bölünür", () => {
    expect(multiplierUnitPrice(2, { ...ctx, quantity: 4 })).toBe(55);
  });

  it("KDV dahil fiyat, kâr KDV hariç", () => {
    const c = { ...ctx, vatPct: 21 };
    const unit = multiplierUnitPrice(3, c);
    expect(unit).toBeCloseTo(387.2);
    const e = evaluatePrice(unit, c);
    expect(e.netRevenue).toBeCloseTo(320);
    expect(e.vat).toBeCloseTo(67.2);
    expect(e.profit).toBeCloseTo(200);
  });

  it("komisyon brüt tutardan, kârdan düşer", () => {
    const c = { ...ctx, commissionPct: 10, commissionFixed: 5 };
    const e = evaluatePrice(320, c);
    expect(e.commission).toBeCloseTo(37);
    expect(e.profit).toBeCloseTo(320 - 37 - 120);
    expect(e.marginPct).toBeCloseTo((163 / 320) * 100);
  });

  it("hedef marj tam tutar", () => {
    const c = { ...ctx, commissionPct: 10, commissionFixed: 5, vatPct: 21 };
    const unit = marginUnitPrice(30, c)!;
    // Kuruşa yukarı yuvarlandığı için hedefe çok yakın ve altında değil
    const m = evaluatePrice(unit, c).marginPct;
    expect(m).toBeGreaterThanOrEqual(30);
    expect(m).toBeCloseTo(30, 2);
  });

  it("hedef marj yuvarlamada en az hedef", () => {
    const c = { ...ctx, commissionPct: 8, roundingMode: "END_9" as const };
    const unit = marginUnitPrice(25, c)!;
    expect(unit % 10).toBe(9);
    expect(evaluatePrice(unit, c).marginPct).toBeGreaterThanOrEqual(25);
  });

  it("imkânsız marj null", () => {
    expect(marginUnitPrice(95, { ...ctx, commissionPct: 10 })).toBeNull();
  });

  it("üç seçenek + marj", () => {
    const opts = priceOptions(ctx, { min: 2, normal: 3, premium: 4 }, 40);
    expect(opts.map((o) => o.tier)).toEqual(["MIN", "NORMAL", "PREMIUM", "MARGIN"]);
    expect(opts.map((o) => o.unitPrice).slice(0, 3)).toEqual([220, 320, 420]);
    expect(opts[3].marginPct).toBeCloseTo(40);
  });
});
