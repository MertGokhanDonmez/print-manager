import { Alert, PageHeader } from "@/components/ui";
import { matchSpool } from "@/lib/cost/calc-ref";
import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/format";
import { loadCalcRef } from "@/lib/services/calc-data";
import { parseBreakdown } from "@/lib/services/quotes";
import { JobForm, type JobFormInit } from "../job-form";

export default async function NewJobPage({ searchParams }: { searchParams: Promise<{ teklif?: string; model?: string; plate?: string }> }) {
  const sp = await searchParams;
  const quoteId = sp.teklif ? Number(sp.teklif) : null;
  const modelId = sp.model ? Number(sp.model) : null;
  const { ref, settings } = await loadCalcRef(null);

  if (ref.printers.length === 0) {
    return (
      <>
        <PageHeader title="Baskı kaydet" />
        <Alert>Önce bir yazıcı ekleyin.</Alert>
      </>
    );
  }

  const init: JobFormInit = {
    printerId: ref.printers[0].id,
    name: "",
    startedAt: toDateInput(new Date()),
    durationSec: 0,
    status: "SUCCESS",
    piecesProduced: 1,
    quoteId: null,
    modelFileId: null,
    notes: "",
    forUtku: false,
    filaments: [{ spoolId: null, grams: 0, hint: null }],
  };

  if (quoteId && Number.isInteger(quoteId)) {
    const q = await prisma.quote.findUnique({ where: { id: quoteId }, include: { filaments: true } });
    if (q) {
      const plates = parseBreakdown(q.breakdownJson).cost?.plates ?? Math.ceil(q.quantity / Math.max(1, q.piecesPerPlate));
      Object.assign(init, {
        printerId: ref.printers.some((p) => p.id === q.printerId) ? q.printerId : init.printerId,
        name: q.name,
        durationSec: q.printTimeSec * plates,
        piecesProduced: q.quantity,
        quoteId: q.id,
        forUtku: q.forUtku,
        modelFileId: q.modelFileId,
        filaments: q.filaments.map((f) => ({
          spoolId: f.spoolId ?? matchSpool(f.material, f.colorHex, ref.spools)?.id ?? null,
          grams: Math.round(f.grams * plates * 100) / 100,
          hint: `${f.material}${f.slotIndex != null ? ` · slot ${f.slotIndex}` : ""}`,
        })),
      });
    }
  } else if (modelId && Number.isInteger(modelId)) {
    const m = await prisma.modelFile.findUnique({
      where: { id: modelId },
      include: { plates: { orderBy: { plateIndex: "asc" }, include: { filaments: { orderBy: { slotIndex: "asc" } } } } },
    });
    const plate = m?.plates.find((p) => p.plateIndex === Number(sp.plate)) ?? m?.plates[0];
    if (m && plate) {
      Object.assign(init, {
        name: m.name,
        durationSec: plate.printTimeSec,
        piecesProduced: Math.max(1, plate.objectCount ?? 1),
        modelFileId: m.id,
        filaments: plate.filaments.map((f) => ({
          spoolId: matchSpool(f.material, f.colorHex, ref.spools)?.id ?? null,
          grams: f.usedG,
          hint: `${f.material} · slot ${f.slotIndex}`,
        })),
      });
    }
  }

  return (
    <>
      <PageHeader
        title="Baskı kaydet"
        subtitle={init.quoteId ? "Tekliften dolduruldu; gerçekleşen değerleri kontrol edin." : "Yazıcı saati, parça ömrü ve stok otomatik güncellenir."}
      />
      <JobForm init={init} printers={ref.printers} spools={ref.spools} tariff={settings.electricityTariff} currency={ref.currency} />
    </>
  );
}
