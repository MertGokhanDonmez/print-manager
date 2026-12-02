import { z } from "zod";
import { saleProfit } from "@/lib/cost/records";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";

const n0 = z.number().finite().min(0);

export const saleInputSchema = z.object({
  soldAt: z.coerce.date({ invalid_type_error: "Geçersiz tarih" }),
  quantity: z.number().int().min(1, "En az 1"),
  unitPrice: n0,
  unitCost: n0,
  shippingCharged: n0,
  shippingCost: n0,
  packagingCost: n0,
  platformId: z.number().int().nullable(),
  commissionPct: n0.max(100),
  commissionFixed: n0,
  vatEnabled: z.boolean(),
  vatPct: n0.max(100),
  customer: z.string().max(200).nullable(),
  notes: z.string().max(5000).nullable(),
  quoteId: z.number().int().nullable(),
  printJobId: z.number().int().nullable(),
});
export type SaleInput = z.infer<typeof saleInputSchema>;

export function saleResult(s: SaleInput) {
  return saleProfit({
    quantity: s.quantity,
    unitPrice: s.unitPrice,
    shippingCharged: s.shippingCharged,
    vatPct: s.vatEnabled ? s.vatPct : null,
    commissionPct: s.commissionPct,
    commissionFixed: s.commissionFixed,
    costBasis: s.unitCost * s.quantity,
    shippingCost: s.shippingCost,
    packagingCost: s.packagingCost,
  });
}

export async function createSale(raw: unknown): Promise<number> {
  const r = saleInputSchema.safeParse(raw);
  if (!r.success) {
    const i = r.error.issues[0];
    throw new UserError(`Geçersiz değer (${i.path.join(".")}): ${i.message}`);
  }
  const s = r.data;
  const res = saleResult(s);
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.create({
      data: {
        soldAt: s.soldAt,
        quantity: s.quantity,
        unitPrice: s.unitPrice,
        revenue: res.revenue,
        shippingCharged: s.shippingCharged,
        shippingCost: s.shippingCost,
        packagingCost: s.packagingCost,
        commission: res.commission,
        vatAmount: res.vatAmount,
        costBasis: s.unitCost * s.quantity,
        profit: res.profit,
        platformId: s.platformId,
        customer: s.customer,
        notes: s.notes,
        quoteId: s.quoteId,
        printJobId: s.printJobId,
      },
    });
    if (s.quoteId) {
      await tx.quote.updateMany({ where: { id: s.quoteId, status: { in: ["DRAFT", "SENT"] } }, data: { status: "ACCEPTED" } });
    }
    return sale.id;
  });
}
