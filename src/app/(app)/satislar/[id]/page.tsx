import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/form";
import { Card, PageHeader, Stat } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatMoney, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { removeSale } from "../actions";

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const saleId = Number(id);
  if (!Number.isInteger(saleId)) notFound();
  const [settings, s] = await Promise.all([
    getSettings(),
    prisma.sale.findUnique({
      where: { id: saleId },
      include: { platform: true, quote: { select: { id: true, name: true } }, printJob: { select: { id: true, name: true } } },
    }),
  ]);
  if (!s) notFound();
  const money = (v: number) => formatMoney(v, settings.currency);
  const net = s.revenue - s.vatAmount;

  const rows: [string, number][] = [
    [`${s.quantity} × ${money(s.unitPrice)}`, s.quantity * s.unitPrice],
    ["Müşteriden alınan kargo", s.shippingCharged],
    ["KDV", -s.vatAmount],
    [`Komisyon${s.platform ? ` (${s.platform.name})` : ""}`, -s.commission],
    ["Üretim maliyeti", -s.costBasis],
    ["Ödenen kargo", -s.shippingCost],
    ["Paketleme", -s.packagingCost],
  ];

  return (
    <>
      <PageHeader title={s.quote?.name ?? s.printJob?.name ?? `Satış #${s.id}`} subtitle={`${formatDate(s.soldAt)}${s.customer ? ` · ${s.customer}` : ""}`} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Card>
          <Stat label="Tahsilat" value={money(s.revenue)} />
        </Card>
        <Card>
          <Stat label="Net kâr" value={money(s.profit)} hint={net > 0 ? `Marj ${formatPct((s.profit / net) * 100, 1)}` : undefined} />
        </Card>
        <Card>
          <Stat label="Adet" value={s.quantity} />
        </Card>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Hesap">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              {rows.map(([label, v]) => (
                <tr key={label} className={v === 0 ? "text-gray-400" : ""}>
                  <td className="py-1.5">{label}</td>
                  <td className="py-1.5 text-right tabular-nums">{money(v)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Net kâr</td>
                <td className="py-2 text-right tabular-nums">{money(s.profit)}</td>
              </tr>
            </tbody>
          </table>
        </Card>
        <Card title="Bağlantılar">
          <ul className="space-y-1 text-sm">
            {s.quote && (
              <li>
                Teklif:{" "}
                <Link href={`/teklifler/${s.quote.id}`} className="text-blue-700 hover:underline">
                  {s.quote.name}
                </Link>
              </li>
            )}
            {s.printJob && (
              <li>
                Baskı:{" "}
                <Link href={`/baskilar/${s.printJob.id}`} className="text-blue-700 hover:underline">
                  {s.printJob.name}
                </Link>
              </li>
            )}
            {!s.quote && !s.printJob && <li className="text-gray-600">Yok.</li>}
          </ul>
          {s.notes && <p className="mt-3 whitespace-pre-line text-sm text-gray-700">Not: {s.notes}</p>}
        </Card>
      </div>
      <div className="mt-6">
        <ConfirmButton action={removeSale.bind(null, s.id)} confirmText="Satış silinsin mi?">
          Satışı sil
        </ConfirmButton>
      </div>
    </>
  );
}
