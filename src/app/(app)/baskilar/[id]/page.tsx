import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/form";
import { Badge, Card, LinkButton, PageHeader, Stat, UtkuBadge } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatHours, formatMoney, formatNumber } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { jobStatusColor, jobStatusLabel } from "@/lib/types";
import { removeJob } from "../actions";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const jobId = Number(id);
  if (!Number.isInteger(jobId)) notFound();
  const [settings, j] = await Promise.all([
    getSettings(),
    prisma.printJob.findUnique({
      where: { id: jobId },
      include: {
        printer: { select: { id: true, name: true } },
        quote: { select: { id: true, name: true } },
        modelFile: { select: { id: true, name: true } },
        filaments: { include: { spool: true } },
        sales: { orderBy: { soldAt: "desc" } },
      },
    }),
  ]);
  if (!j) notFound();
  const money = (v: number) => formatMoney(v, settings.currency);
  const grams = j.filaments.reduce((a, f) => a + f.grams, 0);

  return (
    <>
      <PageHeader
        title={j.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge color={jobStatusColor(j.status)}>{jobStatusLabel(j.status)}</Badge>
            {j.forUtku && <UtkuBadge />}
            <span>
              {formatDate(j.startedAt)} ·{" "}
              <Link href={`/yazici/${j.printer.id}`} className="hover:underline">
                {j.printer.name}
              </Link>
            </span>
          </span>
        }
        actions={
          j.status === "SUCCESS" ? (
            <LinkButton href={`/satislar/yeni?baski=${j.id}`}>Satış kaydet</LinkButton>
          ) : undefined
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat label="Süre" value={formatHours(j.durationSec / 3600)} />
        </Card>
        <Card>
          <Stat label="Filament" value={`${formatNumber(grams, 1)} g`} />
        </Card>
        <Card>
          <Stat label="Sağlam adet" value={j.piecesProduced} />
        </Card>
        <Card>
          <Stat
            label="Makine maliyeti"
            value={money(j.costTotal)}
            hint={j.piecesProduced > 0 ? `adet başı ${money(j.costTotal / j.piecesProduced)}` : undefined}
          />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Kullanılan makaralar">
          <ul className="space-y-1 text-sm">
            {j.filaments.map((f) => (
              <li key={f.id} className="flex items-center gap-2">
                <span className="inline-block h-4 w-4 rounded-full border border-gray-300" style={{ backgroundColor: f.spool.colorHex ?? "#e5e7eb" }} />
                <Link href={`/filament/${f.spool.id}`} className="flex-1 hover:underline">
                  {f.spool.brand} {f.spool.material} {f.spool.colorName}
                </Link>
                <span className="tabular-nums">
                  {formatNumber(f.grams, 1)} g · {money(f.cost)}
                </span>
              </li>
            ))}
            {j.filaments.length === 0 && <li className="text-gray-600">Filament kaydı yok.</li>}
          </ul>
        </Card>
        <Card title="Bağlantılar">
          <ul className="space-y-1 text-sm">
            {j.quote && (
              <li>
                Teklif:{" "}
                <Link href={`/teklifler/${j.quote.id}`} className="text-blue-700 hover:underline">
                  {j.quote.name}
                </Link>
              </li>
            )}
            {j.modelFile && (
              <li>
                Dosya:{" "}
                <Link href={`/hesapla/model/${j.modelFile.id}`} className="text-blue-700 hover:underline">
                  {j.modelFile.name}
                </Link>
              </li>
            )}
            {j.sales.map((s) => (
              <li key={s.id}>
                Satış:{" "}
                <Link href={`/satislar/${s.id}`} className="text-blue-700 hover:underline">
                  {formatDate(s.soldAt)} · {money(s.revenue)}
                </Link>
              </li>
            ))}
            {!j.quote && !j.modelFile && j.sales.length === 0 && <li className="text-gray-600">Yok.</li>}
          </ul>
          {j.notes && <p className="mt-3 whitespace-pre-line text-sm text-gray-700">Not: {j.notes}</p>}
        </Card>
      </div>

      <div className="mt-6">
        <ConfirmButton
          action={removeJob.bind(null, j.id)}
          confirmText="Baskı silinsin mi? Stok ve yazıcı saati geri alınır."
        >
          Baskıyı sil
        </ConfirmButton>
      </div>
    </>
  );
}
