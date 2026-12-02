"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import type { FormState } from "@/lib/form";
import { createSale } from "@/lib/services/sales";

export async function saveSale(input: unknown): Promise<FormState> {
  try {
    const id = await createSale(input);
    revalidatePath("/", "layout");
    return { ok: true, message: "Satış kaydedildi.", redirectTo: `/satislar/${id}` };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "Kaydedilemedi, beklenmeyen bir hata oluştu." };
  }
}

export async function removeSale(id: number): Promise<FormState> {
  await prisma.sale.delete({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Satış silindi.", redirectTo: "/satislar" };
}
