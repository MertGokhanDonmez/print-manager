import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { QuoteDocData } from "@/components/quote-document";
import type { CostResult } from "@/lib/cost/calculate";
import type { PriceOption } from "@/lib/cost/pricing";
import { computeCalc, type CalcState } from "@/lib/cost/quote";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";

const n0 = z.number().finite().min(0);

export const calcStateSchema = z.object({
  kind: z.enum(["GCODE_3MF", "GCODE", "STL", "MANUAL"]),
  modelFileId: z.number().int().nullable(),
  plateIndex: z.number().int().nullable(),
  name: z.string().trim().min(1, "Teklif adı gerekli").max(200),
  customer: z.string().max(200),
  notes: z.string().max(5000),
  printerId: z.number().int().positive("Yazıcı seçin"),
  printTimeSec: n0,
  piecesPerPlate: z.number().int().min(1),
  quantity: z.number().int().min(1),
  filaments: z
    .array(
      z.object({
        slot: z.number().int().nullable(),
        material: z.string().max(50),
        colorHex: z.string().nullable(),
        grams: n0,
        spoolId: z.number().int().nullable(),
        pricePerKg: n0,
      }),
    )
    .max(32),
  stl: z
    .object({
      volumeCm3: n0,
      areaCm2: n0,
      infillPct: n0.max(100),
      wallCount: n0,
      densityGcm3: n0,
      parts: z
        .array(
          z.object({
            modelFileId: z.number().int().nullable(),
            name: z.string().max(300),
            volumeCm3: n0,
            areaCm2: n0,
            sizeMm: z.object({ x: n0, y: n0, z: n0 }),
            count: z.number().int().min(0).max(1000),
          }),
        )
        .max(100)
        .nullish(),
      spacingMm: n0.max(100).optional(),
      timeModel: z.object({ plateOverheadSec: n0, secPerGram: n0 }).nullish(),
    })
    .nullable(),
  wastePct: n0,
  powerW: n0,
  electricityTariff: n0,
  wearPerHour: n0,
  depreciationPerHour: n0,
  prepMin: n0,
  postMinPerPiece: n0,
  laborHourlyRate: n0,
  extras: z.array(z.object({ name: z.string().max(100), cost: n0, perPiece: z.boolean() })).max(50),
  failureRiskPct: n0.max(100),
  packagingCost: n0,
  shippingCost: n0,
  platformId: z.number().int().nullable(),
  commissionPct: n0.max(100),
  commissionFixed: n0,
  vatEnabled: z.boolean(),
  vatPct: n0.max(100),
  multiplierMin: n0,
  multiplierNormal: n0,
  multiplierPremium: n0,
  targetMarginPct: z.number().finite().max(99).nullable(),
  roundingMode: z.enum(["NONE", "END_9", "END_0"]),
  selectedTier: z.enum(["MIN", "NORMAL", "PREMIUM", "MARGIN", "CUSTOM"]),
  customUnitPrice: z.number().finite().min(0).nullable(),
  forUtku: z.boolean().optional(),
});

export function parseCalcState(input: unknown): CalcState {
  const r = calcStateSchema.safeParse(input);
  if (!r.success) {
    const issue = r.error.issues[0];
    throw new UserError(`Geçersiz değer (${issue.path.join(".")}): ${issue.message}`);
  }
  return r.data;
}

/** Teklifi kaydeder veya günceller. Hesap sunucuda yeniden yapılır. */
export async function saveQuote(input: unknown, quoteId: number | null): Promise<number> {
  const res = computeCalc(parseCalcState(input));
  // Otomatik STL yerleşiminde süre, gram ve plate başı adet hesaptan gelir
  const s = res.state;
  if (res.layout?.tooMany) throw new UserError("Parça sayısı çok fazla, otomatik yerleşim yapılamadı.");
  if (!res.selected) throw new UserError("Seçili fiyat hesaplanamadı. Başka bir fiyat seçin.");

  const data = {
    name: s.name,
    customer: s.customer || null,
    notes: s.notes || null,
    printerId: s.printerId,
    modelFileId: s.modelFileId,
    plateIndex: s.plateIndex,
    isEstimate: s.kind === "STL",
    forUtku: !!s.forUtku,
    printTimeSec: Math.round(s.printTimeSec),
    quantity: s.quantity,
    piecesPerPlate: s.piecesPerPlate,
    prepMin: s.prepMin,
    postMinPerPiece: s.postMinPerPiece,
    laborHourlyRate: s.laborHourlyRate,
    wastePct: s.wastePct,
    electricityTariff: s.electricityTariff,
    powerW: s.powerW,
    wearPerHour: s.wearPerHour,
    depreciationPerHour: s.depreciationPerHour,
    failureRiskPct: s.failureRiskPct,
    packagingCost: s.packagingCost,
    shippingCost: s.shippingCost,
    platformId: s.platformId,
    commissionPct: s.commissionPct,
    commissionFixed: s.commissionFixed,
    vatPct: s.vatEnabled ? s.vatPct : null,
    pricingMode: s.selectedTier === "MARGIN" ? "MARGIN" : "MULTIPLIER",
    multiplierMin: s.multiplierMin,
    multiplierNormal: s.multiplierNormal,
    multiplierPremium: s.multiplierPremium,
    targetMarginPct: s.targetMarginPct,
    roundingMode: s.roundingMode,
    unitCost: res.cost.unitTotalCost,
    totalCost: res.cost.totalCost,
    selectedTier: s.selectedTier,
    unitPrice: res.selected.unitPrice,
    breakdownJson: JSON.stringify({ state: s, cost: res.cost, options: res.options }),
  };
  const filaments = s.filaments.map((f) => ({
    spoolId: f.spoolId,
    slotIndex: f.slot,
    material: f.material,
    colorHex: f.colorHex,
    grams: f.grams,
    pricePerKg: f.pricePerKg,
  }));
  const extras = s.extras.filter((e) => e.name.trim() !== "" || e.cost > 0);

  return prisma.$transaction(async (tx) => {
    if (quoteId == null) {
      const q = await tx.quote.create({
        data: { ...data, filaments: { create: filaments }, extras: { create: extras } },
      });
      return q.id;
    }
    await tx.quoteFilament.deleteMany({ where: { quoteId } });
    await tx.quoteExtra.deleteMany({ where: { quoteId } });
    await tx.quote.update({
      where: { id: quoteId },
      data: { ...data, filaments: { create: filaments }, extras: { create: extras } },
    });
    return quoteId;
  });
}

/** Kayıtlı teklifin hesaplayıcı durumu. */
export function quoteState(breakdownJson: string): CalcState | null {
  try {
    const parsed = JSON.parse(breakdownJson) as { state?: unknown };
    const r = calcStateSchema.safeParse(parsed.state);
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export interface QuoteBreakdown {
  state: CalcState | null;
  cost: CostResult | null;
  options: PriceOption[];
}

export function parseBreakdown(json: string): QuoteBreakdown {
  try {
    const p = JSON.parse(json) as { cost?: CostResult; options?: PriceOption[] };
    return { state: quoteState(json), cost: p.cost ?? null, options: p.options ?? [] };
  } catch {
    return { state: null, cost: null, options: [] };
  }
}

export function quoteDocData(
  q: {
    id: number;
    name: string;
    customer: string | null;
    createdAt: Date;
    quantity: number;
    unitPrice: number | null;
    vatPct: number | null;
    shippingCost: number;
    isEstimate: boolean;
  },
  currency: string,
): QuoteDocData {
  return {
    id: q.id,
    name: q.name,
    customer: q.customer,
    createdAt: q.createdAt,
    quantity: q.quantity,
    unitPrice: q.unitPrice ?? 0,
    vatPct: q.vatPct,
    shippingIncluded: q.shippingCost > 0,
    isEstimate: q.isEstimate,
    currency,
  };
}

export function newShareToken(): string {
  return randomBytes(18).toString("base64url");
}
