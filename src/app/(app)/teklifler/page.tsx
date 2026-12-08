import Link from "next/link";
import { Badge, Card, LinkButton, PageHeader, UtkuBadge } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { QUOTE_STATUSES, quoteStatusColor, quoteStatusLabel } from "@/lib/types";

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  const { durum } = await searchParams;
  const status = QUOTE_STATUSES.find((s) => s === durum);
  const [settings, quotes] = await Promise.all([
    getSettings(),
    prisma.quote.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  const money = (v: number) => formatMoney(v, settings.currency);

  const filters = [{ key: "", label: "Tümü" }, ...QUOTE_STATUSES.map((s) => ({ key: s, label: quoteStatusLabel(s) }))];

  return (
    <>
      <PageHeader title="Teklifler" actions={<LinkButton href="/hesapla">Yeni hesap</LinkButton>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.key}
            href={f.key ? `/teklifler?durum=${f.key}` : "/teklifler"}
            className={`rounded-full px-3 py-1 text-sm ${
              (status ?? "") === f.key ? "bg-blue-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {quotes.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-600">Teklif yok. Hesapla sayfasından bir hesap yapıp kaydedin.</p>
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-gray-100">
            {quotes.map((q) => {
              const unit = q.unitPrice ?? 0;
              return (
                <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/teklifler/${q.id}`} className="font-medium hover:underline">
                      {q.name}
                    </Link>
                    <p className="text-xs text-gray-500">
                      {formatDate(q.createdAt)}
                      {q.customer && ` · ${q.customer}`} · {formatNumber(q.quantity, 0)} adet · birim maliyet {money(q.unitCost)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {q.forUtku && <UtkuBadge />}
                    {q.isEstimate && <Badge color="amber">Tahmin</Badge>}
                    <Badge color={quoteStatusColor(q.status)}>{quoteStatusLabel(q.status)}</Badge>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{money(unit)}</p>
                      <p className="text-xs text-gray-500 tabular-nums">toplam {money(unit * q.quantity)}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
