import { describe, expect, it } from "vitest";
import { isLowStock, lowStockThreshold, remainingFromScale, remainingPct } from "./stock";

describe("remainingFromScale", () => {
  it("tartıdan boş makarayı düşer", () => {
    expect(remainingFromScale(730, 250)).toBe(480);
  });

  it("negatife düşmez", () => {
    expect(remainingFromScale(200, 250)).toBe(0);
  });
});

describe("lowStockThreshold / isLowStock", () => {
  it("makara eşiği öncelikli", () => {
    expect(lowStockThreshold(300, 150)).toBe(300);
    expect(lowStockThreshold(null, 150)).toBe(150);
  });

  it("eşik dahil düşük sayılır", () => {
    expect(isLowStock(150, 150)).toBe(true);
    expect(isLowStock(151, 150)).toBe(false);
  });
});

describe("remainingPct", () => {
  it("yüzde", () => {
    expect(remainingPct(250, 1000)).toBe(25);
  });

  it("0-100 arasında sınırlı", () => {
    expect(remainingPct(-10, 1000)).toBe(0);
    expect(remainingPct(1200, 1000)).toBe(100);
    expect(remainingPct(100, 0)).toBe(0);
  });
});
