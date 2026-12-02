// Dashboard istatistikleri. Saf fonksiyonlar.

export interface MonthBucket {
  /** "2026-12" */
  key: string;
  /** "Ara 26" */
  label: string;
  value: number;
}

const MONTHS_TR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Son `months` ayın boş kovaları, eskiden yeniye. */
export function lastMonths(months: number, now: Date): MonthBucket[] {
  const out: MonthBucket[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: monthKey(d), label: `${MONTHS_TR[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, value: 0 });
  }
  return out;
}

/** Kayıtları aylara toplar; aralık dışındakiler yok sayılır. */
export function monthlySum<T>(rows: T[], date: (r: T) => Date, value: (r: T) => number, months: number, now: Date): MonthBucket[] {
  const buckets = lastMonths(months, now);
  const idx = new Map(buckets.map((b, i) => [b.key, i]));
  for (const r of rows) {
    const i = idx.get(monthKey(date(r)));
    if (i != null) buckets[i].value += value(r);
  }
  return buckets;
}

/** Ay başlangıcı (yerel saat). */
export function startOfMonth(now: Date, monthsBack = 0): Date {
  return new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
}
