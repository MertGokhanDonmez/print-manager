import { describe, expect, it } from "vitest";
import { filamentCost, pricePerGram } from "./filament";

describe("pricePerGram", () => {
  it("fiyat / gram", () => {
    expect(pricePerGram(500, 1000)).toBeCloseTo(0.5);
  });

  it("geçersiz girdide 0", () => {
    expect(pricePerGram(500, 0)).toBe(0);
    expect(pricePerGram(0, 1000)).toBe(0);
  });
});

describe("filamentCost", () => {
  it("varsayılan %10 fire ile", () => {
    // 40 g × 0.5 = 20, +%10 = 22
    expect(filamentCost(40, 0.5, 10)).toBeCloseTo(22);
  });

  it("fire 0 ise düz çarpım", () => {
    expect(filamentCost(40, 0.5, 0)).toBeCloseTo(20);
  });

  it("negatif fire 0 sayılır", () => {
    expect(filamentCost(40, 0.5, -5)).toBeCloseTo(20);
  });

  it("gram 0 ise 0", () => {
    expect(filamentCost(0, 0.5, 10)).toBe(0);
  });
});
