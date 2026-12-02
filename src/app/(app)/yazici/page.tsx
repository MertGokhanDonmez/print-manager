import Link from "next/link";
import { Badge, Card, LinkButton, PageHeader, Stat } from "@/components/ui";
import { electricityCost } from "@/lib/cost/electricity";
import { depreciationPerHour, partLifeStatus, wearCostPerHour } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { formatHours, formatMoney } from "@/lib/format";
import { maintenanceStatus } from "@/lib/maintenance";
import { getSettings } from "@/lib/settings";

export default async function PrintersPage() {
  const [settings, printers] = await Promise.all([
    getSettings(),
    prisma.printer.findMany({
      where: { archived: false },
      orderBy: { id: "asc" },
      include: { parts: { where: { active: true } }, maintenance: { where: { active: true } } },
    }),
  ]);
  const money = (v: number) => formatMoney(v, settings.currency);

  return (
    <>
      <PageHeader
        title="Yazıcılar"
        actions={
          <>
            <LinkButton href="/yazici/parca-turleri" variant="secondary">
              Parça türleri
            </LinkButton>
            <LinkButton href="/yazici/yeni">Yazıcı ekle</LinkButton>
          </>
        }
      />

      {printers.length === 0 && (
        <Card>
          <p className="text-sm text-gray-600">Henüz yazıcı yok.</p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {printers.map((p) => {
          const warnCount = p.parts.filter((part) => {
            const level = partLifeStatus(part, p.totalHours, settings.partWarnPct).level;
            return level === "warn" || level === "over";
          }).length;
          const now = new Date();
          const mLevels = p.maintenance.map((t) => maintenanceStatus(t, p.totalHours, now, p.createdAt).level);
          const mOverdue = mLevels.filter((l) => l === "overdue").length;
          const mSoon = mLevels.filter((l) => l === "soon").length;
          const perHour =
            wearCostPerHour(p.parts) + depreciationPerHour(p) + electricityCost(p.powerW, 1, settings.electricityTariff);
          return (
            <Card
              key={p.id}
              title={
                <Link href={`/yazici/${p.id}`} className="hover:underline">
                  {p.name}
                </Link>
              }
              actions={warnCount > 0 ? <Badge color="amber">{warnCount} parça uyarısı</Badge> : undefined}
            >
              <p className="mb-3 text-sm text-gray-500">{p.model}</p>
              <div className="grid grid-cols-2 gap-4">
                <Stat label="Toplam baskı saati" value={formatHours(p.totalHours)} />
                <Stat
                  label="Makine maliyeti / saat"
                  value={money(perHour)}
                  hint="Yıpranma + amortisman + elektrik"
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                <span className="text-sm text-gray-600">Bakım:</span>
                {mOverdue > 0 ? (
                  <Badge color="red">{mOverdue} gecikti</Badge>
                ) : mSoon > 0 ? (
                  <Badge color="amber">{mSoon} yaklaşıyor</Badge>
                ) : (
                  <Badge color="green">Sorun yok</Badge>
                )}
                <Link href={`/yazici/${p.id}/bakim`} className="ml-auto text-sm font-medium text-blue-700 hover:underline">
                  Bakım planı →
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
