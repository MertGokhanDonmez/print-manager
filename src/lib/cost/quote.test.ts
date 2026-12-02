import { describe, expect, it } from "vitest";
import { computeCalc, stlGrams, type CalcState } from "./quote";

const state: CalcState = {
  kind: "MANUAL",
  modelFileId: null,
  plateIndex: null,
  name: "Test",
  customer: "",
  notes: "",
  printerId: 1,
  printTimeSec: 3600,
  piecesPerPlate: 1,
  quantity: 1,
  filaments: [{ slot: 1, material: "PLA", colorHex: null, grams: 100, spoolId: null, pricePerKg: 500 }],
  stl: null,
  wastePct: 0,
  powerW: 0,
  electricityTariff: 0,
  wearPerHour: 0,
  depreciationPerHour: 0,
  prepMin: 0,
  postMinPerPiece: 0,
  laborHourlyRate: 0,
  extras: [],
  failureRiskPct: 0,
  packagingCost: 0,
  shippingCost: 0,
  platformId: null,
  commissionPct: 0,
  commissionFixed: 0,
  vatEnabled: false,
  vatPct: 21,
  multiplierMin: 2,
  multiplierNormal: 3,
  multiplierPremium: 4,
  targetMarginPct: null,
  roundingMode: "NONE",
  selectedTier: "NORMAL",
  customUnitPrice: null,
};

describe("computeCalc", () => {
  it("kg fiyatından filament maliyeti ve seçili fiyat", () => {
    const r = computeCalc(state);
    expect(r.cost.totalCost).toBeCloseTo(50);
    expect(r.options.map((o) => o.unitPrice)).toEqual([100, 150, 200]);
    expect(r.selected?.tier).toBe("NORMAL");
    expect(r.selected?.profit).toBeCloseTo(100);
  });

  it("özel fiyat seçeneği", () => {
    const r = computeCalc({ ...state, customUnitPrice: 99, selectedTier: "CUSTOM" });
    expect(r.selected?.unitPrice).toBe(99);
    expect(r.selected?.profit).toBeCloseTo(49);
  });

  it("KDV kapalıyken oran yok sayılır", () => {
    expect(computeCalc(state).ctx.vatPct).toBeNull();
    expect(computeCalc({ ...state, vatEnabled: true }).ctx.vatPct).toBe(21);
  });

  it("STL gram tahmini", () => {
    expect(stlGrams({ volumeCm3: 8, areaCm2: 24, infillPct: 100, wallCount: 2, densityGcm3: 1.24 })).toBe(9.92);
  });
});
