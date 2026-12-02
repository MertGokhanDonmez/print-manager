// SQLite enum desteklemediği için String alanların izin verilen değerleri burada.

export const PART_CATEGORIES = ["NOZZLE", "PLATE", "HOTEND", "OTHER"] as const;
export type PartCategory = (typeof PART_CATEGORIES)[number];
export const PART_CATEGORY_LABELS: Record<PartCategory, string> = {
  NOZZLE: "Nozzle",
  PLATE: "Baskı plakası",
  HOTEND: "Hotend",
  OTHER: "Diğer",
};

export function partCategoryLabel(value: string): string {
  return (PART_CATEGORY_LABELS as Record<string, string>)[value] ?? value;
}

export const ROUNDING_MODES = ["NONE", "END_9", "END_0"] as const;
export type RoundingMode = (typeof ROUNDING_MODES)[number];
export const ROUNDING_MODE_LABELS: Record<RoundingMode, string> = {
  NONE: "Yuvarlama yok",
  END_9: "9 ile biten (yukarı)",
  END_0: "0 ile biten (yukarı)",
};

export const CURRENCIES = ["CZK", "EUR", "USD", "TRY", "GBP", "PLN"] as const;

/** Yaygın filament tipleri ve tipik yoğunlukları (g/cm³). Liste dışı tip de girilebilir. */
export const MATERIAL_DENSITY: Record<string, number> = {
  PLA: 1.24,
  PETG: 1.27,
  ABS: 1.04,
  ASA: 1.07,
  TPU: 1.21,
  PC: 1.2,
};
/** Bambu Studio'daki filament tipi adlarıyla aynı (dosyadaki tiple makara eşleşmesi için). */
export const MATERIALS = [...Object.keys(MATERIAL_DENSITY), "PA", "PLA-CF", "PETG-CF", "PA-CF", "PET-CF", "PVA", "HIPS"];
export const DEFAULT_DENSITY = 1.24;

export function defaultDensity(material: string): number {
  return MATERIAL_DENSITY[material.trim().toUpperCase()] ?? DEFAULT_DENSITY;
}

export const SPOOL_MOVEMENT_REASONS = ["INITIAL", "PRINT", "WEIGH", "MANUAL"] as const;
export type SpoolMovementReason = (typeof SPOOL_MOVEMENT_REASONS)[number];
export const SPOOL_MOVEMENT_LABELS: Record<SpoolMovementReason, string> = {
  INITIAL: "Başlangıç",
  PRINT: "Baskı",
  WEIGH: "Tartım",
  MANUAL: "Elle düzeltme",
};

export const JOB_STATUSES = ["SUCCESS", "FAILED", "CANCELLED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  SUCCESS: "Başarılı",
  FAILED: "Başarısız",
  CANCELLED: "İptal",
};
export function jobStatusLabel(value: string): string {
  return (JOB_STATUS_LABELS as Record<string, string>)[value] ?? value;
}
export function jobStatusColor(value: string): "green" | "red" | "gray" {
  return value === "SUCCESS" ? "green" : value === "FAILED" ? "red" : "gray";
}

export const QUOTE_STATUSES =["DRAFT", "SENT", "ACCEPTED", "REJECTED"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  DRAFT: "Taslak",
  SENT: "Gönderildi",
  ACCEPTED: "Kabul edildi",
  REJECTED: "Reddedildi",
};
export const QUOTE_STATUS_COLORS: Record<QuoteStatus, "gray" | "blue" | "green" | "red"> = {
  DRAFT: "gray",
  SENT: "blue",
  ACCEPTED: "green",
  REJECTED: "red",
};

export function quoteStatusLabel(value: string): string {
  return (QUOTE_STATUS_LABELS as Record<string, string>)[value] ?? value;
}

export function quoteStatusColor(value: string) {
  return (QUOTE_STATUS_COLORS as Record<string, "gray" | "blue" | "green" | "red">)[value] ?? "gray";
}

export function movementLabel(value: string): string {
  return (SPOOL_MOVEMENT_LABELS as Record<string, string>)[value] ?? value;
}
