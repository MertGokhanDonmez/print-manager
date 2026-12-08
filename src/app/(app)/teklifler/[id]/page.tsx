import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/form";
import { CopyButton } from "@/components/print-button";
import { Alert, Badge, Card, LinkButton, PageHeader, Stat, UtkuBadge } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatHours, formatMoney, formatNumber, formatPct } from "@/lib/format";
import { parseBreakdown } from "@/lib/services/quotes";
import { getSettings } from "@/lib/settings";
import { quoteStatusColor, quoteStatusLabel } from "@/lib/types";
import { createShareLink, deleteQuote, revokeShareLink } from "../actions";
import { StatusSelect } from "./status-select";

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const quoteId = Number(id);
  if (!Number.isInteger(quoteId)) notFound();

  const [settings, q] = await Promise.all([
    getSettings(),
    prisma.quote.findUnique({
      where: { id: quoteId },
      include: {
        printer: { select: { name: true } },
        platform: { select: { name: true } },
        modelFile: { select: { id: true, name: true } },
        filaments: { include: { spool: true } },
        extras: true,
        printJobs: { orderBy: { startedAt: "desc" } },
        sales: { orderBy: { soldAt: "desc" } },
      },
    }),
  ]);
  if (!q) notFound();

  const cur = settings.currency;
  const money = (v: number) => formatMoney(v, cur);
  const b = parseBreakdown(q.breakdownJson);
  const selected = b.options.find((o) => o.tier === q.selectedTier) ?? null;

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const shareUrl = q.publicToken ? `${proto}://${host}/paylas/${q.publicToken}` : null;

  return (
    <>
      <PageHeader
        title={q.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge color={quoteStatusColor(q.status)}>{quoteStatusLabel(q.status)}</Badge>
            {q.isEstimate && <Badge color="amber">STL tahmini</Badge>}
            {q.forUtku && <UtkuBadge />}
            <span>
              {formatDate(q.createdAt)}
              {q.customer && ` · ${q.customer}`}
            </span>
          </span>
        }
        actions={
          <>
            <LinkButton href={`/teklifler/${q.id}/duzenle`} variant="secondary">
              Düzenle
            </LinkButton>
            <LinkButton href={`/teklifler/${q.id}/belge`} variant="secondary">
              Yazdır / PDF
            </LinkButton>
            <LinkButton href={`/baskilar/yeni?teklif=${q.id}`} variant="secondary">
              Baskı kaydet
            </LinkButton>
            <LinkButton href={`/satislar/yeni?teklif=${q.id}`}>Satış kaydet</LinkButton>
          </>
        }
      />

      {!b.state && (
        <div className="mb-4">
          <Alert>Bu teklifin hesap detayı okunamadı, sadece özet gösteriliyor.</Alert>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat label="Birim fiyat" value={money(q.unitPrice ?? 0)} hint={selected?.label} />
        </Card>
        <Card>
          <Stat label="Toplam" value={money((q.unitPrice ?? 0) * q.quantity)} hint={`${formatNumber(q.quantity, 0)} adet`} />
        </Card>
        <Card>
          <Stat label="Birim maliyet" value={money(q.unitCost)} hint={`Toplam ${money(q.totalCost)}`} />
        </Card>
        <Card>
          <Stat
            label="Net kâr"
            value={selected ? money(selected.profit) : "-"}
            hint={selected ? `Marj ${formatPct(selected.marginPct, 1)}` : undefined}
          />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Maliyet dökümü">
          {b.cost ? (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-100">
                {b.cost.lines.map((l) => (
                  <tr key={l.key} className={l.amount === 0 ? "text-gray-400" : ""}>
                    <td className="py-1.5">{l.label}</td>
                    <td className="py-1.5 text-right tabular-nums">{money(l.amount)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="py-2">Toplam</td>
                  <td className="py-2 text-right tabular-nums">{money(b.cost.totalCost)}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-gray-600">Döküm yok.</p>
          )}
          <p className="mt-2 text-xs text-gray-500">
            {q.printer.name} · {formatHours((q.printTimeSec / 3600) * (b.cost?.plates ?? 1))} · {b.cost?.plates ?? 1} plate ·{" "}
            {q.piecesPerPlate} adet/plate
            {q.modelFile && (
              <>
                {" · "}
                <Link href={`/hesapla/model/${q.modelFile.id}`} className="text-blue-700 hover:underline">
                  {q.modelFile.name}
                </Link>
              </>
            )}
          </p>
        </Card>

        <Card title="Fiyat seçenekleri">
          <ul className="divide-y divide-gray-100">
            {b.options.map((o) => (
              <li key={o.tier} className={`flex items-center justify-between gap-2 py-2 ${o.tier === q.selectedTier ? "font-semibold" : ""}`}>
                <span className="text-sm">
                  {o.label}
                  {o.tier === q.selectedTier && " ✓"}
                </span>
                <span className="text-right text-sm tabular-nums">
                  {money(o.unitPrice)}
                  <span className={`block text-xs font-normal ${o.profit < 0 ? "text-red-700" : "text-green-700"}`}>
                    kâr {money(o.profit)} · {formatPct(o.marginPct, 1)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-gray-500">
            {q.platform ? `${q.platform.name}: ` : "Komisyon: "}%{formatNumber(q.commissionPct, 1)} + {money(q.commissionFixed)}
            {q.vatPct != null && ` · KDV %${formatNumber(q.vatPct, 1)} dahil`}
          </p>
        </Card>

        <Card title="Filament ve ek malzeme">
          <ul className="space-y-1 text-sm">
            {q.filaments.map((f) => (
              <li key={f.id} className="flex items-center gap-2">
                <span className="inline-block h-4 w-4 rounded-full border border-gray-300" style={{ backgroundColor: f.colorHex ?? "#e5e7eb" }} />
                <span className="flex-1">
                  {f.spool ? `${f.spool.brand} ${f.spool.material} ${f.spool.colorName}` : `${f.material} (elle fiyat)`}
                </span>
                <span className="tabular-nums">
                  {formatNumber(f.grams, 1)} g/plate · {money(f.pricePerKg)}/kg
                </span>
              </li>
            ))}
            {q.extras.map((e) => (
              <li key={e.id} className="flex justify-between">
                <span>{e.name || "Ek kalem"}</span>
                <span className="tabular-nums">
                  {money(e.cost)} / {e.perPiece ? "adet" : "sipariş"}
                </span>
              </li>
            ))}
          </ul>
          {q.notes && <p className="mt-3 whitespace-pre-line text-sm text-gray-700">Not: {q.notes}</p>}
        </Card>

        <Card title="Durum ve paylaşım">
          <StatusSelect quoteId={q.id} value={q.status} />
          <div className="mt-4 space-y-2">
            {shareUrl ? (
              <>
                <p className="break-all rounded-md bg-gray-50 px-3 py-2 text-sm">{shareUrl}</p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={shareUrl} label="Linki kopyala" />
                  <LinkButton href={`/paylas/${q.publicToken}`} variant="secondary">
                    Aç
                  </LinkButton>
                  <ConfirmButton action={revokeShareLink.bind(null, q.id)} confirmText="Paylaşım linki kaldırılsın mı? Eski link çalışmaz.">
                    Linki kaldır
                  </ConfirmButton>
                </div>
              </>
            ) : (
              <ConfirmButton
                action={createShareLink.bind(null, q.id)}
                confirmText="Müşteriye gönderilebilecek bir link oluşturulsun mu? Linkte maliyet görünmez."
                variant="secondary"
              >
                Paylaşım linki oluştur
              </ConfirmButton>
            )}
          </div>
        </Card>

        <Card title="Bağlı kayıtlar">
          {q.printJobs.length === 0 && q.sales.length === 0 ? (
            <p className="text-sm text-gray-600">Bu teklifle kaydedilmiş baskı veya satış yok.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {q.printJobs.map((j) => (
                <li key={`j${j.id}`}>
                  <Link href={`/baskilar/${j.id}`} className="hover:underline">
                    Baskı: {j.name} · {formatDate(j.startedAt)}
                  </Link>
                </li>
              ))}
              {q.sales.map((s) => (
                <li key={`s${s.id}`}>
                  <Link href={`/satislar/${s.id}`} className="hover:underline">
                    Satış: {formatDate(s.soldAt)} · {money(s.revenue)} · kâr {money(s.profit)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <ConfirmButton action={deleteQuote.bind(null, q.id)} confirmText="Teklif silinsin mi?">
          Teklifi sil
        </ConfirmButton>
      </div>
    </>
  );
}
