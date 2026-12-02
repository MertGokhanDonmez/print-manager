import { describe, expect, it } from "vitest";
import { electricityCost } from "./electricity";

describe("electricityCost", () => {
  it("100 W, 1 saat, 6 /kWh = 0.6", () => {
    expect(electricityCost(100, 1, 6)).toBeCloseTo(0.6);
  });

  it("100 W, 5.5 saat, 6 /kWh = 3.3", () => {
    expect(electricityCost(100, 5.5, 6)).toBeCloseTo(3.3);
  });

  it("sıfır veya negatif girdide 0", () => {
    expect(electricityCost(0, 5, 6)).toBe(0);
    expect(electricityCost(100, 0, 6)).toBe(0);
    expect(electricityCost(100, 5, 0)).toBe(0);
  });
});
