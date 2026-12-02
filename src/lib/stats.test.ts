import { describe, expect, it } from "vitest";
import { lastMonths, monthlySum } from "./stats";

const now = new Date(2026, 11, 2); // 2 Ara 2026

describe("lastMonths", () => {
  it("yıl geçişiyle eskiden yeniye", () => {
    const m = lastMonths(3, now);
    expect(m.map((b) => b.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(lastMonths(13, now)[0].key).toBe("2025-12");
    expect(m[2].label).toBe("Ara 26");
  });
});

describe("monthlySum", () => {
  it("aya göre toplar, aralık dışını atar", () => {
    const rows = [
      { d: new Date(2026, 11, 1), v: 5 },
      { d: new Date(2026, 11, 2), v: 2 },
      { d: new Date(2026, 10, 30), v: 1 },
      { d: new Date(2025, 0, 1), v: 100 },
    ];
    const s = monthlySum(rows, (r) => r.d, (r) => r.v, 3, now);
    expect(s.map((b) => b.value)).toEqual([0, 1, 7]);
  });
});
