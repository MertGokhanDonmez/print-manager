import { describe, expect, it } from "vitest";
import {
  averageLife,
  depreciationPerHour,
  nextExpectedLife,
  partCostPerHour,
  partLifeStatus,
  wearCostPerHour,
} from "./wear";

const nozzle = { price: 250, expectedLifeHours: 500, flatCostPerHour: null };
const pei = { price: 800, expectedLifeHours: 1000, flatCostPerHour: null };
const hotend = { price: 800, expectedLifeHours: 1500, flatCostPerHour: null };
const other = { price: 0, expectedLifeHours: null, flatCostPerHour: 0.3 };

describe("partCostPerHour", () => {
  it("fiyat / ömür", () => {
    expect(partCostPerHour(nozzle)).toBeCloseTo(0.5);
    expect(partCostPerHour(pei)).toBeCloseTo(0.8);
  });

  it("sabit saatlik tutar öncelikli", () => {
    expect(partCostPerHour(other)).toBeCloseTo(0.3);
    expect(partCostPerHour({ price: 1000, expectedLifeHours: 10, flatCostPerHour: 0.2 })).toBeCloseTo(0.2);
  });

  it("ömür yoksa veya 0 ise 0", () => {
    expect(partCostPerHour({ price: 100, expectedLifeHours: null, flatCostPerHour: null })).toBe(0);
    expect(partCostPerHour({ price: 100, expectedLifeHours: 0, flatCostPerHour: null })).toBe(0);
  });
});

describe("wearCostPerHour", () => {
  it("varsayılan A1 parçalarının toplamı", () => {
    // 0.5 + 0.8 + 0.5333 + 0.3
    expect(wearCostPerHour([nozzle, pei, hotend, other])).toBeCloseTo(2.1333, 3);
  });

  it("boş liste 0", () => {
    expect(wearCostPerHour([])).toBe(0);
  });
});

describe("depreciationPerHour", () => {
  it("fiyat / ömür", () => {
    expect(depreciationPerHour({ purchasePrice: 10000, expectedLifeHours: 5000 })).toBe(2);
  });

  it("fiyat girilmemişse 0", () => {
    expect(depreciationPerHour({ purchasePrice: 0, expectedLifeHours: 5000 })).toBe(0);
  });
});

describe("partLifeStatus", () => {
  it("kullanılan saat ve kalan yüzde", () => {
    const s = partLifeStatus({ installedAtHours: 0, expectedLifeHours: 500 }, 150);
    expect(s.usedHours).toBe(150);
    expect(s.remainingHours).toBe(350);
    expect(s.usedPct).toBeCloseTo(30);
    expect(s.remainingPct).toBeCloseTo(70);
    expect(s.level).toBe("ok");
  });

  it("%80 ve üstünde uyarı", () => {
    expect(partLifeStatus({ installedAtHours: 100, expectedLifeHours: 500 }, 500).level).toBe("warn");
  });

  it("ömür dolunca over, kalan 0'ın altına inmez", () => {
    const s = partLifeStatus({ installedAtHours: 0, expectedLifeHours: 500 }, 600);
    expect(s.level).toBe("over");
    expect(s.remainingHours).toBe(0);
    expect(s.remainingPct).toBe(0);
  });

  it("uyarı eşiği ayarlanabilir", () => {
    expect(partLifeStatus({ installedAtHours: 0, expectedLifeHours: 100 }, 70, 60).level).toBe("warn");
  });

  it("ömür tanımlı değilse na", () => {
    const s = partLifeStatus({ installedAtHours: 0, expectedLifeHours: null }, 150);
    expect(s.level).toBe("na");
    expect(s.usedHours).toBe(150);
    expect(s.usedPct).toBeNull();
  });

  it("yazıcı saati takılma saatinden küçükse kullanılan 0", () => {
    expect(partLifeStatus({ installedAtHours: 200, expectedLifeHours: 500 }, 150).usedHours).toBe(0);
  });
});

describe("averageLife / nextExpectedLife", () => {
  it("ortalama, geçersizleri yok sayar", () => {
    expect(averageLife([400, 600, 0, -5, Number.NaN])).toBe(500);
    expect(averageLife([])).toBeNull();
  });

  it("ortalama kullanımı kapalıysa varsayılan", () => {
    expect(nextExpectedLife(500, [300, 400], false)).toBe(500);
  });

  it("açıksa yuvarlanmış ortalama", () => {
    expect(nextExpectedLife(500, [300, 401], true)).toBe(351);
  });

  it("açık ama kayıt yoksa varsayılan", () => {
    expect(nextExpectedLife(500, [], true)).toBe(500);
  });
});
