import { prisma } from "@/lib/db";
import { DEFAULT_MAINTENANCE_TASKS } from "@/lib/maintenance";

export interface PrinterInput {
  name: string;
  model: string;
  purchasePrice: number;
  purchaseDate: Date | null;
  expectedLifeHours: number;
  totalHours: number;
  powerW: number;
}

/** Yazıcı oluşturur. İstenirse her parça türünden birer parça 0. saatte takılı olarak eklenir. */
export async function createPrinter(input: PrinterInput, addDefaultParts: boolean) {
  const types = addDefaultParts ? await prisma.partType.findMany({ orderBy: { id: "asc" } }) : [];
  return prisma.printer.create({
    data: {
      ...input,
      // Varsayım: görevler yazıcı eklendiği anda yapılmış sayılır
      maintenance: {
        create: DEFAULT_MAINTENANCE_TASKS.map((t) => ({ ...t, lastDoneAt: new Date(), lastDoneAtHours: input.totalHours })),
      },
      parts: {
        create: types.map((t) => ({
          partTypeId: t.id,
          price: t.defaultPrice,
          expectedLifeHours: t.expectedLifeHours,
          flatCostPerHour: t.flatCostPerHour,
          installedAtHours: 0,
        })),
      },
    },
  });
}
