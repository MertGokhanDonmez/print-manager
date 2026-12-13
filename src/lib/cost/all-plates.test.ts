import { describe, expect, it } from "vitest";
import { allPlatesSummary } from "./all-plates";
import type { RefPlate } from "./calc-ref";
import type { CalcState } from "./quote";

const s: CalcState = {
  kind: "GCODE_3MF", modelFileId: 1, plateIndex: 1, name: "Çerçeve", customer: "", notes: "", printerId: 1,
  printTimeSec: 3600, piecesPerPlate: 1, quantity: 1,
  // kullanıcı filament fiyatını elle 0 yapmış: tüm plate'lerde korunmalı
  filaments: [{ slot: 1, material: "PLA", colorHex: "#00AE42", grams: 50, spoolId: null, pricePerKg: 0 }],
  stl: null, wastePct: 0, powerW: 0, electricityTariff: 0, wearPerHour: 10, depreciationPerHour: 0,
  prepMin: 0, postMinPerPiece: 0, laborHourlyRate: 0,
  extras: [{ name: "Çerçeve camı", cost: 20, perPiece: false }],
  failureRiskPct: 0, packagingCost: 5, shippingCost: 0, platformId: null, commissionPct: 0, commissionFixed: 0,
  vatEnabled: false, vatPct: 21, multiplierMin: 2, multiplierNormal: 3, multiplierPremium: 4,
  targetMarginPct: null, roundingMode: "NONE", selectedTier: "NORMAL", customUnitPrice: null,
};
const plate = (index: number, hours: number): RefPlate => ({
  index, printTimeSec: hours * 3600, weightG: 70, objectCount: 1, hasThumb: false,
  filaments: [{ slot: 1, material: "PLA", colorHex: "#00AE42", usedG: 70 }],
});

describe("allPlatesSummary", () => {
  it("tek plate'te özet yok", () => {
    expect(allPlatesSummary(s, [plate(1, 1)], [])).toBeNull();
  });

  it("her plate ayrı + toplam; sipariş başı ekstra ve paketleme bir kez", () => {
    const r = allPlatesSummary(s, [plate(1, 1), plate(2, 2), plate(3, 3), plate(4, 2)], [])!;
    expect(r.rows.map((x) => x.productionCost)).toEqual([10, 20, 30, 20]); // sadece aşınma 10/sa, filament 0 korundu
    expect(r.productionCost).toBe(80 + 20);
    expect(r.totalCost).toBe(105);
    expect(r.printHours).toBe(8);
    expect(r.grams).toBe(280);
    expect(r.rows[1].price!.grossTotal).toBe(60); // 20 × 3
    expect(r.selected!.grossTotal).toBe(100 * 3 + 5); // üretim × çarpan + paketleme
    expect(r.options.map((o) => o.tier)).toEqual(["MIN", "NORMAL", "PREMIUM"]);
  });

  it("adet 2 set → her plate 2 kez", () => {
    const r = allPlatesSummary({ ...s, quantity: 2, extras: [], packagingCost: 0 }, [plate(1, 1), plate(2, 1)], [])!;
    expect(r.sets).toBe(2);
    expect(r.printHours).toBe(4);
    expect(r.totalCost).toBe(40);
  });
});
