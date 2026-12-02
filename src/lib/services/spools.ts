import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { remainingFromScale } from "@/lib/stock";
import type { SpoolMovementReason } from "@/lib/types";

type Tx = Prisma.TransactionClient;

export interface SpoolInput {
  brand: string;
  material: string;
  colorName: string;
  colorHex: string | null;
  price: number;
  initialG: number;
  emptySpoolG: number;
  densityGcm3: number;
  diameterMm: number;
  purchaseDate: Date | null;
  lowStockG: number | null;
  notes: string | null;
}

/**
 * Makaranın kalan gramını değiştirir ve hareket defterine yazar.
 * Tüm stok değişiklikleri buradan geçer (baskı kaydı da Aşama 5'te bunu kullanacak).
 */
export async function applySpoolDelta(
  tx: Tx,
  input: { spoolId: number; deltaG: number; reason: SpoolMovementReason; printJobId?: number | null; note?: string | null },
) {
  const spool = await tx.spool.update({
    where: { id: input.spoolId },
    data: { remainingG: { increment: input.deltaG } },
  });
  await tx.spoolMovement.create({
    data: {
      spoolId: input.spoolId,
      deltaG: input.deltaG,
      reason: input.reason,
      printJobId: input.printJobId ?? null,
      note: input.note ?? null,
    },
  });
  return spool;
}

export async function createSpool(input: SpoolInput & { remainingG: number }) {
  return prisma.$transaction(async (tx) => {
    const { remainingG, ...data } = input;
    const spool = await tx.spool.create({ data: { ...data, remainingG: 0 } });
    await applySpoolDelta(tx, { spoolId: spool.id, deltaG: remainingG, reason: "INITIAL" });
    return spool;
  });
}

/** Tartı ile ölçülen toplam ağırlıktan kalan gramı günceller. */
export async function weighSpool(spoolId: number, scaleG: number, note: string | null) {
  return prisma.$transaction(async (tx) => {
    const spool = await tx.spool.findUnique({ where: { id: spoolId } });
    if (!spool) throw new UserError("Makara bulunamadı.");
    const newRemaining = remainingFromScale(scaleG, spool.emptySpoolG);
    const delta = newRemaining - spool.remainingG;
    await applySpoolDelta(tx, {
      spoolId,
      deltaG: delta,
      reason: "WEIGH",
      note: note ?? `Tartı ${scaleG} g, boş makara ${spool.emptySpoolG} g`,
    });
    return { newRemaining, delta };
  });
}

export async function adjustSpool(spoolId: number, deltaG: number, note: string | null) {
  if (deltaG === 0) throw new UserError("Değişim 0 olamaz.");
  return prisma.$transaction((tx) => applySpoolDelta(tx, { spoolId, deltaG, reason: "MANUAL", note }));
}

/** Sadece baskı veya teklifte kullanılmamış makara silinebilir. Diğerleri arşivlenir. */
export async function deleteSpool(spoolId: number) {
  const [jobs, quotes] = await Promise.all([
    prisma.printJobFilament.count({ where: { spoolId } }),
    prisma.quoteFilament.count({ where: { spoolId } }),
  ]);
  if (jobs > 0 || quotes > 0) {
    throw new UserError("Bu makara baskı veya teklif kayıtlarında kullanılmış, silinemez. Arşivleyebilirsiniz.");
  }
  await prisma.$transaction([
    prisma.spoolMovement.deleteMany({ where: { spoolId } }),
    prisma.spool.delete({ where: { id: spoolId } }),
  ]);
}
