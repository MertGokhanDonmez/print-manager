import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, FormMessage, SubmitButton } from "@/components/form";
import { Alert, Card, Disclosure, LifeBadge, LinkButton, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { electricityCost } from "@/lib/cost/electricity";
import { depreciationPerHour, partCostPerHour, partLifeStatus, wearCostPerHour } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { formatDate, formatHours, formatMoney, formatPct } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { partCategoryLabel } from "@/lib/types";
import { deletePart, updatePrinter } from "../actions";
import { PrinterFields } from "../printer-fields";
import { AddPartForm, EditPartForm, ReplacePartForm } from "./part-forms";

export default async function PrinterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const printerId = Number(id);
  if (!Number.isInteger(printerId)) notFound();

  const [settings, printer, partTypes] = await Promise.all([
    getSettings(),
    prisma.printer.findUnique({
      where: { id: printerId },
      include: { parts: { include: { partType: true }, orderBy: { installedAt: "desc" } } },
    }),
    prisma.partType.findMany({ orderBy: { id: "asc" } }),
  ]);
  if (!printer) notFound();

  const cur = settings.currency;
  const money = (v: number) => formatMoney(v, cur);
  const active = printer.parts.filter((p) => p.active).sort((a, b) => a.partTypeId - b.partTypeId || a.id - b.id);
  const history = printer.parts.filter((p) => !p.active);

  const wear = wearCostPerHour(active);
  const dep = depreciationPerHour(printer);
  const elec = electricityCost(printer.powerW, 1, settings.electricityTariff);

  return (
    <>
      <PageHeader
        title={printer.name}
        subtitle={printer.model}
        actions={
          <>
            <LinkButton href={`/yazici/${printer.id}/bakim`} variant="secondary">
              Bakım planı
            </LinkButton>
            <LinkButton href="/yazici/parca-turleri" variant="secondary">
              Parça türleri
            </LinkButton>
          </>
        }
      />

      {printer.purchasePrice <= 0 && (
        <div className="mb-4">
          <Alert>Alış fiyatı girilmemiş, amortisman 0 olarak hesaplanıyor. Aşağıdaki &quot;Yazıcı bilgileri&quot; bölümünden girin.</Alert>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat label="Toplam baskı saati" value={formatHours(printer.totalHours)} />
        </Card>
        <Card>
          <Stat label="Yıpranma / saat" value={money(wear)} hint={`${active.length} aktif parça`} />
        </Card>
        <Card>
          <Stat label="Amortisman / saat" value={money(dep)} hint={`${money(printer.purchasePrice)} / ${formatHours(printer.expectedLifeHours)}`} />
        </Card>
        <Card>
          <Stat label="Elektrik / saat" value={money(elec)} hint={`${printer.powerW} W × ${settings.electricityTariff} ${cur}/kWh`} />
        </Card>
      </div>

      <Card title="Takılı parçalar" className="mt-4">
        {active.length === 0 ? (
          <p className="text-sm text-gray-600">Takılı parça yok.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {active.map((part) => {
              const s = partLifeStatus(part, printer.totalHours, settings.partWarnPct);
              return (
                <li key={part.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{part.partType.name}</p>
                      <p className="text-xs text-gray-500">
                        {partCategoryLabel(part.partType.category)} · {money(part.price)} · {money(partCostPerHour(part))}/sa ·
                        takılma: {formatHours(part.installedAtHours)}
                      </p>
                    </div>
                    <LifeBadge level={s.level} />
                  </div>

                  {s.usedPct != null ? (
                    <div className="mt-2">
                      <ProgressBar pct={s.usedPct} level={s.level} />
                      <p className="mt-1 text-xs text-gray-600">
                        {formatHours(s.usedHours)} / {formatHours(part.expectedLifeHours ?? 0)} kullanıldı · Kalan{" "}
                        {formatPct(s.remainingPct ?? 0)} ({formatHours(s.remainingHours ?? 0)})
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-gray-600">
                      Sabit saatlik maliyet · {formatHours(s.usedHours)} kullanıldı
                    </p>
                  )}

                  {part.notes && <p className="mt-1 text-xs text-gray-500">Not: {part.notes}</p>}

                  <div className="mt-3 space-y-2">
                    {s.usedPct != null && (
                      <Disclosure summary="Değiştir">
                        <ReplacePartForm
                          partId={part.id}
                          printerHours={printer.totalHours}
                          defaultPrice={part.partType.defaultPrice}
                          currency={cur}
                        />
                      </Disclosure>
                    )}
                    <Disclosure summary="Düzenle">
                      <EditPartForm part={part} currency={cur} />
                      <div className="mt-3 border-t border-gray-100 pt-3">
                        <ConfirmButton
                          action={deletePart.bind(null, part.id)}
                          confirmText="Bu parça kaydı silinsin mi? Değişim için silme yerine 'Değiştir' kullanın."
                        >
                          Kaydı sil
                        </ConfirmButton>
                      </div>
                    </Disclosure>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4">
          <Disclosure summary="Parça ekle">
            <AddPartForm printerId={printer.id} printerHours={printer.totalHours} partTypes={partTypes} currency={cur} />
          </Disclosure>
        </div>
      </Card>

      <Card title="Değişim geçmişi" className="mt-4">
        {history.length === 0 ? (
          <p className="text-sm text-gray-600">Henüz değiştirilmiş parça yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-gray-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Parça</th>
                  <th className="py-2 pr-3 font-medium">Takıldı</th>
                  <th className="py-2 pr-3 font-medium">Söküldü</th>
                  <th className="py-2 pr-3 font-medium">Gerçek ömür</th>
                  <th className="py-2 pr-3 font-medium">Beklenen</th>
                  <th className="py-2 pr-3 font-medium">Fiyat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3">{p.partType.name}</td>
                    <td className="py-2 pr-3">
                      {formatHours(p.installedAtHours)}
                      <span className="block text-xs text-gray-500">{formatDate(p.installedAt)}</span>
                    </td>
                    <td className="py-2 pr-3">
                      {p.removedAtHours != null ? formatHours(p.removedAtHours) : "-"}
                      <span className="block text-xs text-gray-500">{formatDate(p.removedAt)}</span>
                    </td>
                    <td className="py-2 pr-3">{p.actualLifeHours != null ? formatHours(p.actualLifeHours) : "-"}</td>
                    <td className="py-2 pr-3">{p.expectedLifeHours != null ? formatHours(p.expectedLifeHours) : "-"}</td>
                    <td className="py-2 pr-3">{money(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Yazıcı bilgileri" className="mt-4">
        <ActionForm action={updatePrinter.bind(null, printer.id)} className="space-y-4">
          <PrinterFields d={printer} currency={cur} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton />
            <FormMessage />
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
