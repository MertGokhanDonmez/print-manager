// Hesaplayıcı için sunucu tarafı veri yükleme ve başlangıç durumu.
import { failureRatePct, applyPlate, applyPlatform, applyPrinter, type CalcRef, type RefPlate } from "@/lib/cost/calc-ref";
import { pricePerGram } from "@/lib/cost/filament";
import { DEFAULT_TIME_MODEL, fitTimeModel, type TimeModel } from "@/lib/cost/layout";
import { stlGrams, stlLayout, type CalcState, type CalcStlPart } from "@/lib/cost/quote";
import { depreciationPerHour, wearCostPerHour } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { getSettings, type AppSettings } from "@/lib/settings";

/** Başarısızlık riski: ayarda otomatik açıksa ve en az 5 baskı kaydı varsa geçmiş oran. */
export async function effectiveFailureRisk(settings: AppSettings): Promise<{ pct: number; note: string | null }> {
  if (!settings.failureRiskAuto) return { pct: settings.failureRiskPct, note: null };
  const [success, failed] = await Promise.all([
    prisma.printJob.count({ where: { status: "SUCCESS" } }),
    prisma.printJob.count({ where: { status: "FAILED" } }),
  ]);
  const rate = failureRatePct(success, failed);
  if (rate == null || success + failed < 5) {
    return { pct: settings.failureRiskPct, note: `Geçmiş kayıt yetersiz (${success + failed} baskı), ayardaki %${settings.failureRiskPct} kullanıldı.` };
  }
  return { pct: Math.round(rate * 10) / 10, note: `Geçmiş ${success + failed} baskıdaki başarısızlık oranı.` };
}

/** STL süre modeli: yüklenen dilimlenmiş dosyalardan (en az 4 tabla) yoksa varsayılan. */
export async function stlTimeModel(): Promise<{ model: TimeModel; samples: number }> {
  const plates = await prisma.modelPlate.findMany({
    where: { modelFile: { fileType: { in: ["GCODE_3MF", "GCODE"] } }, printTimeSec: { gt: 0 }, totalFilamentG: { gt: 0 } },
    select: { printTimeSec: true, totalFilamentG: true },
  });
  const fit = fitTimeModel(plates.map((p) => ({ sec: p.printTimeSec, grams: p.totalFilamentG })));
  return fit ? { model: fit, samples: plates.length } : { model: DEFAULT_TIME_MODEL, samples: 0 };
}

/** ModelFile kayıtlarından STL parçaları (rawMetadata: hacim, alan, boyut). */
export async function loadStlParts(ids: number[]): Promise<CalcStlPart[]> {
  const files = await prisma.modelFile.findMany({ where: { id: { in: ids }, fileType: "STL" } });
  const byId = new Map(files.map((f) => [f.id, f]));
  const parts: CalcStlPart[] = [];
  for (const id of ids) {
    const f = byId.get(id);
    if (!f?.rawMetadata) continue;
    try {
      const m = JSON.parse(f.rawMetadata) as { volumeCm3: number; areaCm2: number; sizeMm?: { x: number; y: number; z: number } };
      parts.push({
        modelFileId: f.id,
        name: f.name,
        volumeCm3: m.volumeCm3,
        areaCm2: m.areaCm2,
        sizeMm: m.sizeMm ?? { x: 0, y: 0, z: 0 },
        count: 1,
      });
    } catch {
      // bozuk meta: parça atlanır
    }
  }
  return parts;
}

export async function loadCalcRef(modelFileId: number | null): Promise<{ ref: CalcRef; settings: AppSettings; failurePct: number }> {
  const settings = await getSettings();
  const [printers, spools, platforms, model, risk] = await Promise.all([
    prisma.printer.findMany({
      where: { archived: false },
      orderBy: { id: "asc" },
      include: { parts: { where: { active: true } } },
    }),
    prisma.spool.findMany({ where: { archived: false }, orderBy: [{ material: "asc" }, { brand: "asc" }] }),
    prisma.salesPlatform.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    modelFileId != null
      ? prisma.modelFile.findUnique({
          where: { id: modelFileId },
          include: { plates: { orderBy: { plateIndex: "asc" }, include: { filaments: { orderBy: { slotIndex: "asc" } } } } },
        })
      : Promise.resolve(null),
    effectiveFailureRisk(settings),
  ]);
  const stlTime = await stlTimeModel();

  let meta: { slicer?: string | null; printerModel?: string | null; warnings?: string[] } = {};
  try {
    meta = model?.rawMetadata ? JSON.parse(model.rawMetadata) : {};
  } catch {
    meta = {};
  }

  const ref: CalcRef = {
    currency: settings.currency,
    printers: printers.map((p) => ({
      id: p.id,
      name: p.name,
      powerW: p.powerW,
      wearPerHour: Math.round(wearCostPerHour(p.parts) * 10000) / 10000,
      depreciationPerHour: Math.round(depreciationPerHour(p) * 10000) / 10000,
    })),
    spools: spools.map((s) => ({
      id: s.id,
      label: `${s.brand} ${s.material} ${s.colorName}`,
      material: s.material,
      colorHex: s.colorHex,
      pricePerKg: Math.round(pricePerGram(s.price, s.initialG) * 1000 * 100) / 100,
      remainingG: s.remainingG,
      densityGcm3: s.densityGcm3,
    })),
    platforms: platforms.map((p) => ({
      id: p.id,
      name: p.name,
      commissionPct: p.commissionPct,
      commissionFixed: p.commissionFixed,
    })),
    plates: (model?.plates ?? []).map(
      (p): RefPlate => ({
        index: p.plateIndex,
        printTimeSec: p.printTimeSec,
        weightG: p.totalFilamentG,
        objectCount: p.objectCount,
        hasThumb: !!p.thumbnailPath,
        filaments: p.filaments.map((f) => ({ slot: f.slotIndex, material: f.material, colorHex: f.colorHex, usedG: f.usedG })),
      }),
    ),
    model: model
      ? {
          id: model.id,
          name: model.name,
          fileType: model.fileType,
          slicer: meta.slicer ?? null,
          printerModel: meta.printerModel ?? null,
          warnings: meta.warnings ?? [],
        }
      : null,
    failureRiskNote: risk.note,
    stlTime,
  };
  return { ref, settings, failurePct: risk.pct };
}

/** Ayarlardan, seçili model ve plate'ten başlangıç durumu. */
export function initialState(ref: CalcRef, settings: AppSettings, failurePct: number, stlParts: CalcStlPart[] | null): CalcState {
  const defaultPlatform = ref.platforms[0] ?? null;
  let s: CalcState = {
    kind: ref.model ? (ref.model.fileType as CalcState["kind"]) : "MANUAL",
    modelFileId: ref.model?.id ?? null,
    plateIndex: null,
    name: ref.model?.name ?? "",
    customer: "",
    notes: "",
    printerId: ref.printers[0]?.id ?? 0,
    printTimeSec: 0,
    piecesPerPlate: 1,
    quantity: 1,
    filaments: [],
    stl: null,
    wastePct: settings.wastePct,
    powerW: 0,
    electricityTariff: settings.electricityTariff,
    wearPerHour: 0,
    depreciationPerHour: 0,
    prepMin: settings.defaultPrepMin,
    postMinPerPiece: settings.defaultPostMin,
    laborHourlyRate: settings.laborHourlyRate,
    extras: [],
    failureRiskPct: failurePct,
    packagingCost: settings.defaultPackaging,
    shippingCost: settings.defaultShipping,
    platformId: null,
    commissionPct: 0,
    commissionFixed: 0,
    vatEnabled: settings.vatEnabled,
    vatPct: settings.vatPct,
    multiplierMin: settings.multiplierMin,
    multiplierNormal: settings.multiplierNormal,
    multiplierPremium: settings.multiplierPremium,
    targetMarginPct: null,
    roundingMode: settings.roundingMode,
    selectedTier: "NORMAL",
    customUnitPrice: null,
  };
  if (ref.printers[0]) s = applyPrinter(s, ref.printers[0]);
  s = applyPlatform(s, defaultPlatform);
  if (ref.plates[0]) s = applyPlate(s, ref.plates[0], ref.spools);
  if (stlParts && stlParts.length > 0) {
    const spool = ref.spools.find((x) => x.material === "PLA") ?? ref.spools[0] ?? null;
    s.kind = "STL";
    s.modelFileId = stlParts.length === 1 ? stlParts[0].modelFileId : null;
    s.name = stlParts.length === 1 ? stlParts[0].name : `${stlParts.length} parça`;
    s.stl = {
      volumeCm3: stlParts.reduce((a, p) => a + p.volumeCm3, 0),
      areaCm2: stlParts.reduce((a, p) => a + p.areaCm2, 0),
      infillPct: 15,
      wallCount: 2,
      densityGcm3: spool?.densityGcm3 ?? 1.24,
      parts: stlParts,
      spacingMm: 5,
      timeModel: ref.stlTime.model,
    };
    const layout = stlLayout(s.stl, 1);
    s.filaments = [
      {
        slot: 1,
        material: spool?.material ?? "PLA",
        colorHex: spool?.colorHex ?? null,
        grams: layout ? layout.totalGrams : stlGrams(s.stl),
        spoolId: spool?.id ?? null,
        pricePerKg: spool?.pricePerKg ?? 0,
      },
    ];
  }
  if (s.kind === "MANUAL") {
    const spool = ref.spools[0] ?? null;
    s.filaments = [
      { slot: 1, material: spool?.material ?? "PLA", colorHex: spool?.colorHex ?? null, grams: 0, spoolId: spool?.id ?? null, pricePerKg: spool?.pricePerKg ?? 0 },
    ];
  }
  return s;
}
