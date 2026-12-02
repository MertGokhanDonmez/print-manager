// Bambu Studio .gcode.3mf ayrıştırıcı.
// Öncelik Metadata/slice_info.config; eksik değerler için plate G-code başlığına düşer.
import { strFromU8, unzipSync } from "fflate";
import { parseGcodeText } from "./gcode";
import { ParseError, type ParsedFilament, type ParsedPlate, type ParsedSliceFile } from "./types";

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

function num(value: string | undefined): number | null {
  if (value == null) return null;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

function color(value: string | undefined): string | null {
  const m = value?.trim().match(/^#?([0-9a-fA-F]{6})/);
  return m ? `#${m[1].toUpperCase()}` : null;
}

interface SlicePlate {
  index: number;
  prediction: number | null;
  weight: number | null;
  objectCount: number;
  filaments: ParsedFilament[];
}

export function parseSliceInfo(xml: string): { clientVersion: string | null; plates: SlicePlate[] } {
  const version = xml.match(/key="X-BBL-Client-Version"\s+value="([^"]*)"/);
  const plates: SlicePlate[] = [];
  for (const pm of xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const body = pm[1];
    const md = new Map<string, string>();
    for (const m of body.matchAll(/<metadata\s+key="([^"]+)"\s+value="([^"]*)"\s*\/>/g)) md.set(m[1], m[2]);
    const objects = [...body.matchAll(/<object\b([^>]*?)\/?>/g)].map((m) => attrs(m[1]));
    const filaments: ParsedFilament[] = [...body.matchAll(/<filament\b([^>]*?)\/?>/g)].map((m) => {
      const a = attrs(m[1]);
      return {
        slot: parseInt(a.id ?? "1", 10) || 1,
        material: a.type || "PLA",
        colorHex: color(a.color),
        usedG: num(a.used_g) ?? 0,
        usedM: num(a.used_m),
      };
    });
    // Adet: aynı isimli kopyaların sayısı (farklı isimli nesneler tek ürünün parçaları sayılır)
    const byName = new Map<string, number>();
    for (const o of objects) {
      if (o.skipped === "true") continue;
      const key = o.name ?? "";
      byName.set(key, (byName.get(key) ?? 0) + 1);
    }
    plates.push({
      index: parseInt(md.get("index") ?? `${plates.length + 1}`, 10),
      prediction: num(md.get("prediction")),
      weight: num(md.get("weight")),
      objectCount: byName.size > 0 ? Math.max(...byName.values()) : 0,
      filaments,
    });
  }
  return { clientVersion: version?.[1] ?? null, plates };
}

export function parse3mf(data: Uint8Array): ParsedSliceFile {
  // Önce içerik listesi, sonra sadece gereken dosyalar açılır (G-code büyük olabilir)
  const names: string[] = [];
  try {
    unzipSync(data, {
      filter: (f) => {
        names.push(f.name);
        return false;
      },
    });
  } catch {
    throw new ParseError("Dosya geçerli bir 3MF (zip) değil.");
  }

  const gcodeNames = names.filter((n) => /^Metadata\/plate_\d+\.gcode$/.test(n));
  const wanted = new Set(["Metadata/slice_info.config", "Metadata/project_settings.config"]);
  const files = unzipSync(data, {
    filter: (f) => wanted.has(f.name) || /^Metadata\/plate_\d+\.png$/.test(f.name),
  });

  const sliceXml = files["Metadata/slice_info.config"] ? strFromU8(files["Metadata/slice_info.config"]) : null;
  const slice = sliceXml ? parseSliceInfo(sliceXml) : { clientVersion: null, plates: [] as SlicePlate[] };

  // slice_info'da plate yoksa G-code dosyalarından plate listesi çıkar
  let plateIndexes = slice.plates.map((p) => p.index);
  if (plateIndexes.length === 0) {
    plateIndexes = gcodeNames.map((n) => parseInt(n.match(/plate_(\d+)/)![1], 10)).sort((a, b) => a - b);
  }
  if (plateIndexes.length === 0 || gcodeNames.length === 0) {
    throw new ParseError(
      "Bu 3MF dilimlenmemiş. Bambu Studio'da dilimleyip \"Export plate sliced file\" ile .gcode.3mf olarak dışa aktarın.",
    );
  }

  let printerModel: string | null = null;
  let nozzleMm: number | null = null;
  const settingsRaw = files["Metadata/project_settings.config"];
  if (settingsRaw) {
    try {
      const s = JSON.parse(strFromU8(settingsRaw)) as Record<string, unknown>;
      if (typeof s.printer_model === "string") printerModel = s.printer_model;
      const nd = Array.isArray(s.nozzle_diameter) ? s.nozzle_diameter[0] : s.nozzle_diameter;
      nozzleMm = num(typeof nd === "string" || typeof nd === "number" ? String(nd) : undefined);
    } catch {
      // ayar dosyası okunamazsa önemli değil
    }
  }

  const warnings: string[] = [];
  let slicer = slice.clientVersion ? `BambuStudio ${slice.clientVersion}` : null;

  const plates: ParsedPlate[] = plateIndexes.map((index) => {
    const sp = slice.plates.find((p) => p.index === index);
    let printTimeSec = sp?.prediction ?? null;
    let weightG = sp?.weight ?? null;
    let filaments = sp?.filaments ?? [];

    const gcodeName = `Metadata/plate_${index}.gcode`;
    if ((printTimeSec == null || weightG == null || filaments.length === 0) && names.includes(gcodeName)) {
      const g = unzipSync(data, { filter: (f) => f.name === gcodeName })[gcodeName];
      const meta = parseGcodeText(strFromU8(g));
      printTimeSec ??= meta.printTimeSec;
      weightG ??= meta.totalWeightG;
      if (filaments.length === 0) {
        filaments = meta.filaments;
        warnings.push(...meta.warnings.map((w) => `Plate ${index}: ${w}`));
      }
      slicer ??= meta.slicer;
      printerModel ??= meta.printerModel;
      nozzleMm ??= meta.nozzleMm;
    }

    if (printTimeSec == null) warnings.push(`Plate ${index}: baskı süresi bulunamadı, elle girin.`);
    return {
      index,
      printTimeSec: Math.round(printTimeSec ?? 0),
      weightG: weightG ?? filaments.reduce((a, f) => a + f.usedG, 0),
      objectCount: sp ? sp.objectCount : null,
      filaments,
      thumbnailPng: files[`Metadata/plate_${index}.png`] ?? null,
    };
  });

  return { kind: "GCODE_3MF", slicer, printerModel, nozzleMm, plates, warnings };
}
