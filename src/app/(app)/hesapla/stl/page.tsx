import { Alert, LinkButton, PageHeader } from "@/components/ui";
import { initialState, loadCalcRef, loadStlParts } from "@/lib/services/calc-data";
import { Calculator } from "../calculator";

export default async function MultiStlPage({ searchParams }: { searchParams: Promise<{ ids?: string; adet?: string }> }) {
  const { ids, adet } = await searchParams;
  const idList = (ids ?? "")
    .split(",")
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x > 0)
    .slice(0, 100);
  const [{ ref, settings, failurePct }, loaded] = await Promise.all([loadCalcRef(null), loadStlParts(idList)]);
  // İsteğe bağlı adetler: ?adet=82,64,... (ids ile aynı sırada)
  const counts = new Map(
    (adet ?? "")
      .split(",")
      .map((x, i) => [idList[i], Number(x)] as const)
      .filter(([id, n]) => id != null && Number.isInteger(n) && n >= 0 && n <= 1000),
  );
  const parts = loaded.map((p) => (p.modelFileId != null && counts.has(p.modelFileId) ? { ...p, count: counts.get(p.modelFileId)! } : p));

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
