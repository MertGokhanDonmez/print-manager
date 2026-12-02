import { Field } from "@/components/form";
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
        <input name="brand" defaultValue={d.brand} className={inputClass} />
      </Field>
      <Field label="Tip" name="material" hint="PLA, PETG, TPU...">
        <input name="material" list="materials" defaultValue={d.material} autoComplete="off" className={inputClass} />
        <datalist id="materials">
          {MATERIALS.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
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
