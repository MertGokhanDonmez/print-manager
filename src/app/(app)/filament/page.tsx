import Link from "next/link";
import { Alert, Badge, Card, LinkButton, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { pricePerGram } from "@/lib/cost/filament";
import { prisma } from "@/lib/db";
import { formatMoney, formatNumber, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { isLowStock, lowStockThreshold, remainingPct } from "@/lib/stock";
import { SpoolSwatch, spoolTitle } from "./spool-swatch";

export default async function FilamentPage({ searchParams }: { searchParams: Promise<{ arsiv?: string }> }) {
  const { arsiv } = await searchParams;
  const showArchived = arsiv === "1";

  const [settings, spools] = await Promise.all([
    getSettings(),
    prisma.spool.findMany({
      where: { archived: showArchived },
      orderBy: [{ material: "asc" }, { brand: "asc" }, { colorName: "asc" }],
    }),
  ]);
  const cur = settings.currency;

  const rows = spools.map((s) => {
    const threshold = lowStockThreshold(s.lowStockG, settings.lowStockThresholdG);
    const perGram = pricePerGram(s.price, s.initialG);
    return {
      s,
      low: isLowStock(s.remainingG, threshold),
      pct: remainingPct(s.remainingG, s.initialG),
      perKg: perGram * 1000,
      value: Math.max(0, s.remainingG) * perGram,
    };
  });
  const lowCount = rows.filter((r) => r.low).length;
  const totalKg = rows.reduce((sum, r) => sum + Math.max(0, r.s.remainingG), 0) / 1000;
  const totalValue = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <>
      <PageHeader
        title={showArchived ? "Arşivlenmiş makaralar" : "Filament stoğu"}
        actions={
          <>
            <LinkButton href={showArchived ? "/filament" : "/filament?arsiv=1"} variant="secondary">
              {showArchived ? "Aktif makaralar" : "Arşiv"}
            </LinkButton>
            <LinkButton href="/filament/yeni">Makara ekle</LinkButton>
          </>
        }
      />

      {!showArchived && (
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-3">
          <Card>
            <Stat label="Makara" value={rows.length} />
          </Card>
          <Card>
            <Stat label="Toplam kalan" value={`${formatNumber(totalKg, 2)} kg`} />
          </Card>
          <Card>
            <Stat label="Stok değeri" value={formatMoney(totalValue, cur)} />
          </Card>
        </div>
      )}

      {!showArchived && lowCount > 0 && (
        <div className="mb-4">
          <Alert>{lowCount} makarada stok az.</Alert>
        </div>
      )}

      {rows.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-600">{showArchived ? "Arşivde makara yok." : "Henüz makara yok."}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rows.map(({ s, low, pct, perKg }) => (
            <Card key={s.id}>
              <div className="flex items-start gap-3">
                <SpoolSwatch color={s.colorHex} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/filament/${s.id}`} className="font-medium hover:underline">
                      {spoolTitle(s)}
                    </Link>
                    {low && <Badge color="amber">Stok az</Badge>}
                  </div>
                  <p className="text-xs text-gray-500">
                    {formatMoney(perKg, cur)}/kg · {formatMoney(s.price, cur)} / {formatNumber(s.initialG, 0)} g
                  </p>
                  <div className="mt-2">
                    <ProgressBar pct={pct} level={low ? "warn" : "ok"} />
                    <p className="mt-1 text-xs text-gray-600">
                      {formatNumber(s.remainingG, 0)} g kaldı ({formatPct(pct)})
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
