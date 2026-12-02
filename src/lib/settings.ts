import { prisma } from "./db";

/** Tekil ayar kaydını getirir, yoksa varsayılanlarla oluşturur. */
export async function getSettings() {
  return prisma.settings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

export type AppSettings = Awaited<ReturnType<typeof getSettings>>;
