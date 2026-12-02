import { describe, expect, it } from "vitest";
import { maintenanceStatus } from "./maintenance";

const now = new Date("2026-12-02T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 3600 * 1000);

describe("maintenanceStatus", () => {
  it("saat aralığı: kalan saat ve seviye", () => {
    const s = maintenanceStatus({ intervalHours: 100, intervalDays: null, lastDoneAt: null, lastDoneAtHours: 150 }, 200, now);
    expect(s.dueAtHours).toBe(250);
    expect(s.remainingHours).toBe(50);
    expect(s.level).toBe("ok");
  });

  it("aralığın %10'u kaldıysa yaklaşıyor, geçtiyse gecikmiş", () => {
    const t = { intervalHours: 100, intervalDays: null, lastDoneAt: null, lastDoneAtHours: 100 };
    expect(maintenanceStatus(t, 191, now).level).toBe("soon");
    expect(maintenanceStatus(t, 189, now).level).toBe("ok");
    expect(maintenanceStatus(t, 200, now).level).toBe("overdue");
    expect(maintenanceStatus(t, 230, now).remainingHours).toBe(-30);
  });

  it("hiç yapılmamışsa saat 0'dan sayılır", () => {
    const s = maintenanceStatus({ intervalHours: 100, intervalDays: null, lastDoneAt: null, lastDoneAtHours: null }, 150, now);
    expect(s.level).toBe("overdue");
  });

  it("gün aralığı", () => {
    const t = { intervalHours: null, intervalDays: 30, lastDoneAt: daysAgo(10), lastDoneAtHours: null };
    const s = maintenanceStatus(t, 0, now);
    expect(s.remainingDays).toBeCloseTo(20);
    expect(s.level).toBe("ok");
    expect(maintenanceStatus({ ...t, lastDoneAt: daysAgo(28) }, 0, now).level).toBe("soon");
    expect(maintenanceStatus({ ...t, lastDoneAt: daysAgo(31) }, 0, now).level).toBe("overdue");
  });

  it("ikisi de varsa kötü olan geçerli", () => {
    const s = maintenanceStatus({ intervalHours: 300, intervalDays: 90, lastDoneAt: daysAgo(100), lastDoneAtHours: 150 }, 160, now);
    expect(s.remainingHours).toBe(290);
    expect(s.level).toBe("overdue");
  });

  it("aralık yoksa her zaman ok", () => {
    const s = maintenanceStatus({ intervalHours: null, intervalDays: null, lastDoneAt: null, lastDoneAtHours: null }, 9999, now);
    expect(s.level).toBe("ok");
    expect(s.remainingHours).toBeNull();
  });
});
