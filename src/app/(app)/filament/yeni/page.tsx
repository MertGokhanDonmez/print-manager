import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { Card, NumberInput, PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { createSpool } from "../actions";
import { SpoolFields } from "../spool-fields";

export default async function NewSpoolPage() {
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Makara ekle" />
      <Card>
        <ActionForm action={createSpool} className="space-y-4">
          <SpoolFields
            currency={s.currency}
            globalLowStockG={s.lowStockThresholdG}
            defaultEmptySpoolG={s.defaultEmptySpoolG}
            d={{
              brand: "",
              material: "PLA",
              colorName: "",
              colorHex: null,
              price: null,
              initialG: 1000,
              emptySpoolG: null,
              densityGcm3: null,
              diameterMm: null,
              purchaseDate: new Date(),
              lowStockG: null,
              notes: null,
            }}
          />
          <div className="max-w-xs">
            <Field label="Şu an kalan (g)" name="remainingG" hint="Sadece filament, makara hariç. Boşsa makara net gramı (yeni makara). Tartıyla ölçeceksen makarayı ekledikten sonra Tartıyla güncelle'yi kullan.">
              <NumberInput name="remainingG" />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton>Ekle</SubmitButton>
            <FormMessage />
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
