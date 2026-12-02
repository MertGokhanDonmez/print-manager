import { Field } from "@/components/form";
import { NumberInput, formGrid, inputClass } from "@/components/ui";
import { toDateInput } from "@/lib/format";

export interface PrinterDefaults {
  name: string;
  model: string;
  purchasePrice: number | null;
  purchaseDate: Date | null;
  expectedLifeHours: number;
  totalHours: number;
  powerW: number;
}

export function PrinterFields({ d, currency }: { d: PrinterDefaults; currency: string }) {
  return (
    <div className={formGrid}>
      <Field label="Ad" name="name">
        <input name="name" defaultValue={d.name} className={inputClass} />
      </Field>
      <Field label="Model" name="model">
        <input name="model" defaultValue={d.model} className={inputClass} />
      </Field>
      <Field label={`Alış fiyatı (${currency})`} name="purchasePrice">
        <NumberInput name="purchasePrice" defaultValue={d.purchasePrice} />
      </Field>
      <Field label="Alış tarihi" name="purchaseDate">
        <input type="date" name="purchaseDate" defaultValue={toDateInput(d.purchaseDate)} className={inputClass} />
      </Field>
      <Field label="Beklenen ömür (saat)" name="expectedLifeHours">
        <NumberInput name="expectedLifeHours" defaultValue={d.expectedLifeHours} />
      </Field>
      <Field label="Toplam baskı saati" name="totalHours" hint="Baskı kayıtlarıyla otomatik artacak (Aşama 5).">
        <NumberInput name="totalHours" defaultValue={d.totalHours} />
      </Field>
      <Field label="Ortalama güç (W)" name="powerW" hint="Elektrik maliyetinde kullanılır.">
        <NumberInput name="powerW" defaultValue={d.powerW} />
      </Field>
    </div>
  );
}
