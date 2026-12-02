import { averageLife, nextExpectedLife } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";

export interface ReplacePartInput {
  replacedAtHours: number;
  replacedAt: Date;
  newPrice: number | null;
  notes: string | null;
}

/**
 * Parçayı değiştirir: eskisini gerçek ömrüyle kapatır, aynı türden yenisini takar.
 * Türde "gerçek ortalamayı kullan" açıksa yeni parçanın beklenen ömrü geçmiş ortalamadan gelir.
 */
export async function replacePart(partId: number, input: ReplacePartInput) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.part.findUnique({ where: { id: partId }, include: { partType: true } });
    if (!old) throw new UserError("Parça bulunamadı.");
    if (!old.active) throw new UserError("Bu parça zaten değiştirilmiş.");
    if (input.replacedAtHours < old.installedAtHours) {
      throw new UserError("Değişim saati, parçanın takıldığı saatten küçük olamaz.");
    }

    await tx.part.update({
      where: { id: old.id },
      data: {
        active: false,
        removedAt: input.replacedAt,
        removedAtHours: input.replacedAtHours,
        actualLifeHours: input.replacedAtHours - old.installedAtHours,
      },
    });

    const lives = await tx.part.findMany({
      where: { partTypeId: old.partTypeId, actualLifeHours: { not: null } },
      select: { actualLifeHours: true },
    });

    return tx.part.create({
      data: {
        printerId: old.printerId,
        partTypeId: old.partTypeId,
        price: input.newPrice ?? old.partType.defaultPrice,
        expectedLifeHours: nextExpectedLife(
          old.partType.expectedLifeHours,
          lives.map((l) => l.actualLifeHours as number),
          old.partType.useActualAverage,
        ),
        flatCostPerHour: old.partType.flatCostPerHour,
        installedAt: input.replacedAt,
        installedAtHours: input.replacedAtHours,
        notes: input.notes,
      },
    });
  });
}

/**
 * Türün beklenen ömrünü, değiştirilmiş parçaların gerçek ömür ortalamasına günceller.
 * Aynı türdeki aktif (ömür bazlı) parçalar da güncellenir.
 */
export async function applyAverageLife(partTypeId: number): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const lives = await tx.part.findMany({
      where: { partTypeId, actualLifeHours: { not: null } },
      select: { actualLifeHours: true },
    });
    const avg = averageLife(lives.map((l) => l.actualLifeHours as number));
    if (avg == null) throw new UserError("Bu tür için henüz değiştirilmiş parça kaydı yok.");
    const rounded = Math.round(avg);

    await tx.partType.update({ where: { id: partTypeId }, data: { expectedLifeHours: rounded } });
    await tx.part.updateMany({
      where: { partTypeId, active: true, flatCostPerHour: null },
      data: { expectedLifeHours: rounded },
    });
    return rounded;
  });
}
