"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import type { FormState } from "@/lib/form";
import { newShareToken, saveQuote as saveQuoteService } from "@/lib/services/quotes";

async function run(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    const res = await fn();
    revalidatePath("/", "layout");
    return res;
  } catch (e) {
    if (e instanceof UserError) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "Kaydedilemedi, beklenmeyen bir hata oluştu." };
  }
}

export async function saveQuote(state: unknown, quoteId: number | null): Promise<FormState> {
  return run(async () => {
    const id = await saveQuoteService(state, quoteId);
    return { ok: true, message: "Teklif kaydedildi.", redirectTo: `/teklifler/${id}` };
  });
}

const STATUSES = ["DRAFT", "SENT", "ACCEPTED", "REJECTED"] as const;

export async function setQuoteStatus(quoteId: number, status: string): Promise<FormState> {
  const s = z.enum(STATUSES).safeParse(status);
  if (!s.success) return { ok: false, message: "Geçersiz durum." };
  return run(async () => {
    await prisma.quote.update({ where: { id: quoteId }, data: { status: s.data } });
    return { ok: true, message: "Durum güncellendi." };
  });
}

export async function createShareLink(quoteId: number): Promise<FormState> {
  return run(async () => {
    await prisma.quote.update({ where: { id: quoteId }, data: { publicToken: newShareToken() } });
    return { ok: true, message: "Paylaşım linki oluşturuldu." };
  });
}

export async function revokeShareLink(quoteId: number): Promise<FormState> {
  return run(async () => {
    await prisma.quote.update({ where: { id: quoteId }, data: { publicToken: null } });
    return { ok: true, message: "Paylaşım linki kaldırıldı." };
  });
}

export async function deleteQuote(quoteId: number): Promise<FormState> {
  return run(async () => {
    const [jobs, sales] = await Promise.all([
      prisma.printJob.count({ where: { quoteId } }),
      prisma.sale.count({ where: { quoteId } }),
    ]);
    if (jobs > 0 || sales > 0) throw new UserError("Bu teklife bağlı baskı veya satış kaydı var, silinemez.");
    await prisma.quote.delete({ where: { id: quoteId } });
    return { ok: true, message: "Teklif silindi.", redirectTo: "/teklifler" };
  });
}
