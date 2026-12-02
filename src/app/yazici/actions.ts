"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { bool, num, optDate, optNum, optText, parseForm, text, type FormState } from "@/lib/form";
import { applyAverageLife as applyAverageLifeService, replacePart as replacePartService } from "@/lib/services/parts";
import { createPrinter as createPrinterService } from "@/lib/services/printers";
import { PART_CATEGORIES } from "@/lib/types";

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

const LIFE_OR_FLAT = "Ömür saati veya sabit saatlik maliyetten biri gerekli";

// ---------- Yazıcı ----------

const printerSchema = z.object({
  name: text(),
  model: text(),
  purchasePrice: num({ min: 0 }),
  purchaseDate: optDate(),
  expectedLifeHours: num({ min: 1 }),
  totalHours: num({ min: 0 }),
  powerW: num({ min: 0 }),
});

export async function createPrinter(fd: FormData): Promise<FormState> {
  const parsed = parseForm(printerSchema.extend({ addDefaultParts: bool() }), fd);
  if (!parsed.ok) return parsed.state;
  const { addDefaultParts, ...data } = parsed.data;
  return run(async () => {
    const printer = await createPrinterService(data, addDefaultParts);
    return { ok: true, message: "Yazıcı eklendi.", redirectTo: `/yazici/${printer.id}` };
  });
}

export async function updatePrinter(printerId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(printerSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  return run(async () => {
    await prisma.printer.update({ where: { id: printerId }, data });
    return { ok: true, message: "Yazıcı bilgileri kaydedildi." };
  });
}

// ---------- Parça ----------

const addPartSchema = z.object({
  partTypeId: num({ int: true, min: 1 }),
  price: optNum({ min: 0 }),
  expectedLifeHours: optNum({ min: 1 }),
  flatCostPerHour: optNum({ min: 0 }),
  installedAtHours: num({ min: 0 }),
  installedAt: optDate(),
  notes: optText(),
});

export async function addPart(printerId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(addPartSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  return run(async () => {
    const type = await prisma.partType.findUnique({ where: { id: data.partTypeId } });
    if (!type) throw new UserError("Parça türü bulunamadı.");
    // Ömür ve sabit tutar ikisi de boşsa türün varsayılanları kullanılır
    const useTypeDefaults = data.expectedLifeHours == null && data.flatCostPerHour == null;
    await prisma.part.create({
      data: {
        printerId,
        partTypeId: type.id,
        price: data.price ?? type.defaultPrice,
        expectedLifeHours: useTypeDefaults ? type.expectedLifeHours : data.expectedLifeHours,
        flatCostPerHour: useTypeDefaults ? type.flatCostPerHour : data.flatCostPerHour,
        installedAtHours: data.installedAtHours,
        installedAt: data.installedAt ?? new Date(),
        notes: data.notes,
      },
    });
    return { ok: true, message: "Parça eklendi." };
  });
}

const editPartSchema = z.object({
  price: num({ min: 0 }),
  expectedLifeHours: optNum({ min: 1 }),
  flatCostPerHour: optNum({ min: 0 }),
  installedAtHours: num({ min: 0 }),
  notes: optText(),
});

export async function updatePart(partId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(editPartSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  if (data.expectedLifeHours == null && data.flatCostPerHour == null) {
    return { ok: false, message: LIFE_OR_FLAT, errors: { expectedLifeHours: LIFE_OR_FLAT } };
  }
  return run(async () => {
    await prisma.part.update({ where: { id: partId }, data });
    return { ok: true, message: "Parça kaydedildi." };
  });
}

const replacePartSchema = z.object({
  replacedAtHours: num({ min: 0 }),
  replacedAt: optDate(),
  newPrice: optNum({ min: 0 }),
  notes: optText(),
});

export async function replacePart(partId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(replacePartSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  return run(async () => {
    await replacePartService(partId, { ...data, replacedAt: data.replacedAt ?? new Date() });
    return { ok: true, message: "Parça değiştirildi." };
  });
}

export async function deletePart(partId: number): Promise<FormState> {
  return run(async () => {
    await prisma.part.delete({ where: { id: partId } });
    return { ok: true, message: "Parça silindi." };
  });
}

// ---------- Parça türü ----------

const partTypeSchema = z.object({
  name: text(),
  category: z.enum(PART_CATEGORIES, { errorMap: () => ({ message: "Kategori seçin" }) }),
  defaultPrice: num({ min: 0 }),
  expectedLifeHours: optNum({ min: 1 }),
  flatCostPerHour: optNum({ min: 0 }),
  useActualAverage: bool(),
});

function checkLifeOrFlat(data: { expectedLifeHours: number | null; flatCostPerHour: number | null }): FormState | null {
  if (data.expectedLifeHours == null && data.flatCostPerHour == null) {
    return { ok: false, message: LIFE_OR_FLAT, errors: { expectedLifeHours: LIFE_OR_FLAT } };
  }
  return null;
}

export async function createPartType(fd: FormData): Promise<FormState> {
  const parsed = parseForm(partTypeSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  const invalid = checkLifeOrFlat(data);
  if (invalid) return invalid;
  return run(async () => {
    await prisma.partType.create({ data });
    return { ok: true, message: "Parça türü eklendi." };
  });
}

export async function updatePartType(partTypeId: number, fd: FormData): Promise<FormState> {
  const parsed = parseForm(partTypeSchema, fd);
  if (!parsed.ok) return parsed.state;
  const data = parsed.data;
  const invalid = checkLifeOrFlat(data);
  if (invalid) return invalid;
  return run(async () => {
    await prisma.partType.update({ where: { id: partTypeId }, data });
    return { ok: true, message: "Parça türü kaydedildi." };
  });
}

export async function applyAverageLife(partTypeId: number): Promise<FormState> {
  return run(async () => {
    const avg = await applyAverageLifeService(partTypeId);
    return { ok: true, message: `Beklenen ömür ${avg} saat olarak güncellendi.` };
  });
}
