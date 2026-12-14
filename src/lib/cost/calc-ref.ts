// Hesaplayıcının referans verisi (yazıcılar, makaralar, platformlar, plate'ler) ve durum geçişleri.
// Saf; hem sunucuda başlangıç durumu kurmak hem istemcide seçim değişimlerinde kullanılır.
import type { TimeModel } from "./layout";
import type { CalcFilament, CalcState } from "./quote";

export interface RefPrinter {
  id: number;
  name: string;
  powerW: number;
  wearPerHour: number;
  depreciationPerHour: number;
}

export interface RefSpool {
  id: number;
  label: string;
  material: string;
  colorHex: string | null;
  pricePerKg: number;
  remainingG: number;
  densityGcm3: number;
}

export interface RefPlatform {
  id: number;
  name: string;
  commissionPct: number;
  commissionFixed: number;
}

export interface RefPlateFilament {
  slot: number;
  material: string;
  colorHex: string | null;
  usedG: number;
}

export interface RefPlate {
  index: number;
  printTimeSec: number;
  weightG: number;
  objectCount: number | null;
  filaments: RefPlateFilament[];
  hasThumb: boolean;
}

export interface RefModel {
  id: number;
  name: string;
  fileType: string;
  slicer: string | null;
  printerModel: string | null;
  warnings: string[];
}

export interface CalcRef {
  currency: string;
  printers: RefPrinter[];
  spools: RefSpool[];
  platforms: RefPlatform[];
  plates: RefPlate[];
  model: RefModel | null;
  failureRiskNote: string | null;
  /** STL süre tahmini modeli ve kaynağı (kaç dilimlenmiş tabladan; 0 ise varsayılan) */
  stlTime: { model: TimeModel; samples: number };
}

function rgb(hex: string | null): [number, number, number] | null {
  const m = hex?.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

/** Aynı tipteki makaralardan rengi en yakın olanı seçer; eşitlikte en çok kalan. */
export function matchSpool(material: string, colorHex: string | null, spools: RefSpool[]): RefSpool | null {
  const same = spools.filter((s) => s.material.toUpperCase() === material.toUpperCase());
  if (same.length === 0) return null;
  const target = rgb(colorHex);
  const dist = (s: RefSpool) => {
    const c = rgb(s.colorHex);
    if (!target || !c) return 1e9;
    return (c[0] - target[0]) ** 2 + (c[1] - target[1]) ** 2 + (c[2] - target[2]) ** 2;
  };
  return [...same].sort((a, b) => dist(a) - dist(b) || b.remainingG - a.remainingG)[0];
}

export function filamentFromSpool(f: Omit<CalcFilament, "spoolId" | "pricePerKg">, spool: RefSpool | null): CalcFilament {
  return { ...f, spoolId: spool?.id ?? null, pricePerKg: spool?.pricePerKg ?? 0 };
}

/** Plate seçildiğinde süre, adet ve filamentleri dosyadan doldurur. */
export function applyPlate(state: CalcState, plate: RefPlate, spools: RefSpool[]): CalcState {
  const pieces = Math.max(1, plate.objectCount ?? 1);
  return {
    ...state,
    plateIndex: plate.index,
    printTimeSec: plate.printTimeSec,
    piecesPerPlate: pieces,
    quantity: pieces,
    filaments: plate.filaments.map((f) =>
      filamentFromSpool(
        { slot: f.slot, material: f.material, colorHex: f.colorHex, grams: f.usedG },
        matchSpool(f.material, f.colorHex, spools),
      ),
    ),
  };
}

export function applyPrinter(state: CalcState, printer: RefPrinter): CalcState {
  return {
    ...state,
    printerId: printer.id,
    powerW: printer.powerW,
    wearPerHour: printer.wearPerHour,
    depreciationPerHour: printer.depreciationPerHour,
  };
}

export function applyPlatform(state: CalcState, platform: RefPlatform | null): CalcState {
  return {
    ...state,
    platformId: platform?.id ?? null,
    commissionPct: platform?.commissionPct ?? 0,
    commissionFixed: platform?.commissionFixed ?? 0,
  };
}

/** Geçmiş başarısızlık oranı (%): başarısız / (başarılı + başarısız). */
export function failureRatePct(success: number, failed: number): number | null {
  const total = success + failed;
  return total > 0 ? (failed / total) * 100 : null;
}

/** Gramı olup kg fiyatı 0 olan filament satırları (indeks): maliyete hiç girmiyorlar. Utku modunda bilerek 0. */
export function freeFilamentRows(filaments: CalcFilament[], forUtku: boolean): number[] {
  if (forUtku) return [];
  return filaments.flatMap((f, i) => (f.grams > 0 && !(f.pricePerKg > 0) ? [i] : []));
}
