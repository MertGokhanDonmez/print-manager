import { notFound } from "next/navigation";
import { Alert, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { initialState, loadCalcRef } from "@/lib/services/calc-data";
import { Calculator } from "../../calculator";

export default async function ModelCalcPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const modelId = Number(id);
  if (!Number.isInteger(modelId)) notFound();
  const model = await prisma.modelFile.findUnique({ where: { id: modelId }, select: { id: true, rawMetadata: true, fileType: true } });
  if (!model) notFound();

  const { ref, settings, failurePct } = await loadCalcRef(model.id);
  let stl: { volumeCm3: number; areaCm2: number } | null = null;
  if (model.fileType === "STL" && model.rawMetadata) {
    const m = JSON.parse(model.rawMetadata) as { volumeCm3: number; areaCm2: number };
    stl = { volumeCm3: m.volumeCm3, areaCm2: m.areaCm2 };
  }

  return (
    <>
      <PageHeader title="Maliyet hesapla" />
      {ref.printers.length === 0 ? (
        <Alert>Önce bir yazıcı ekleyin.</Alert>
      ) : (
        <Calculator refData={ref} initial={initialState(ref, settings, failurePct, stl)} quoteId={null} />
      )}
    </>
  );
}
