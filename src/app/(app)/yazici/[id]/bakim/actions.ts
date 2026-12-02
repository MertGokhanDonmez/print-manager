"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { optNum, optText, parseForm, text, type FormState } from "@/lib/form";

const taskSchema = z.object({
  name: text(),
  description: optText(),
  intervalHours: optNum({ min: 1 }),
  intervalDays: optNum({ min: 1, int: true }),
});

function done(message: string): FormState {
  revalidatePath("/", "layout");
  return { ok: true, message };
}

export async function createTask(printerId: number, fd: FormData): Promise<FormState> {
  const p = parseForm(taskSchema, fd);
  if (!p.ok) return p.state;
  if (p.data.intervalHours == null && p.data.intervalDays == null) {
    return { ok: false, message: "Saat veya gün aralığından en az birini girin.", errors: { intervalHours: "Aralık gerekli" } };
  }
  const printer = await prisma.printer.findUniqueOrThrow({ where: { id: printerId } });
  // Yeni görev şu an yapılmış sayılır
  await prisma.maintenanceTask.create({ data: { ...p.data, printerId, lastDoneAt: new Date(), lastDoneAtHours: printer.totalHours } });
  return done("Görev eklendi.");
}

export async function updateTask(taskId: number, fd: FormData): Promise<FormState> {
  const p = parseForm(taskSchema.extend({ active: z.preprocess((v) => v === "on", z.boolean()) }), fd);
  if (!p.ok) return p.state;
  if (p.data.intervalHours == null && p.data.intervalDays == null) {
    return { ok: false, message: "Saat veya gün aralığından en az birini girin.", errors: { intervalHours: "Aralık gerekli" } };
  }
  await prisma.maintenanceTask.update({ where: { id: taskId }, data: p.data });
  return done("Kaydedildi.");
}

export async function markTaskDone(taskId: number, fd: FormData): Promise<FormState> {
  const note = optText().parse(fd.get("note"));
  const task = await prisma.maintenanceTask.findUniqueOrThrow({ where: { id: taskId }, include: { printer: true } });
  const hours = task.printer.totalHours;
  const now = new Date();
  await prisma.$transaction([
    prisma.maintenanceLog.create({ data: { taskId, doneAt: now, doneAtHours: hours, note } }),
    prisma.maintenanceTask.update({ where: { id: taskId }, data: { lastDoneAt: now, lastDoneAtHours: hours } }),
  ]);
  return done("Yapıldı olarak işaretlendi.");
}

export async function deleteTask(taskId: number): Promise<FormState> {
  await prisma.maintenanceTask.delete({ where: { id: taskId } });
  return done("Görev silindi.");
}
