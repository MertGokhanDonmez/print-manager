import { prisma } from "@/lib/db";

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
