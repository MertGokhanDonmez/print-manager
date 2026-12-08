import Link from "next/link";
import { Badge, Card, LinkButton, PageHeader, Stat, UtkuBadge } from "@/components/ui";
import { failureRatePct } from "@/lib/cost/calc-ref";
import { prisma } from "@/lib/db";
import { formatDate, formatHours, formatMoney, formatNumber, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { JOB_STATUSES, jobStatusColor, jobStatusLabel } from "@/lib/types";

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const { durum } = await searchParams;
  const status = JOB_STATUSES.find((s) => s === durum);
  const [settings, jobs, groups] = await Promise.all([
    getSettings(),
    prisma.printJob.findMany({
      where: status ? { status } : {},
      orderBy: [{ startedAt: "desc" }, { id: "desc" }],
      take: 300,
      include: { printer: { select: { name: true } }, filaments: { select: { grams: true } } },
    }),
    prisma.printJob.groupBy({ by: ["status"], _count: true, _sum: { durationSec: true, costTotal: true } }),
  ]);
  const money = (v: number) => formatMoney(v, settings.currency);
  const g = (s: string) => groups.find((x) => x.status === s);
  const success = g("SUCCESS")?._count ?? 0;
  const failed = g("FAILED")?._count ?? 0;
  const totalSec = groups.reduce((a, x) => a + (x._sum.durationSec ?? 0), 0);
  const totalCost = groups.reduce((a, x) => a + (x._sum.costTotal ?? 0), 0);
  const failedCost = g("FAILED")?._sum.costTotal ?? 0;
  const rate = failureRatePct(success, failed);

  const filters = [{ key: "", label: "Tümü" }, ...JOB_STATUSES.map((s) => ({ key: s, label: jobStatusLabel(s) }))];

  return (
    <>
      <PageHeader title="Baskılar" actions={<LinkButton href="/baskilar/yeni">Baskı kaydet</LinkButton>} />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat label="Toplam baskı süresi" value={formatHours(totalSec / 3600)} hint={`${success + failed + (g("CANCELLED")?._count ?? 0)} kayıt`} />
        </Card>
        <Card>
          <Stat label="Başarısızlık oranı" value={rate == null ? "-" : formatPct(rate, 1)} hint={`${failed} başarısız / ${success + failed}`} />
        </Card>
        <Card>
          <Stat label="Makine maliyeti" value={money(totalCost)} hint="filament, elektrik, yıpranma, amortisman" />
        </Card>
        <Card>
          <Stat label="Başarısız baskı kaybı" value={money(failedCost)} />
        </Card>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.key}
            href={f.key ? `/baskilar?durum=${f.key}` : "/baskilar"}
            className={`rounded-full px-3 py-1 text-sm ${
              (status ?? "") === f.key ? "bg-blue-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <Card>
        {jobs.length === 0 ? (
          <p className="text-sm text-gray-600">Kayıt yok.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {jobs.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link href={`/baskilar/${j.id}`} className="font-medium hover:underline">
                    {j.name}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {formatDate(j.startedAt)} · {j.printer.name} · {formatHours(j.durationSec / 3600)} ·{" "}
                    {formatNumber(
                      j.filaments.reduce((a, f) => a + f.grams, 0),
                      1,
                    )}{" "}
                    g · {j.piecesProduced} adet
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {j.forUtku && <UtkuBadge />}
                  <Badge color={jobStatusColor(j.status)}>{jobStatusLabel(j.status)}</Badge>
                  <span className="font-medium tabular-nums">{money(j.costTotal)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
