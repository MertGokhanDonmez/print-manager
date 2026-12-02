// Müşteriye gösterilen teklif belgesi (paylaşım linki ve yazdırma). Maliyet bilgisi içermez.
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

export interface QuoteDocData {
  id: number;
  name: string;
  customer: string | null;
  createdAt: Date;
  quantity: number;
  unitPrice: number;
  vatPct: number | null;
  shippingIncluded: boolean;
  isEstimate: boolean;
  currency: string;
}

export function QuoteDocument({ q }: { q: QuoteDocData }) {
  const money = (v: number) => formatMoney(v, q.currency);
  const total = q.unitPrice * q.quantity;
  const net = q.vatPct ? total / (1 + q.vatPct / 100) : total;
  return (
    <article className="mx-auto max-w-2xl rounded-lg border border-gray-200 bg-white p-6 shadow-sm sm:p-10 print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
        <div>
          <p className="text-sm uppercase tracking-wide text-gray-500">Fiyat teklifi</p>
          <h1 className="mt-1 text-2xl font-semibold">{q.name}</h1>
          {q.customer && <p className="mt-1 text-gray-700">{q.customer}</p>}
        </div>
        <div className="text-right text-sm text-gray-600">
          <p>No: T-{String(q.id).padStart(4, "0")}</p>
          <p>Tarih: {formatDate(q.createdAt)}</p>
        </div>
      </header>

      <table className="mt-6 w-full text-sm">
        <thead className="text-left text-gray-500">
          <tr>
            <th className="py-2 font-medium">Ürün</th>
            <th className="py-2 text-right font-medium">Adet</th>
            <th className="py-2 text-right font-medium">Birim fiyat</th>
            <th className="py-2 text-right font-medium">Tutar</th>
          </tr>
        </thead>
        <tbody className="border-t border-gray-200">
          <tr>
            <td className="py-3">3D baskı: {q.name}</td>
            <td className="py-3 text-right tabular-nums">{formatNumber(q.quantity, 0)}</td>
            <td className="py-3 text-right tabular-nums">{money(q.unitPrice)}</td>
            <td className="py-3 text-right tabular-nums">{money(total)}</td>
          </tr>
        </tbody>
        <tfoot className="border-t border-gray-200">
          {q.vatPct ? (
            <>
              <tr>
                <td colSpan={3} className="pt-3 text-right text-gray-600">
                  KDV hariç
                </td>
                <td className="pt-3 text-right tabular-nums">{money(net)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="text-right text-gray-600">
                  KDV (%{formatNumber(q.vatPct, 1)})
                </td>
                <td className="text-right tabular-nums">{money(total - net)}</td>
              </tr>
            </>
          ) : null}
          <tr className="text-base font-semibold">
            <td colSpan={3} className="pt-3 text-right">
              Toplam
            </td>
            <td className="pt-3 text-right tabular-nums">{money(total)}</td>
          </tr>
        </tfoot>
      </table>

      <ul className="mt-8 space-y-1 text-xs text-gray-500">
        {q.vatPct ? <li>Fiyatlara %{formatNumber(q.vatPct, 1)} KDV dahildir.</li> : <li>Fiyatlara KDV dahil değildir.</li>}
        {q.shippingIncluded && <li>Kargo fiyata dahildir.</li>}
        {q.isEstimate && <li>Fiyat ön tahmine dayanır, kesin fiyat dilimleme sonrası netleşir.</li>}
      </ul>
    </article>
  );
}
