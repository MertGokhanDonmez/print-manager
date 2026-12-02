import Link from "next/link";
import { Card, LifeBadge, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { depreciationPerHour, partLifeStatus, wearCostPerHour } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { formatHours, formatMoney, formatNumber, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { isLowStock, lowStockThreshold } from "@/lib/stock";
import { SpoolSwatch, spoolTitle } from "./filament/spool-swatch";

export default async function DashboardPage() {
  const [settings, printers, spools] = await Promise.all([
    getSettings(),
    prisma.printer.findMany({
      where: { archived: false },
      orderBy: { id: "asc" },
      include: { parts: { where: { active: true }, include: { partType: true } } },
    }),
    prisma.spool.findMany({ where: { archived: false }, orderBy: { remainingG: "asc" } }),
  ]);

  const lowSpools = spools.filter((s) =>
    isLowStock(s.remainingG, lowStockThreshold(s.lowStockG, settings.lowStockThresholdG)),
  );

  const warnings = printers.flatMap((printer) =>
    printer.parts
      .map((part) => ({ printer, part, status: partLifeStatus(part, printer.totalHours, settings.partWarnPct) }))
      .filter((x) => x.status.level === "warn" || x.status.level === "over"),
  );

  return (
    <>
      <PageHeader title="Pano" subtitle="Grafikler, stok ve bakım kartları sonraki aşamalarda eklenecek." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {printers.map((p) => (
          <Card key={p.id}>
            <Stat
              label={`${p.name} toplam baskı saati`}
              value={formatHours(p.totalHours)}
              hint={`Yıpranma ${formatMoney(wearCostPerHour(p.parts), settings.currency)}/sa · Amortisman ${formatMoney(
                depreciationPerHour(p),
                settings.currency,
              )}/sa`}
            />
          </Card>
        ))}
      </div>

      <Card title="Parça uyarıları" className="mt-4">
        {warnings.length === 0 ? (
          <p className="text-sm text-gray-600">
            Ömrünün {formatPct(settings.partWarnPct)}&apos;ine gelen parça yok.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {warnings.map(({ printer, part, status }) => (
              <li key={part.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/yazici/${printer.id}`} className="font-medium hover:underline">
                    {printer.name}: {part.partType.name}
                  </Link>
                  <LifeBadge level={status.level} />
                </div>
                <div className="mt-2">
                  <ProgressBar pct={status.usedPct ?? 0} level={status.level} />
                  <p className="mt-1 text-xs text-gray-600">
                    {formatHours(status.usedHours)} kullanıldı · Kalan {formatPct(status.remainingPct ?? 0)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Stok uyarıları" className="mt-4">
        {lowSpools.length === 0 ? (
          <p className="text-sm text-gray-600">Stoğu azalan makara yok.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {lowSpools.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2">
                <SpoolSwatch color={s.colorHex} />
                <Link href={`/filament/${s.id}`} className="flex-1 hover:underline">
                  {spoolTitle(s)}
                </Link>
                <span className="text-sm font-medium text-amber-800">{formatNumber(s.remainingG, 0)} g</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
