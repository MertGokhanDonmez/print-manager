"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { bool, num, parseForm, type FormState } from "@/lib/form";
import { ROUNDING_MODES } from "@/lib/types";

const settingsSchema = z.object({
  currency: z
    .string({ required_error: "Zorunlu alan" })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "3 harfli para birimi kodu girin (ör. CZK)"),
  electricityTariff: num({ min: 0 }),
  laborHourlyRate: num({ min: 0 }),
  defaultPrepMin: num({ min: 0 }),
  defaultPostMin: num({ min: 0 }),
  wastePct: num({ min: 0, max: 100 }),
  failureRiskPct: num({ min: 0, max: 100 }),
  failureRiskAuto: bool(),
  multiplierMin: num({ min: 1 }),
  multiplierNormal: num({ min: 1 }),
  multiplierPremium: num({ min: 1 }),
  roundingMode: z.enum(ROUNDING_MODES, { errorMap: () => ({ message: "Seçim yapın" }) }),
  vatEnabled: bool(),
  vatPct: num({ min: 0, max: 100 }),
  defaultPackaging: num({ min: 0 }),
  defaultShipping: num({ min: 0 }),
  lowStockThresholdG: num({ min: 0 }),
  partWarnPct: num({ min: 1, max: 100 }),
  defaultEmptySpoolG: num({ min: 0 }),
});

export async function saveSettings(fd: FormData): Promise<FormState> {
  const parsed = parseForm(settingsSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;

  if (!(data.multiplierMin <= data.multiplierNormal && data.multiplierNormal <= data.multiplierPremium)) {
    return {
      ok: false,
      message: "Çarpanlar minimum ≤ normal ≤ premium olmalı.",
      errors: { multiplierNormal: "Minimum ile premium arasında olmalı" },
    };
  }

  await prisma.settings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Ayarlar kaydedildi." };
}

const platformSchema = z.object({
  name: z.string({ required_error: "Zorunlu alan" }).trim().min(1, "Zorunlu alan").max(100),
  commissionPct: num({ min: 0, max: 100 }),
  commissionFixed: num({ min: 0 }),
  active: bool(),
});

async function savePlatform(id: number | null, fd: FormData): Promise<FormState> {
  const parsed = parseForm(platformSchema, fd);
  if (!parsed.ok) return parsed.state;
  const clash = await prisma.salesPlatform.findFirst({ where: { name: parsed.data.name, NOT: id ? { id } : undefined } });
  if (clash) return { ok: false, message: "Bu isimde platform var.", errors: { name: "Bu isim kullanılıyor" } };
  if (id == null) await prisma.salesPlatform.create({ data: parsed.data });
  else await prisma.salesPlatform.update({ where: { id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { ok: true, message: id == null ? "Platform eklendi." : "Kaydedildi." };
}

export async function createPlatform(fd: FormData): Promise<FormState> {
  return savePlatform(null, fd);
}

export async function updatePlatform(id: number, fd: FormData): Promise<FormState> {
  return savePlatform(id, fd);
}

export async function deletePlatform(id: number): Promise<FormState> {
  const [quotes, sales] = await Promise.all([
    prisma.quote.count({ where: { platformId: id } }),
    prisma.sale.count({ where: { platformId: id } }),
  ]);
  if (quotes + sales > 0) return { ok: false, message: "Teklif veya satışta kullanılıyor. Silmek yerine pasif yapın." };
  await prisma.salesPlatform.delete({ where: { id } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Silindi." };
}
