// STL parçalarını tablalara yerleştirme ve tabla süresi tahmini. Saf fonksiyonlar.

/** Bambu Lab A1 baskı hacmi (mm). */
export const A1_BED = { x: 256, y: 256, z: 256 };

export interface LayoutItem {
  /** Parça anahtarı (aynı parçanın kopyaları aynı anahtarı taşır) */
  key: string;
  w: number;
  d: number;
  h: number;
  grams: number;
}

export interface PackResult {
  plates: LayoutItem[][];
  /** Tablaya hiçbir yönde sığmayan parçalar */
  tooBig: LayoutItem[];
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** MaxRects serbest alan listesi: yerleştirilen dikdörtgeni çıkarır, kalan maksimal dikdörtgenleri tutar. */
function splitFree(free: Rect[], used: Rect): Rect[] {
  const out: Rect[] = [];
  for (const f of free) {
    if (used.x >= f.x + f.w || used.x + used.w <= f.x || used.y >= f.y + f.h || used.y + used.h <= f.y) {
      out.push(f);
      continue;
    }
    if (used.x > f.x) out.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
    if (used.x + used.w < f.x + f.w) out.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - used.x - used.w, h: f.h });
    if (used.y > f.y) out.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y });
    if (used.y + used.h < f.y + f.h) out.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - used.y - used.h });
  }
  // Başka bir serbest dikdörtgenin içinde kalanları at
  return out.filter(
    (a, i) =>
      !out.some(
        (b, j) => i !== j && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h && (j < i || a.w !== b.w || a.h !== b.h || a.x !== b.x || a.y !== b.y),
      ),
  );
}

/**
 * MaxRects (en kısa kenar uyumu) yerleşimi: parçalar alt sınır kutularıyla, aralarında
 * `spacing` boşlukla yerleştirilir; 90° döndürme denenir. Dilimleyici gerçek şekle göre
 * daha sıkı dizebilir, bu yüzden tabla sayısı üst tahmindir.
 */
export function packPlates(items: LayoutItem[], bed = A1_BED, spacing = 5): PackResult {
  const W = bed.x + spacing;
  const D = bed.y + spacing;
  const tooBig: LayoutItem[] = [];
  const fits: LayoutItem[] = [];
  for (const it of items) {
    const a = it.w + spacing;
    const b = it.d + spacing;
    const flat = (a <= W && b <= D) || (b <= W && a <= D);
    if (!flat || it.h > bed.z) tooBig.push(it);
    else fits.push(it);
  }
  // Büyükten küçüğe
  fits.sort((p, q) => q.w * q.d - p.w * p.d || Math.max(q.w, q.d) - Math.max(p.w, p.d));

  const plates: { items: LayoutItem[]; free: Rect[] }[] = [];
  const tryPlace = (plate: { items: LayoutItem[]; free: Rect[] }, it: LayoutItem): boolean => {
    const dims: [number, number][] = [
      [it.w + spacing, it.d + spacing],
      [it.d + spacing, it.w + spacing],
    ];
    let best: { rect: Rect; score: number; score2: number } | null = null;
    for (const f of plate.free) {
      for (const [w, h] of dims) {
        if (w <= f.w + 1e-9 && h <= f.h + 1e-9) {
          const score = Math.min(f.w - w, f.h - h);
          const score2 = Math.max(f.w - w, f.h - h);
          if (!best || score < best.score || (score === best.score && score2 < best.score2)) {
            best = { rect: { x: f.x, y: f.y, w, h }, score, score2 };
          }
        }
      }
    }
    if (!best) return false;
    plate.free = splitFree(plate.free, best.rect);
    plate.items.push(it);
    return true;
  };

  for (const it of fits) {
    if (!plates.some((p) => tryPlace(p, it))) {
      const p = { items: [] as LayoutItem[], free: [{ x: 0, y: 0, w: W, h: D }] };
      tryPlace(p, it);
      plates.push(p);
    }
  }
  return { plates: plates.map((p) => p.items), tooBig };
}

export interface TimeModel {
  /** Tabla başı sabit süre: ısınma, kalibrasyon, temizlik (sn) */
  plateOverheadSec: number;
  /** Gram başına baskı süresi (sn) */
  secPerGram: number;
}

/**
 * Varsayılan model: kullanıcının 12 gerçek A1 dilimlemesinden (Bambu Studio tahmini süre ve gram)
 * en küçük kareler ile. Ortalama mutlak hata ~%21.
 */
export const DEFAULT_TIME_MODEL: TimeModel = { plateOverheadSec: 613, secPerGram: 164.5 };

export function plateTimeSec(grams: number, m: TimeModel): number {
  return Math.max(0, m.plateOverheadSec) + Math.max(0, grams) * Math.max(0, m.secPerGram);
}

/**
 * Dilimlenmiş tablalardan (süre, gram) doğrusal uyum. En az 4 nokta ve makul sonuç yoksa null.
 */
export function fitTimeModel(points: { sec: number; grams: number }[]): TimeModel | null {
  const p = points.filter((x) => x.sec > 0 && x.grams > 0);
  if (p.length < 4) return null;
  const n = p.length;
  const sx = p.reduce((a, x) => a + x.grams, 0);
  const sy = p.reduce((a, x) => a + x.sec, 0);
  const sxx = p.reduce((a, x) => a + x.grams * x.grams, 0);
  const sxy = p.reduce((a, x) => a + x.grams * x.sec, 0);
  const den = n * sxx - sx * sx;
  if (den <= 0) return null;
  const k = (n * sxy - sx * sy) / den;
  const c = (sy - k * sx) / n;
  if (!(k >= 30 && k <= 1000) || !(c >= 0 && c <= 3600)) return null;
  return { plateOverheadSec: Math.round(c), secPerGram: Math.round(k * 10) / 10 };
}
