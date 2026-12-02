import { notFound } from "next/navigation";
import { Alert, LinkButton, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { loadCalcRef } from "@/lib/services/calc-data";
import { quoteState } from "@/lib/services/quotes";
import { Calculator } from "../../../hesapla/calculator";

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const quoteId = Number(id);
  if (!Number.isInteger(quoteId)) notFound();
  const q = await prisma.quote.findUnique({ where: { id: quoteId }, select: { id: true, name: true, breakdownJson: true } });
  if (!q) notFound();
  const state = quoteState(q.breakdownJson);
  const { ref } = await loadCalcRef(state?.modelFileId ?? null);

  return (
    <>
      <PageHeader
        title={`Düzenle: ${q.name}`}
        subtitle="Kayıtlı değerler yüklendi. Ayarlar değişmiş olsa da teklifteki değerler korunur."
        actions={
          <LinkButton href="/hesapla" variant="secondary">
            ← Yeni hesap
          </LinkButton>
        }
      />
      {!state ? (
        <Alert>Bu teklifin hesap detayı okunamadı, düzenlenemiyor.</Alert>
      ) : (
        <Calculator refData={ref} initial={state} quoteId={q.id} />
      )}
    </>
  );
}
