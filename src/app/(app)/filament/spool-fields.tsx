import { ChoiceInput } from "@/components/choice-input";
import { Field } from "@/components/form";
import { BRAND_GROUPS } from "@/lib/brands";
import { NumberInput, formGrid, inputClass } from "@/components/ui";
import { toDateInput } from "@/lib/format";
import { MATERIALS } from "@/lib/types";

export interface SpoolDefaults {
  brand: string;
  material: string;
  colorName: string;
  colorHex: string | null;
  price: number | null;
  initialG: number;
  emptySpoolG: number | null;
  densityGcm3: number | null;
  diameterMm: number | null;
  purchaseDate: Date | null;
  lowStockG: number | null;
  notes: string | null;
}

export function SpoolFields({
  d,
  currency,
  globalLowStockG,
  defaultEmptySpoolG,
}: {
  d: SpoolDefaults;
  currency: string;
  globalLowStockG: number;
  defaultEmptySpoolG: number;
}) {
  return (
    <div className={formGrid}>
      <Field label="Marka" name="brand">
        <ChoiceInput name="brand" groups={BRAND_GROUPS} defaultValue={d.brand} placeholder="Marka seçin" />
      </Field>
      <Field label="Tip" name="material" hint="Silk, mat gibi çeşitlerde PLA seçip farkı renk adına yazın.">
        <ChoiceInput name="material" groups={[{ label: "Tip", options: MATERIALS }]} defaultValue={d.material} placeholder="Tip seçin" />
      </Field>
      <Field label="Renk adı" name="colorName">
        <input name="colorName" defaultValue={d.colorName} className={inputClass} />
      </Field>
      <Field label="Renk" name="colorHex">
        <input type="color" name="colorHex" defaultValue={d.colorHex ?? "#9ca3af"} className="h-10 w-20 rounded-md border border-gray-300" />
      </Field>
      <Field label={`Fiyat (${currency})`} name="price">
        <NumberInput name="price" defaultValue={d.price} />
      </Field>
      <Field label="Makara net gramı" name="initialG" hint="Yeni makaradaki filament, ör. 1000.">
        <NumberInput name="initialG" defaultValue={d.initialG} />
      </Field>
      <Field label="Boş makara ağırlığı (g)" name="emptySpoolG" hint={`Boşsa ${defaultEmptySpoolG} g.`}>
        <NumberInput name="emptySpoolG" defaultValue={d.emptySpoolG} />
      </Field>
      <Field label="Yoğunluk (g/cm³)" name="densityGcm3" hint="Boşsa tipe göre (PLA 1,24).">
        <NumberInput name="densityGcm3" defaultValue={d.densityGcm3} />
      </Field>
      <Field label="Çap (mm)" name="diameterMm" hint="Boşsa 1,75.">
        <NumberInput name="diameterMm" defaultValue={d.diameterMm} />
      </Field>
      <Field label="Satın alma tarihi" name="purchaseDate">
        <input type="date" name="purchaseDate" defaultValue={toDateInput(d.purchaseDate)} className={inputClass} />
      </Field>
      <Field label="Düşük stok eşiği (g)" name="lowStockG" hint={`Boşsa genel eşik: ${globalLowStockG} g.`}>
        <NumberInput name="lowStockG" defaultValue={d.lowStockG} />
      </Field>
      <Field label="Not" name="notes">
        <input name="notes" defaultValue={d.notes ?? ""} className={inputClass} />
      </Field>
    </div>
  );
}
