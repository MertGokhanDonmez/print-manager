import Link from "next/link";
import { Card, LinkButton, PageHeader, Stat } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatMoney, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function SalesPage() {
  const [settings, sales, sum] = await Promise.all([
    getSettings(),
    prisma.sale.findMany({
      orderBy: [{ soldAt: "desc" }, { id: "desc" }],
      take: 300,
      include: { platform: { select: { name: true } }, quote: { select: { name: true } }, printJob: { select: { name: true } } },
    }),
    prisma.sale.aggregate({ _sum: { revenue: true, profit: true, vatAmount: true, commission: true, quantity: true }, _count: true }),
  ]);
  const money = (v: number) => formatMoney(v, settings.currency);
  const revenue = sum._sum.revenue ?? 0;
  const net = revenue - (sum._sum.vatAmount ?? 0);
  const profit = sum._sum.profit ?? 0;

  return (
    <>
      <PageHeader title="Satışlar" actions={<LinkButton href="/satislar/yeni">Satış kaydet</LinkButton>} />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat label="Tahsilat" value={money(revenue)} hint={`${sum._count} satış · ${sum._sum.quantity ?? 0} adet`} />
        </Card>
        <Card>
          <Stat label="Net kâr" value={money(profit)} hint={net > 0 ? `Marj ${formatPct((profit / net) * 100, 1)}` : undefined} />
        </Card>
        <Card>
          <Stat label="Komisyon" value={money(sum._sum.commission ?? 0)} />
        </Card>
        <Card>
          <Stat label="KDV" value={money(sum._sum.vatAmount ?? 0)} />
        </Card>
      </div>
      <Card>
        {sales.length === 0 ? (
          <p className="text-sm text-gray-600">Satış yok. Teklif veya baskı sayfasından &quot;Satış kaydet&quot; ile ekleyin.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {sales.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link href={`/satislar/${s.id}`} className="font-medium hover:underline">
                    {s.quote?.name ?? s.printJob?.name ?? `Satış #${s.id}`}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {formatDate(s.soldAt)} · {s.quantity} adet{s.platform && ` · ${s.platform.name}`}
                    {s.customer && ` · ${s.customer}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium tabular-nums">{money(s.revenue)}</p>
                  <p className={`text-xs tabular-nums ${s.profit < 0 ? "text-red-700" : "text-green-700"}`}>kâr {money(s.profit)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
