import { describe, expect, it } from "vitest";
import { A1_BED, fitTimeModel, packPlates, plateTimeSec, type LayoutItem } from "./layout";

const item = (key: string, w: number, d: number, h = 10, grams = 10): LayoutItem => ({ key, w, d, h, grams });
const copies = (n: number, it: LayoutItem) => Array.from({ length: n }, () => ({ ...it }));

describe("packPlates", () => {
  it("küçük parçalar tek tablaya sığar", () => {
    const r = packPlates(copies(16, item("a", 50, 50)), A1_BED, 5);
    expect(r.plates.length).toBe(1);
    expect(r.plates[0].length).toBe(16);
  });

  it("taşanlar yeni tablaya geçer", () => {
    // 55 mm (boşluk dahil) ile 261/55 = 4 sütun x 4 satır = 16; 17. parça 2. tabla
    const r = packPlates(copies(17, item("a", 50, 50)), A1_BED, 5);
    expect(r.plates.map((p) => p.length)).toEqual([16, 1]);
  });

  it("büyük parça tabla başına bir tane", () => {
    const r = packPlates(copies(3, item("b", 200, 200)), A1_BED, 5);
    expect(r.plates.length).toBe(3);
  });

  it("döndürerek sığdırır", () => {
    // 250x120: iki tanesi alt alta sığar
    const r = packPlates(copies(2, item("c", 120, 250)), A1_BED, 5);
    expect(r.plates.length).toBe(1);
  });

  it("tablaya sığmayan veya çok yüksek parça ayrılır", () => {
    const r = packPlates([item("x", 300, 20), item("y", 20, 20, 300), item("z", 20, 20)], A1_BED, 5);
    expect(r.tooBig.map((i) => i.key).sort()).toEqual(["x", "y"]);
    expect(r.plates.length).toBe(1);
  });

  it("farklı parçalar karışık yerleşir", () => {
    const r = packPlates([...copies(2, item("büyük", 150, 120)), ...copies(10, item("küçük", 30, 30))], A1_BED, 5);
    expect(r.plates.length).toBe(1);
    expect(r.plates.flat().length).toBe(12);
  });
});

describe("zaman modeli", () => {
  it("tabla süresi = sabit + gram × katsayı", () => {
    expect(plateTimeSec(100, { plateOverheadSec: 600, secPerGram: 150 })).toBe(15600);
  });

  it("noktalardan uyum", () => {
    const pts = [10, 30, 60, 100].map((g) => ({ grams: g, sec: 500 + 160 * g }));
    expect(fitTimeModel(pts)).toEqual({ plateOverheadSec: 500, secPerGram: 160 });
  });

  it("yetersiz veya saçma veride null", () => {
    expect(fitTimeModel([{ grams: 10, sec: 100 }])).toBeNull();
    expect(fitTimeModel([10, 20, 30, 40].map((g) => ({ grams: g, sec: 5000 - g })))).toBeNull();
  });
});
