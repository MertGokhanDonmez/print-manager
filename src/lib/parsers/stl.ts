// STL (ikili ve ASCII) hacim ve yüzey alanı hesabı. Saf fonksiyonlar.
import { ParseError } from "./types";

export interface StlInfo {
  triangles: number;
  volumeCm3: number;
  areaCm2: number;
  sizeMm: { x: number; y: number; z: number };
}

type Vec = [number, number, number];

function accumulate(tris: Iterable<[Vec, Vec, Vec]>): StlInfo {
  let vol = 0;
  let area = 0;
  let count = 0;
  const min: Vec = [Infinity, Infinity, Infinity];
  const max: Vec = [-Infinity, -Infinity, -Infinity];
  for (const [a, b, c] of tris) {
    count++;
    // İşaretli tetrahedron hacmi
    vol +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    const u: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v: Vec = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cx = u[1] * v[2] - u[2] * v[1];
    const cy = u[2] * v[0] - u[0] * v[2];
    const cz = u[0] * v[1] - u[1] * v[0];
    area += Math.sqrt(cx * cx + cy * cy + cz * cz) / 2;
    for (const p of [a, b, c]) {
      for (let i = 0; i < 3; i++) {
        if (p[i] < min[i]) min[i] = p[i];
        if (p[i] > max[i]) max[i] = p[i];
      }
    }
  }
  if (count === 0) throw new ParseError("STL içinde üçgen bulunamadı.");
  return {
    triangles: count,
    volumeCm3: Math.abs(vol) / 1000,
    areaCm2: area / 100,
    sizeMm: { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] },
  };
}

function* binaryTriangles(view: DataView, n: number): Generator<[Vec, Vec, Vec]> {
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12; // normal atlanır
    const p = (k: number): Vec => [
      view.getFloat32(o + k * 12, true),
      view.getFloat32(o + k * 12 + 4, true),
      view.getFloat32(o + k * 12 + 8, true),
    ];
    yield [p(0), p(1), p(2)];
  }
}

function* asciiTriangles(text: string): Generator<[Vec, Vec, Vec]> {
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  let buf: Vec[] = [];
  for (const m of text.matchAll(re)) {
    buf.push([parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])]);
    if (buf.length === 3) {
      yield [buf[0], buf[1], buf[2]];
      buf = [];
    }
  }
}

export function parseStl(data: Uint8Array): StlInfo {
  if (data.byteLength >= 84) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const n = view.getUint32(80, true);
    if (84 + n * 50 === data.byteLength) return accumulate(binaryTriangles(view, n));
  }
  const text = new TextDecoder().decode(data);
  if (/^\s*solid/i.test(text)) return accumulate(asciiTriangles(text));
  throw new ParseError("Geçersiz STL dosyası.");
}

export interface StlEstimateInput {
  volumeCm3: number;
  areaCm2: number;
  infillPct: number;
  wallCount: number;
  densityGcm3: number;
  lineWidthMm?: number;
}

/**
 * Gram TAHMİNİ: yüzey alanı × duvar kalınlığı kadar dolu kabuk,
 * kalan iç hacim infill oranında dolu kabul edilir. Destek ve fire dahil değildir.
 */
export function estimateStlGrams(i: StlEstimateInput): number {
  const wallCm = (Math.max(0, i.wallCount) * (i.lineWidthMm ?? 0.42)) / 10;
  const shell = Math.min(i.volumeCm3, i.areaCm2 * wallCm);
  const inner = Math.max(0, i.volumeCm3 - shell) * (Math.min(100, Math.max(0, i.infillPct)) / 100);
  return (shell + inner) * i.densityGcm3;
}
