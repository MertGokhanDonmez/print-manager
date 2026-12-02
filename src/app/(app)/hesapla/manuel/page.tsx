import { Alert, LinkButton, PageHeader } from "@/components/ui";
import { initialState, loadCalcRef } from "@/lib/services/calc-data";
import { Calculator } from "../calculator";

export default async function ManualCalcPage() {
  const { ref, settings, failurePct } = await loadCalcRef(null);
  return (
    <>
      <PageHeader
        title="Dosyasız hesapla"
        subtitle="Süre ve gramı elle girin."
        actions={
          <LinkButton href="/hesapla" variant="secondary">
            ← Yeni hesap
          </LinkButton>
        }
      />
      {ref.printers.length === 0 ? (
        <Alert>Önce bir yazıcı ekleyin.</Alert>
      ) : (
        <Calculator refData={ref} initial={initialState(ref, settings, failurePct, null)} quoteId={null} />
      )}
    </>
  );
}
