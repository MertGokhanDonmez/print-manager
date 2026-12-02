"use server";

import { revalidatePath } from "next/cache";
import { UserError } from "@/lib/errors";
import type { FormState } from "@/lib/form";
import { createPrintJob, deletePrintJob } from "@/lib/services/jobs";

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

export async function saveJob(input: unknown): Promise<FormState> {
  return run(async () => {
    const id = await createPrintJob(input);
    return { ok: true, message: "Baskı kaydedildi.", redirectTo: `/baskilar/${id}` };
  });
}

export async function removeJob(id: number): Promise<FormState> {
  return run(async () => {
    await deletePrintJob(id);
    return { ok: true, message: "Baskı silindi, stok ve yazıcı saati geri alındı.", redirectTo: "/baskilar" };
  });
}
