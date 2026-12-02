"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { num, optDate, optNum, optText, parseForm, text, type FormState } from "@/lib/form";
import {
  adjustSpool as adjustSpoolService,
  createSpool as createSpoolService,
  deleteSpool as deleteSpoolService,
  weighSpool as weighSpoolService,
} from "@/lib/services/spools";
import { getSettings } from "@/lib/settings";
import { defaultDensity } from "@/lib/types";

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

const spoolSchema = z.object({
  brand: text(),
  material: text().transform((s) => s.toUpperCase()),
  colorName: text(),
  colorHex: z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null),
    z.string().regex(/^#[0-9a-fA-F]{6}$/, "Geçersiz renk").nullable(),
  ),
  price: num({ min: 0 }),
  initialG: num({ min: 1 }),
  emptySpoolG: optNum({ min: 0 }),
  densityGcm3: optNum({ min: 0.5, max: 3 }),
  diameterMm: optNum({ min: 1, max: 3 }),
  purchaseDate: optDate(),
  lowStockG: optNum({ min: 0 }),
  notes: optText(),
});

async function withDefaults(data: z.infer<typeof spoolSchema>) {
  const settings = await getSettings();
  return {
    ...data,
    emptySpoolG: data.emptySpoolG ?? settings.defaultEmptySpoolG,
    densityGcm3: data.densityGcm3 ?? defaultDensity(data.material),
    diameterMm: data.diameterMm ?? 1.75,
  };
}

export async function createSpool(fd: FormData): Promise<FormState> {
  const parsed = parseForm(spoolSchema.extend({ remainingG: optNum({ min: 0 }) }), fd);
  if (!parsed.ok) return parsed.state;
  const { remainingG, ...data } = parsed.data;
  return run(async () => {
    const spool = await createSpoolService({ ...(await withDefaults(data)), remainingG: remainingG ?? data.initialG });
    return { ok: true, message: "Makara eklendi.", redirectTo: `/filament/${spool.id}` };
  });
}

export async function updateSpool(spoolId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(spoolSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  return run(async () => {
    await prisma.spool.update({ where: { id: spoolId }, data: await withDefaults(data) });
    return { ok: true, message: "Makara kaydedildi." };
  });
}

const weighSchema = z.object({ scaleG: num({ min: 0 }), note: optText() });

export async function weighSpool(spoolId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(weighSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  return run(async () => {
    const { newRemaining } = await weighSpoolService(spoolId, data.scaleG, data.note);
    return { ok: true, message: `Kalan ${Math.round(newRemaining)} g olarak güncellendi.` };
  });
}

const adjustSchema = z.object({ deltaG: num(), note: optText() });

export async function adjustSpool(spoolId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(adjustSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  return run(async () => {
    await adjustSpoolService(spoolId, data.deltaG, data.note);
    return { ok: true, message: "Stok düzeltildi." };
  });
}

export async function setSpoolArchived(spoolId: number, archived: boolean): Promise<FormState> {
  return run(async () => {
    await prisma.spool.update({ where: { id: spoolId }, data: { archived } });
    return { ok: true, message: archived ? "Arşivlendi." : "Arşivden çıkarıldı." };
  });
}

export async function deleteSpool(spoolId: number): Promise<FormState> {
  return run(async () => {
    await deleteSpoolService(spoolId);
    return { ok: true, message: "Makara silindi.", redirectTo: "/filament" };
  });
}
