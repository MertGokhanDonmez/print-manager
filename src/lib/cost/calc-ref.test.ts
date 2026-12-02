import { describe, expect, it } from "vitest";
import { applyPlate, failureRatePct, matchSpool, type RefSpool } from "./calc-ref";
import type { CalcState } from "./quote";

const spools: RefSpool[] = [
  { id: 1, label: "A", material: "PLA", colorHex: "#FFFFFF", pricePerKg: 500, remainingG: 800, densityGcm3: 1.24 },
  { id: 2, label: "B", material: "PLA", colorHex: "#00AE42", pricePerKg: 600, remainingG: 200, densityGcm3: 1.24 },
  { id: 3, label: "C", material: "PLA", colorHex: "#00AE42", pricePerKg: 650, remainingG: 900, densityGcm3: 1.24 },
  { id: 4, label: "D", material: "PETG", colorHex: "#00AE42", pricePerKg: 700, remainingG: 1000, densityGcm3: 1.27 },
];

describe("matchSpool", () => {
  it("aynı tip, en yakın renk, eşitlikte en çok kalan", () => {
    expect(matchSpool("PLA", "#00AF40", spools)?.id).toBe(3);
    expect(matchSpool("pla", "#FAFAFA", spools)?.id).toBe(1);
    expect(matchSpool("PETG", null, spools)?.id).toBe(4);
  });
  it("tip yoksa null", () => {
    expect(matchSpool("TPU", "#000000", spools)).toBeNull();
  });
});

describe("applyPlate", () => {
  it("süre, adet, filament ve makara", () => {
    const s = applyPlate(
      { quantity: 1, piecesPerPlate: 1, filaments: [] } as unknown as CalcState,
      {
        index: 2,
        printTimeSec: 7567,
        weightG: 61.57,
        objectCount: 2,
        hasThumb: true,
        filaments: [{ slot: 1, material: "PLA", colorHex: "#00AE42", usedG: 61.57 }],
      },
      spools,
    );
    expect(s.plateIndex).toBe(2);
    expect(s.printTimeSec).toBe(7567);
    expect(s.piecesPerPlate).toBe(2);
    expect(s.quantity).toBe(2);
    expect(s.filaments[0]).toMatchObject({ grams: 61.57, spoolId: 3, pricePerKg: 650 });
  });
});

describe("failureRatePct", () => {
  it("oran", () => {
    expect(failureRatePct(19, 1)).toBe(5);
    expect(failureRatePct(0, 0)).toBeNull();
  });
});
