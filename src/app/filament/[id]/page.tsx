import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, Field, FormMessage, SubmitButton } from "@/components/form";
import { Alert, Badge, Card, Disclosure, LinkButton, NumberInput, PageHeader, ProgressBar, Stat, inputClass } from "@/components/ui";
import { pricePerGram } from "@/lib/cost/filament";
import { prisma } from "@/lib/db";
import { formatDate, formatMoney, formatNumber, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { isLowStock, lowStockThreshold, remainingPct } from "@/lib/stock";
import { movementLabel } from "@/lib/types";
import { adjustSpool, deleteSpool, setSpoolArchived, updateSpool, weighSpool } from "../actions";
import { SpoolFields } from "../spool-fields";
import { SpoolSwatch, spoolTitle } from "../spool-swatch";

export default async function SpoolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const spoolId = Number(id);
  if (!Number.isInteger(spoolId)) notFound();

  const [settings, spool] = await Promise.all([
    getSettings(),
    prisma.spool.findUnique({
      where: { id: spoolId },
      include: { movements: { orderBy: { createdAt: "desc" }, include: { printJob: { select: { id: true, name: true } } } } },
    }),
  ]);
  if (!spool) notFound();

  const cur = settings.currency;
  const threshold = lowStockThreshold(spool.lowStockG, settings.lowStockThresholdG);
  const low = isLowStock(spool.remainingG, threshold);
  const pct = remainingPct(spool.remainingG, spool.initialG);
  const perGram = pricePerGram(spool.price, spool.initialG);

  return (
    <>
      <PageHeader
        title={spoolTitle(spool)}
        subtitle={spool.archived ? "Arşivde" : undefined}
        actions={
          <LinkButton href="/filament" variant="secondary">
            Stok listesi
          </LinkButton>
        }
      />

      {spool.remainingG < 0 && (
        <div className="mb-4">
          <Alert tone="red">Kalan gram 0&apos;ın altına düştü. Tartarak düzeltin.</Alert>
        </div>
      )}

      <Card>
        <div className="flex items-center gap-4">
          <SpoolSwatch color={spool.colorHex} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-lg font-semibold">{formatNumber(spool.remainingG, 0)} g kaldı</p>
              {low && <Badge color="amber">Stok az (eşik {formatNumber(threshold, 0)} g)</Badge>}
            </div>
            <div className="mt-2">
              <ProgressBar pct={pct} level={low ? "warn" : "ok"} />
              <p className="mt-1 text-xs text-gray-600">
                {formatPct(pct)} · başlangıç {formatNumber(spool.initialG, 0)} g
              </p>
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Gram fiyatı" value={formatMoney(perGram, cur)} />
          <Stat label="Kg fiyatı" value={formatMoney(perGram * 1000, cur)} />
          <Stat label="Kalan değer" value={formatMoney(Math.max(0, spool.remainingG) * perGram, cur)} />
          <Stat label="Yoğunluk" value={`${formatNumber(spool.densityGcm3, 2)} g/cm³`} hint={`${spool.diameterMm} mm`} />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Tartıyla güncelle">
          <ActionForm action={weighSpool.bind(null, spool.id)} className="space-y-3" resetOnSuccess>
            <Field
              label="Tartıdaki ağırlık (g, makara dahil)"
              name="scaleG"
              hint={`Boş makara ${formatNumber(spool.emptySpoolG, 0)} g düşülür.`}
            >
              <NumberInput name="scaleG" />
            </Field>
            <Field label="Not" name="note">
              <input name="note" className={inputClass} />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton>Güncelle</SubmitButton>
              <FormMessage />
            </div>
          </ActionForm>
        </Card>

        <Card title="Elle düzelt">
          <ActionForm action={adjustSpool.bind(null, spool.id)} className="space-y-3" resetOnSuccess>
            <Field label="Değişim (g)" name="deltaG" hint="Eksiltmek için eksi girin, ör. -25.">
              <NumberInput name="deltaG" />
            </Field>
            <Field label="Not" name="note">
              <input name="note" className={inputClass} />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton>Uygula</SubmitButton>
              <FormMessage />
            </div>
          </ActionForm>
        </Card>
      </div>

      <Card title="Hareketler" className="mt-4">
        {spool.movements.length === 0 ? (
          <p className="text-sm text-gray-600">Hareket yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="text-xs text-gray-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Tarih</th>
                  <th className="py-2 pr-3 font-medium">Tür</th>
                  <th className="py-2 pr-3 text-right font-medium">Değişim</th>
                  <th className="py-2 pr-3 font-medium">Not</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {spool.movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3">{formatDate(m.createdAt)}</td>
                    <td className="py-2 pr-3">{movementLabel(m.reason)}</td>
                    <td className={`py-2 pr-3 text-right ${m.deltaG < 0 ? "text-red-700" : "text-green-700"}`}>
                      {m.deltaG > 0 ? "+" : ""}
                      {formatNumber(m.deltaG, 1)} g
                    </td>
                    <td className="py-2 pr-3 text-gray-600">{m.printJob ? m.printJob.name : (m.note ?? "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Makara bilgileri" className="mt-4">
        <Disclosure summary="Düzenle">
          <ActionForm action={updateSpool.bind(null, spool.id)} className="space-y-4">
            <SpoolFields
              d={spool}
              currency={cur}
              globalLowStockG={settings.lowStockThresholdG}
              defaultEmptySpoolG={settings.defaultEmptySpoolG}
            />
            <p className="text-xs text-gray-500">Kalan gram buradan değil, tartı veya elle düzeltme ile değişir.</p>
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton />
              <FormMessage />
            </div>
          </ActionForm>
        </Disclosure>
        <div className="mt-4 flex flex-wrap gap-2">
          <ConfirmButton
            action={setSpoolArchived.bind(null, spool.id, !spool.archived)}
            confirmText={spool.archived ? "Arşivden çıkarılsın mı?" : "Makara arşivlensin mi? Stok listesinde görünmez."}
            variant="secondary"
          >
            {spool.archived ? "Arşivden çıkar" : "Arşivle"}
          </ConfirmButton>
          <ConfirmButton
            action={deleteSpool.bind(null, spool.id)}
            confirmText="Makara ve hareketleri kalıcı olarak silinsin mi?"
          >
            Sil
          </ConfirmButton>
        </div>
      </Card>
    </>
  );
}
