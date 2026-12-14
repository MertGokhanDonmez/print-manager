import { describe, expect, it } from "vitest";
import { jobCost, saleProfit, saleUnitCost } from "./records";

describe("jobCost", () => {
  it("filament + elektrik + yıpranma + amortisman", () => {
    const c = jobCost({
      hours: 2,
      filaments: [
        { grams: 50, pricePerKg: 500 },
        { grams: 10, pricePerKg: 600 },
      ],
      powerW: 100,
      electricityTariff: 6,
      wearPerHour: 2,
      depreciationPerHour: 1.5,
    });
    expect(c.filaments).toEqual([25, 6]);
    expect(c.filament).toBeCloseTo(31);
    expect(c.electricity).toBeCloseTo(1.2);
    expect(c.wear).toBeCloseTo(4);
    expect(c.depreciation).toBeCloseTo(3);
    expect(c.total).toBeCloseTo(39.2);
  });

  it("başarısız baskı: kısmi süre ve gram aynı formülle", () => {
    const c = jobCost({ hours: 0.5, filaments: [{ grams: 12, pricePerKg: 500 }], powerW: 100, electricityTariff: 6, wearPerHour: 2, depreciationPerHour: 0 });
    expect(c.total).toBeCloseTo(6 + 0.3 + 1);
  });

  it("negatif girdiler sıfır sayılır", () => {
    const c = jobCost({ hours: -1, filaments: [{ grams: -5, pricePerKg: 500 }], powerW: 100, electricityTariff: 6, wearPerHour: 2, depreciationPerHour: 1 });
    expect(c.total).toBe(0);
  });
});

describe("saleProfit", () => {
  it("KDV ve komisyon yokken kâr = gelir - maliyetler", () => {
    const r = saleProfit({
      quantity: 2,
      unitPrice: 100,
      shippingCharged: 0,
      vatPct: null,
      commissionPct: 0,
      commissionFixed: 0,
      costBasis: 60,
      shippingCost: 0,
      packagingCost: 10,
    });
    expect(r.revenue).toBe(200);
    expect(r.vatAmount).toBe(0);
    expect(r.profit).toBe(130);
    expect(r.marginPct).toBeCloseTo(65);
  });

  it("KDV dahil fiyat, komisyon brütten, kargo ücreti gelire eklenir", () => {
    const r = saleProfit({
      quantity: 1,
      unitPrice: 121,
      shippingCharged: 0,
      vatPct: 21,
      commissionPct: 10,
      commissionFixed: 5,
      costBasis: 40,
      shippingCost: 0,
      packagingCost: 0,
    });
    expect(r.netRevenue).toBeCloseTo(100);
    expect(r.vatAmount).toBeCloseTo(21);
    expect(r.commission).toBeCloseTo(12.1 + 5);
    expect(r.profit).toBeCloseTo(100 - 17.1 - 40);
  });

  it("müşteriden alınan kargo ve ödenen kargo", () => {
    const r = saleProfit({
      quantity: 1,
      unitPrice: 100,
      shippingCharged: 50,
      vatPct: null,
      commissionPct: 0,
      commissionFixed: 0,
      costBasis: 30,
      shippingCost: 45,
      packagingCost: 5,
    });
    expect(r.revenue).toBe(150);
    expect(r.profit).toBe(70);
  });

  it("sıfır gelirde sabit komisyon alınmaz, marj tanımsız", () => {
    const r = saleProfit({
      quantity: 1,
      unitPrice: 0,
      shippingCharged: 0,
      vatPct: null,
      commissionPct: 10,
      commissionFixed: 5,
      costBasis: 10,
      shippingCost: 0,
      packagingCost: 0,
    });
    expect(r.commission).toBe(0);
    expect(r.profit).toBe(-10);
    expect(r.marginPct).toBeNull();
  });
});

describe("saleUnitCost", () => {
  it("baskı teklifinden pahalıysa (ör. teklifte filament 0 girilmiş) baskının gerçek maliyeti alınır", () => {
    // Gerçek vaka: teklif #7 5,92, ondan basılan baskı #29 21,44
    const r = saleUnitCost({ quoteUnitCost: 5.92, jobs: [{ costTotal: 21.44, pieces: 1 }] });
    expect(r.unitCost).toBeCloseTo(21.44);
    expect(r.source).toBe("JOB");
  });

  it("teklif daha yüksekse (işçilik/risk dahil) teklif maliyeti kalır", () => {
    const r = saleUnitCost({ quoteUnitCost: 30, jobs: [{ costTotal: 21.44, pieces: 1 }] });
    expect(r.unitCost).toBe(30);
    expect(r.source).toBe("QUOTE");
  });

  it("birden çok baskı: toplam maliyet / toplam adet", () => {
    const r = saleUnitCost({ quoteUnitCost: null, jobs: [{ costTotal: 20, pieces: 2 }, { costTotal: 40, pieces: 2 }] });
    expect(r.unitCost).toBeCloseTo(15);
    expect(r.source).toBe("JOB");
  });

  it("hiçbir kaynak yoksa null", () => {
    expect(saleUnitCost({ quoteUnitCost: null, jobs: [] }).unitCost).toBeNull();
  });
});
