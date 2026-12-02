import Link from "next/link";
import { BarChart } from "@/components/bar-chart";
import { Badge, Card, LifeBadge, LinkButton, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { failureRatePct } from "@/lib/cost/calc-ref";
import { depreciationPerHour, partLifeStatus, wearCostPerHour } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { formatHours, formatMoney, formatNumber, formatPct } from "@/lib/format";
import { dueText, maintenanceStatus } from "@/lib/maintenance";
import { getSettings } from "@/lib/settings";
import { monthlySum, startOfMonth } from "@/lib/stats";
import { isLowStock, lowStockThreshold } from "@/lib/stock";
import { SpoolSwatch, spoolTitle } from "./filament/spool-swatch";

const MONTHS = 12;

export default async function DashboardPage() {
  const now = new Date();
  const from = startOfMonth(now, MONTHS - 1);
  const [settings, printers, spools, jobs, sales, jobGroups, saleSum, openQuotes] = await Promise.all([
    getSettings(),
    prisma.printer.findMany({
      where: { archived: false },
      orderBy: { id: "asc" },
      include: { parts: { where: { active: true }, include: { partType: true } }, maintenance: { where: { active: true } } },
    }),
    prisma.spool.findMany({ where: { archived: false }, orderBy: { remainingG: "asc" } }),
    prisma.printJob.findMany({ where: { startedAt: { gte: from } }, select: { startedAt: true, durationSec: true, status: true, costTotal: true } }),
    prisma.sale.findMany({ where: { soldAt: { gte: from } }, select: { soldAt: true, revenue: true, vatAmount: true, profit: true } }),
    prisma.printJob.groupBy({ by: ["status"], _count: true, _sum: { durationSec: true } }),
    prisma.sale.aggregate({ _sum: { revenue: true, vatAmount: true, profit: true }, _count: true }),
    prisma.quote.count({ where: { status: { in: ["DRAFT", "SENT"] } } }),
  ]);
  const cur = settings.currency;
  const money = (v: number) => formatMoney(v, cur);

  const lowSpools = spools.filter((s) => isLowStock(s.remainingG, lowStockThreshold(s.lowStockG, settings.lowStockThresholdG)));
  const stockG = spools.reduce((a, s) => a + Math.max(0, s.remainingG), 0);

  const partWarnings = printers.flatMap((printer) =>
    printer.parts
      .map((part) => ({ printer, part, status: partLifeStatus(part, printer.totalHours, settings.partWarnPct) }))
      .filter((x) => x.status.level === "warn" || x.status.level === "over"),
  );
  const maint = printers
    .flatMap((printer) => printer.maintenance.map((task) => ({ printer, task, s: maintenanceStatus(task, printer.totalHours, now, printer.createdAt) })))
    .filter((x) => x.s.level !== "ok")
    .sort((a, b) => (a.s.level === b.s.level ? 0 : a.s.level === "overdue" ? -1 : 1));

  const g = (st: string) => jobGroups.find((x) => x.status === st);
  const success = g("SUCCESS")?._count ?? 0;
  const failed = g("FAILED")?._count ?? 0;
  const rate = failureRatePct(success, failed);
  const totalPrintH = jobGroups.reduce((a, x) => a + (x._sum.durationSec ?? 0), 0) / 3600;
  const netRevenue = (saleSum._sum.revenue ?? 0) - (saleSum._sum.vatAmount ?? 0);
  const profit = saleSum._sum.profit ?? 0;

  const monthStart = startOfMonth(now);
  const thisMonthSales = sales.filter((s) => s.soldAt >= monthStart);
  const thisMonthProfit = thisMonthSales.reduce((a, s) => a + s.profit, 0);
  const thisMonthH = jobs.filter((j) => j.startedAt >= monthStart).reduce((a, j) => a + j.durationSec, 0) / 3600;

  const hoursSeries = monthlySum(jobs, (j) => j.startedAt, (j) => j.durationSec / 3600, MONTHS, now);
  const revenueSeries = monthlySum(sales, (s) => s.soldAt, (s) => s.revenue - s.vatAmount, MONTHS, now);
  const profitSeries = monthlySum(sales, (s) => s.soldAt, (s) => s.profit, MONTHS, now);
  const failedSeries = monthlySum(jobs.filter((j) => j.status === "FAILED"), (j) => j.startedAt, () => 1, MONTHS, now);
  const hasData = jobs.length > 0 || sales.length > 0;

  return (
    <>
      <PageHeader
        title="Pano"
        actions={
          <>
            <LinkButton href="/baskilar/yeni" variant="secondary">
              Baskı kaydet
            </LinkButton>
            <LinkButton href="/hesapla">Hesapla</LinkButton>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat label="Net kâr (toplam)" value={money(profit)} hint={`Bu ay ${money(thisMonthProfit)}`} />
        </Card>
        <Card>
          <Stat
            label="Satış (KDV hariç)"
            value={money(netRevenue)}
            hint={`${saleSum._count} satış${netRevenue > 0 ? ` · marj ${formatPct((profit / netRevenue) * 100, 1)}` : ""}`}
          />
        </Card>
        <Card>
          <Stat label="Baskı süresi (kayıtlı)" value={formatHours(totalPrintH)} hint={`Bu ay ${formatHours(thisMonthH)}`} />
        </Card>
        <Card>
          <Stat label="Başarısızlık oranı" value={rate == null ? "-" : formatPct(rate, 1)} hint={`${failed} / ${success + failed} baskı`} />
        </Card>
        {printers.map((p) => (
          <Card key={p.id}>
            <Stat
              label={`${p.name} toplam saat`}
              value={formatHours(p.totalHours)}
              hint={`Yıpranma ${money(wearCostPerHour(p.parts))}/sa · Amortisman ${money(depreciationPerHour(p))}/sa`}
            />
          </Card>
        ))}
        <Card>
          <Stat label="Filament stoğu" value={`${formatNumber(stockG / 1000, 2)} kg`} hint={`${spools.length} makara · ${lowSpools.length} azalan`} />
        </Card>
        <Card>
          <Stat
            label="Açık teklif"
            value={<Link href="/teklifler?durum=SENT" className="hover:underline">{openQuotes}</Link>}
            hint="taslak veya gönderildi"
          />
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Bakım" className="lg:col-span-1">
          {maint.length === 0 ? (
            <p className="text-sm text-gray-600">Yaklaşan veya geciken bakım yok.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {maint.map(({ printer, task, s }) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <Link href={`/yazici/${printer.id}/bakim`} className="text-sm font-medium hover:underline">
                      {task.name}
                    </Link>
                    <p className="text-xs text-gray-500">
                      {printer.name} · {dueText(s)}
                    </p>
                  </div>
                  <Badge color={s.level === "overdue" ? "red" : "amber"}>{s.level === "overdue" ? "Gecikti" : "Yaklaşıyor"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Parça uyarıları">
          {partWarnings.length === 0 ? (
            <p className="text-sm text-gray-600">Ömrünün {formatPct(settings.partWarnPct)}&apos;ine gelen parça yok.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {partWarnings.map(({ printer, part, status }) => (
                <li key={part.id} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/yazici/${printer.id}`} className="text-sm font-medium hover:underline">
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

        <Card title="Stok uyarıları">
          {lowSpools.length === 0 ? (
            <p className="text-sm text-gray-600">Stoğu azalan makara yok.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {lowSpools.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2">
                  <SpoolSwatch color={s.colorHex} />
                  <Link href={`/filament/${s.id}`} className="flex-1 text-sm hover:underline">
                    {spoolTitle(s)}
                  </Link>
                  <span className="text-sm font-medium text-amber-800">{formatNumber(s.remainingG, 0)} g</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <h2 className="mb-2 mt-6 text-lg font-semibold">Son 12 ay</h2>
      {!hasData && <p className="mb-3 text-sm text-gray-600">Baskı ve satış kaydı girildikçe grafikler dolacak.</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarChart title="Baskı saati" unit="sa" data={hoursSeries.map(({ label, value }) => ({ label, value }))} />
        <BarChart title={`Satış, KDV hariç (${cur})`} unit={cur} data={revenueSeries.map(({ label, value }) => ({ label, value }))} />
        <BarChart title={`Net kâr (${cur})`} unit={cur} data={profitSeries.map(({ label, value }) => ({ label, value }))} />
        <BarChart title="Başarısız baskı sayısı" unit="adet" data={failedSeries.map(({ label, value }) => ({ label, value }))} />
      </div>
    </>
  );
}
