import { notFound } from "next/navigation";
import { Alert, LinkButton, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { initialState, loadCalcRef, loadStlParts } from "@/lib/services/calc-data";
import { Calculator } from "../../calculator";

export default async function ModelCalcPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const modelId = Number(id);
  if (!Number.isInteger(modelId)) notFound();
  const model = await prisma.modelFile.findUnique({ where: { id: modelId }, select: { id: true, fileType: true } });
  if (!model) notFound();

  const { ref, settings, failurePct } = await loadCalcRef(model.id);
  const parts = model.fileType === "STL" ? await loadStlParts([model.id]) : null;

  return (
    <>
      <PageHeader title="Maliyet hesapla" actions={<NewCalcButton />} />
      {ref.printers.length === 0 ? (
        <Alert>Önce bir yazıcı ekleyin.</Alert>
      ) : (
        <Calculator refData={ref} initial={initialState(ref, settings, failurePct, parts)} quoteId={null} />
      )}
    </>
  );
}

function NewCalcButton() {
  return (
    <LinkButton href="/hesapla" variant="secondary">
      ← Yeni hesap
    </LinkButton>
  );
}
