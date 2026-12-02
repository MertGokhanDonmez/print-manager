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
