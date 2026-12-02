import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// src/lib/maintenance.ts ile aynı liste (seed Docker'da da çalışsın diye bağımsız tutuldu)
const DEFAULT_MAINTENANCE_TASKS = [
  { name: "Plaka temizliği (bulaşık deterjanı ile yıkama)", description: "IPA günlük; deterjanla yıkama yapışma azalınca.", intervalHours: 50, intervalDays: null },
  { name: "Nozzle silecek ve atık alanı temizliği", description: "Silicinin ve atık kanalının temizlenmesi.", intervalHours: 100, intervalDays: null },
  { name: "Kayış gerginliği kontrolü", description: "X ve Y kayışları.", intervalHours: 200, intervalDays: 60 },
  { name: "Z vida milleri temizlik ve yağlama", description: "Eski yağı silip ince kat yağ.", intervalHours: 300, intervalDays: 90 },
  { name: "Y ve X ray temizliği ve yağlama", description: "Raylar ve rulmanlar.", intervalHours: 300, intervalDays: 90 },
  { name: "Fan ve soğutucu toz temizliği", description: "Hotend fanı, parça soğutma fanı, soğutucu kanatçıklar.", intervalHours: 500, intervalDays: null },
];

const PART_TYPES = [
  { name: "Nozzle 0.4", category: "NOZZLE", defaultPrice: 250, expectedLifeHours: 500, flatCostPerHour: null },
  { name: "PEI plaka", category: "PLATE", defaultPrice: 800, expectedLifeHours: 1000, flatCostPerHour: null },
  { name: "Hotend komple", category: "HOTEND", defaultPrice: 800, expectedLifeHours: 1500, flatCostPerHour: null },
  { name: "Kayışlar, fanlar, diğer", category: "OTHER", defaultPrice: 0, expectedLifeHours: null, flatCostPerHour: 0.3 },
];

async function main() {
  await prisma.settings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  if ((await prisma.partType.count()) === 0) {
    await prisma.partType.createMany({ data: PART_TYPES });
  }

  if ((await prisma.salesPlatform.count()) === 0) {
    await prisma.salesPlatform.create({ data: { name: "Doğrudan satış", commissionPct: 0, commissionFixed: 0 } });
  }

  if ((await prisma.printer.count()) === 0) {
    const types = await prisma.partType.findMany({ orderBy: { id: "asc" } });
    await prisma.printer.create({
      data: {
        name: "A1",
        model: "Bambu Lab A1",
        purchasePrice: 0, // kullanıcı girecek
        expectedLifeHours: 5000,
        totalHours: 150,
        powerW: 100,
        parts: {
          // Varsayım: orijinal parçalar 0. saatte takılı
          create: types.map((t) => ({
            partTypeId: t.id,
            price: t.defaultPrice,
            expectedLifeHours: t.expectedLifeHours,
            flatCostPerHour: t.flatCostPerHour,
            installedAtHours: 0,
          })),
        },
      },
    });
  }

  // Bakım görevi olmayan yazıcılara varsayılan görevler (o anda yapılmış sayılır)
  const printers = await prisma.printer.findMany({ where: { maintenance: { none: {} } } });
  for (const p of printers) {
    await prisma.maintenanceTask.createMany({
      data: DEFAULT_MAINTENANCE_TASKS.map((t) => ({ ...t, printerId: p.id, lastDoneAt: new Date(), lastDoneAtHours: p.totalHours })),
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
