// Periyodik bakım durumu. Saf fonksiyonlar.
import { formatHours } from "./format";

export type MaintenanceLevel = "ok" | "soon" | "overdue";

export interface MaintenanceTaskInput {
  intervalHours: number | null;
  intervalDays: number | null;
  lastDoneAt: Date | null;
  lastDoneAtHours: number | null;
}

export interface MaintenanceStatus {
  level: MaintenanceLevel;
  /** Kalan saat (saat aralığı yoksa null). Negatifse gecikmiş. */
  remainingHours: number | null;
  /** Kalan gün (gün aralığı yoksa null). */
  remainingDays: number | null;
  dueAtHours: number | null;
  dueDate: Date | null;
}

const DAY = 24 * 3600 * 1000;
/** Aralığın bu oranı kaldığında "yaklaşıyor" sayılır. */
export const SOON_RATIO = 0.1;

function levelOf(remaining: number, interval: number): MaintenanceLevel {
  if (remaining <= 0) return "overdue";
  if (remaining <= interval * SOON_RATIO) return "soon";
  return "ok";
}

const rank: Record<MaintenanceLevel, number> = { ok: 0, soon: 1, overdue: 2 };

/**
 * Hem saat hem gün aralığı varsa hangisi önce gelirse o geçerli.
 * Hiç yapılmamışsa saat için 0. saat, gün için `fallbackStart` baz alınır.
 */
export function maintenanceStatus(
  task: MaintenanceTaskInput,
  printerHours: number,
  now: Date,
  fallbackStart: Date = now,
): MaintenanceStatus {
  let level: MaintenanceLevel = "ok";
  let remainingHours: number | null = null;
  let remainingDays: number | null = null;
  let dueAtHours: number | null = null;
  let dueDate: Date | null = null;

  if (task.intervalHours && task.intervalHours > 0) {
    dueAtHours = (task.lastDoneAtHours ?? 0) + task.intervalHours;
    remainingHours = dueAtHours - printerHours;
    const l = levelOf(remainingHours, task.intervalHours);
    if (rank[l] > rank[level]) level = l;
  }
  if (task.intervalDays && task.intervalDays > 0) {
    const base = task.lastDoneAt ?? fallbackStart;
    dueDate = new Date(base.getTime() + task.intervalDays * DAY);
    remainingDays = (dueDate.getTime() - now.getTime()) / DAY;
    const l = levelOf(remainingDays, task.intervalDays);
    if (rank[l] > rank[level]) level = l;
  }
  return { level, remainingHours, remainingDays, dueAtHours, dueDate };
}

/** "12 sa kaldı · 5 gün kaldı" gibi kısa metin. */
export function dueText(s: MaintenanceStatus): string {
  const parts: string[] = [];
  if (s.remainingHours != null) {
    parts.push(s.remainingHours >= 0 ? `${formatHours(s.remainingHours)} kaldı` : `${formatHours(-s.remainingHours)} gecikti`);
  }
  if (s.remainingDays != null) {
    const d = Math.round(s.remainingDays);
    parts.push(d >= 0 ? `${d} gün kaldı` : `${-d} gün gecikti`);
  }
  return parts.join(" · ");
}

/** Yeni yazıcıya eklenen varsayılan bakım görevleri (aralıklar düzenlenebilir varsayımlardır). */
export const DEFAULT_MAINTENANCE_TASKS: { name: string; description: string; intervalHours: number | null; intervalDays: number | null }[] = [
  { name: "Plaka temizliği (bulaşık deterjanı ile yıkama)", description: "IPA günlük; deterjanla yıkama yapışma azalınca.", intervalHours: 50, intervalDays: null },
  { name: "Nozzle silecek ve atık alanı temizliği", description: "Silicinin ve atık kanalının temizlenmesi.", intervalHours: 100, intervalDays: null },
  { name: "Kayış gerginliği kontrolü", description: "X ve Y kayışları.", intervalHours: 200, intervalDays: 60 },
  { name: "Z vida milleri temizlik ve yağlama", description: "Eski yağı silip ince kat yağ.", intervalHours: 300, intervalDays: 90 },
  { name: "Y ve X ray temizliği ve yağlama", description: "Raylar ve rulmanlar.", intervalHours: 300, intervalDays: 90 },
  { name: "Fan ve soğutucu toz temizliği", description: "Hotend fanı, parça soğutma fanı, soğutucu kanatçıklar.", intervalHours: 500, intervalDays: null },
];
