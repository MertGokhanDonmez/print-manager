import { ActionForm, CheckboxField, FormMessage, SubmitButton } from "@/components/form";
import { Card, PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { createPrinter } from "../actions";
import { PrinterFields } from "../printer-fields";

export default async function NewPrinterPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Yazıcı ekle" />
      <Card>
        <ActionForm action={createPrinter} className="space-y-4">
          <PrinterFields
            currency={settings.currency}
            d={{
              name: "",
              model: "Bambu Lab A1",
              purchasePrice: null,
              purchaseDate: null,
              expectedLifeHours: 5000,
              totalHours: 0,
              powerW: 100,
            }}
          />
          <CheckboxField
            label="Varsayılan parçaları ekle"
            name="addDefaultParts"
            defaultChecked
            hint="Her parça türünden bir tane, 0. saatte takılı olarak eklenir."
          />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton>Ekle</SubmitButton>
            <FormMessage />
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
