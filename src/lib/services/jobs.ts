// Baskı kayıtları: yazıcı saatini, parça kullanımını (yazıcı saatinden türetilir) ve stoğu günceller.
import { z } from "zod";
import { pricePerGram } from "@/lib/cost/filament";
import { jobCost } from "@/lib/cost/records";
import { depreciationPerHour, wearCostPerHour } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { getSettings } from "@/lib/settings";
import { JOB_STATUSES } from "@/lib/types";
import { applySpoolDelta } from "./spools";

const n0 = z.number().finite().min(0);

export const jobInputSchema = z.object({
  printerId: z.number().int().positive("Yazıcı seçin"),
  name: z.string().trim().min(1, "Ad gerekli").max(200),
  startedAt: z.coerce.date({ invalid_type_error: "Geçersiz tarih" }),
  durationSec: n0.max(30 * 24 * 3600, "Süre çok uzun"),
  status: z.enum(JOB_STATUSES),
  piecesProduced: z.number().int().min(0),
  quoteId: z.number().int().nullable(),
  modelFileId: z.number().int().nullable(),
  notes: z.string().max(5000).nullable(),
  forUtku: z.boolean().default(false),
  filaments: z.array(z.object({ spoolId: z.number().int().positive("Makara seçin"), grams: n0 })).max(16),
});
export type JobInput = z.infer<typeof jobInputSchema>;

export function parseJobInput(input: unknown): JobInput {
  const r = jobInputSchema.safeParse(input);
  if (!r.success) {
    const i = r.error.issues[0];
    throw new UserError(`Geçersiz değer (${i.path.join(".")}): ${i.message}`);
  }
  return r.data;
}

export async function createPrintJob(raw: unknown): Promise<number> {
  const input = parseJobInput(raw);
  const settings = await getSettings();
  const filaments = input.filaments.filter((f) => f.grams > 0);

  return prisma.$transaction(async (tx) => {
    const printer = await tx.printer.findUnique({ where: { id: input.printerId }, include: { parts: { where: { active: true } } } });
    if (!printer) throw new UserError("Yazıcı bulunamadı.");
    const spools = await tx.spool.findMany({ where: { id: { in: filaments.map((f) => f.spoolId) } } });
    const byId = new Map(spools.map((s) => [s.id, s]));
    for (const f of filaments) if (!byId.has(f.spoolId)) throw new UserError("Makara bulunamadı.");

    const hours = input.durationSec / 3600;
    const cost = jobCost({
      hours,
      filaments: filaments.map((f) => {
        const s = byId.get(f.spoolId)!;
        // Utku için: filament maliyete eklenmez (stoktan yine düşülür)
        return { grams: f.grams, pricePerKg: input.forUtku ? 0 : pricePerGram(s.price, s.initialG) * 1000 };
      }),
      powerW: printer.powerW,
      electricityTariff: input.forUtku ? 0 : settings.electricityTariff,
      wearPerHour: wearCostPerHour(printer.parts),
      depreciationPerHour: depreciationPerHour(printer),
    });

    const job = await tx.printJob.create({
      data: {
        printerId: printer.id,
        quoteId: input.quoteId,
        modelFileId: input.modelFileId,
        name: input.name,
        startedAt: input.startedAt,
        durationSec: Math.round(input.durationSec),
        status: input.status,
        piecesProduced: input.piecesProduced,
        costTotal: cost.total,
        source: input.quoteId ? "QUOTE" : "MANUAL",
        notes: input.notes,
        forUtku: input.forUtku,
        filaments: { create: filaments.map((f, i) => ({ spoolId: f.spoolId, grams: f.grams, cost: cost.filaments[i] })) },
      },
    });
    for (const f of filaments) {
      await applySpoolDelta(tx, { spoolId: f.spoolId, deltaG: -f.grams, reason: "PRINT", printJobId: job.id });
    }
    await tx.printer.update({ where: { id: printer.id }, data: { totalHours: { increment: hours } } });
    return job.id;
  });
}

/** Baskıyı siler ve etkilerini geri alır (stok, yazıcı saati). */
export async function deletePrintJob(id: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const job = await tx.printJob.findUnique({ where: { id }, include: { spoolMovements: true, _count: { select: { sales: true } } } });
    if (!job) throw new UserError("Baskı bulunamadı.");
    if (job._count.sales > 0) throw new UserError("Bu baskıya bağlı satış var. Önce satışı silin.");
    const printer = await tx.printer.findUniqueOrThrow({ where: { id: job.printerId } });
    const hours = job.durationSec / 3600;
    const newHours = printer.totalHours - hours;
    const laterPart = await tx.part.findFirst({ where: { printerId: printer.id, installedAtHours: { gt: newHours + 1e-6 } } });
    if (laterPart) throw new UserError("Bu baskıdan sonra parça takılmış; silinirse parça ömürleri bozulur. Silinemez.");

    for (const m of job.spoolMovements) {
      await tx.spool.update({ where: { id: m.spoolId }, data: { remainingG: { decrement: m.deltaG } } });
    }
    await tx.spoolMovement.deleteMany({ where: { printJobId: id } });
    await tx.printer.update({ where: { id: printer.id }, data: { totalHours: Math.max(0, newHours) } });
    await tx.printJob.delete({ where: { id } });
  });
}
