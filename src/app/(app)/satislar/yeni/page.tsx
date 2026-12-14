import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { toDateInput } from "@/lib/format";
import { parseBreakdown } from "@/lib/services/quotes";
import { getSettings } from "@/lib/settings";
import { multiplierUnitPrice } from "@/lib/cost/pricing";
import { saleUnitCost } from "@/lib/cost/records";
import { SaleForm, type SaleFormInit } from "../sale-form";

const r2 = (v: number) => Math.round(v * 100) / 100;

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ teklif?: string; baski?: string }> }) {
  const sp = await searchParams;
  const [settings, platforms] = await Promise.all([
    getSettings(),
    prisma.salesPlatform.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const first = platforms[0] ?? null;
  const init: SaleFormInit = {
    soldAt: toDateInput(new Date()),
    quantity: 1,
    unitPrice: 0,
    unitCost: 0,
    shippingCharged: 0,
    shippingCost: settings.defaultShipping,
    packagingCost: settings.defaultPackaging,
    platformId: first?.id ?? null,
    commissionPct: first?.commissionPct ?? 0,
    commissionFixed: first?.commissionFixed ?? 0,
    vatEnabled: settings.vatEnabled,
    vatPct: settings.vatPct,
    customer: "",
    notes: "",
    quoteId: null,
    printJobId: null,
  };
  let pricing = {
    multipliers: { min: settings.multiplierMin, normal: settings.multiplierNormal, premium: settings.multiplierPremium },
    roundingMode: settings.roundingMode as string,
  };
  /** Yuvarlanmamış birim maliyet: çarpan önerileri teklifle birebir aynı çıksın */
  let exactUnitCost: number | null = null;
  let costHint = "Elle girin veya teklif/baskı üzerinden açın.";
  let title = "Satış kaydet";

  const jobId = sp.baski ? Number(sp.baski) : null;
  const quoteId = sp.teklif ? Number(sp.teklif) : null;
  const job = jobId && Number.isInteger(jobId) ? await prisma.printJob.findUnique({ where: { id: jobId } }) : null;
  const qid = quoteId ?? job?.quoteId ?? null;
  const quote = qid && Number.isInteger(qid) ? await prisma.quote.findUnique({ where: { id: qid } }) : null;

  if (quote) {
    const cost = parseBreakdown(quote.breakdownJson).cost;
    Object.assign(init, {
      quantity: quote.quantity,
      unitPrice: quote.unitPrice ?? 0,
      unitCost: r2(cost?.unitProductionCost ?? quote.unitCost),
      shippingCost: quote.shippingCost,
      packagingCost: quote.packagingCost,
      platformId: quote.platformId,
      commissionPct: quote.commissionPct,
      commissionFixed: quote.commissionFixed,
      vatEnabled: quote.vatPct != null,
      vatPct: quote.vatPct ?? settings.vatPct,
      customer: quote.customer ?? "",
      quoteId: quote.id,
    });
    pricing = {
      multipliers: { min: quote.multiplierMin, normal: quote.multiplierNormal, premium: quote.multiplierPremium },
      roundingMode: quote.roundingMode,
    };
    exactUnitCost = cost?.unitProductionCost ?? quote.unitCost;
    costHint = "Tekliften (işçilik ve risk dahil).";
    title = `Satış: ${quote.name}`;

    // Teklifte filament fiyatı 0 girilmiş olabilir: gerçekleşen baskı daha pahalıysa onun maliyeti esas alınır.
    const jobs = job ? [job] : await prisma.printJob.findMany({ where: { quoteId: quote.id, status: "SUCCESS" } });
    const basis = saleUnitCost({
      quoteUnitCost: exactUnitCost,
      jobs: jobs.map((j) => ({ costTotal: j.costTotal, pieces: Math.max(1, j.piecesProduced) })),
    });
    if (basis.source === "JOB" && basis.unitCost != null) {
      const quoteUnit = exactUnitCost;
      exactUnitCost = basis.unitCost;
      init.unitCost = r2(basis.unitCost);
      const tier = quote.selectedTier === "MIN" ? quote.multiplierMin : quote.selectedTier === "PREMIUM" ? quote.multiplierPremium : quote.multiplierNormal;
      init.unitPrice = Math.max(
        init.unitPrice,
        multiplierUnitPrice(tier, {
          quantity: init.quantity,
          productionCost: basis.unitCost * init.quantity,
          fulfillmentCost: init.shippingCost + init.packagingCost,
          totalCost: basis.unitCost * init.quantity + init.shippingCost + init.packagingCost,
          vatPct: init.vatEnabled ? init.vatPct : null,
          commissionPct: init.commissionPct,
          commissionFixed: init.commissionFixed,
          roundingMode: quote.roundingMode,
        }),
      );
      costHint = `Baskının gerçek maliyeti (teklifteki ${r2(quoteUnit ?? 0)} gerçeğin altındaydı, filament fiyatı eksik olabilir).`;
    }
  }
  if (job) {
    init.printJobId = job.id;
    if (!quote) {
      init.quantity = Math.max(1, job.piecesProduced);
      exactUnitCost = job.costTotal / Math.max(1, job.piecesProduced);
      init.unitCost = r2(exactUnitCost);
      costHint = "Baskının makine maliyetinden (işçilik hariç).";
      title = `Satış: ${job.name}`;
    }
  }

  return (
    <>
      <PageHeader title={title} subtitle="Gerçekleşen satış ve net kâr." />
      <SaleForm
        init={init}
        platforms={platforms.map((p) => ({ id: p.id, name: p.name, commissionPct: p.commissionPct, commissionFixed: p.commissionFixed }))}
        currency={settings.currency}
        costHint={costHint}
        pricing={{ ...pricing, exactUnitCost }}
      />
    </>
  );
}
