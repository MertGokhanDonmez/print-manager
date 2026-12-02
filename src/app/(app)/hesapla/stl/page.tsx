import { Alert, LinkButton, PageHeader } from "@/components/ui";
import { initialState, loadCalcRef, loadStlParts } from "@/lib/services/calc-data";
import { Calculator } from "../calculator";

export default async function MultiStlPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids } = await searchParams;
  const idList = (ids ?? "")
    .split(",")
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x > 0)
    .slice(0, 100);
  const [{ ref, settings, failurePct }, parts] = await Promise.all([loadCalcRef(null), loadStlParts(idList)]);

  return (
    <>
      <PageHeader
        title="Maliyet hesapla"
        subtitle={`${parts.length} STL parça`}
        actions={
          <LinkButton href="/hesapla" variant="secondary">
            ← Yeni hesap
          </LinkButton>
        }
      />
      {ref.printers.length === 0 ? (
        <Alert>Önce bir yazıcı ekleyin.</Alert>
      ) : parts.length === 0 ? (
        <Alert>STL parça bulunamadı. Hesapla sayfasından dosyaları yeniden yükleyin.</Alert>
      ) : (
        <Calculator refData={ref} initial={initialState(ref, settings, failurePct, parts)} quoteId={null} />
      )}
    </>
  );
}
