import { ActionForm, Field, FormMessage, SubmitButton } from "@/components/form";
import { NumberInput, formGrid, inputClass } from "@/components/ui";
import { toDateInput } from "@/lib/format";
import { addPart, replacePart, updatePart } from "../actions";

const today = () => toDateInput(new Date());

function Footer({ label }: { label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
      <SubmitButton>{label}</SubmitButton>
      <FormMessage />
    </div>
  );
}

export function ReplacePartForm({
  partId,
  printerHours,
  defaultPrice,
  currency,
}: {
  partId: number;
  printerHours: number;
  defaultPrice: number;
  currency: string;
}) {
  return (
    <ActionForm action={replacePart.bind(null, partId)} className={formGrid}>
      <Field label="Değişim anındaki yazıcı saati" name="replacedAtHours">
        <NumberInput name="replacedAtHours" defaultValue={printerHours} />
      </Field>
      <Field label="Değişim tarihi" name="replacedAt">
        <input type="date" name="replacedAt" defaultValue={today()} className={inputClass} />
      </Field>
      <Field label={`Yeni parça fiyatı (${currency})`} name="newPrice" hint="Boşsa türün varsayılan fiyatı.">
        <NumberInput name="newPrice" placeholder={String(defaultPrice)} />
      </Field>
      <Field label="Not" name="notes" className="sm:col-span-full">
        <input name="notes" className={inputClass} />
      </Field>
      <Footer label="Değiştir" />
    </ActionForm>
  );
}

export function EditPartForm({
  part,
  currency,
}: {
  part: {
    id: number;
    price: number;
    expectedLifeHours: number | null;
    flatCostPerHour: number | null;
    installedAtHours: number;
    notes: string | null;
  };
  currency: string;
}) {
  return (
    <ActionForm action={updatePart.bind(null, part.id)} className={formGrid}>
      <Field label={`Fiyat (${currency})`} name="price">
        <NumberInput name="price" defaultValue={part.price} />
      </Field>
      <Field label="Beklenen ömür (saat)" name="expectedLifeHours">
        <NumberInput name="expectedLifeHours" defaultValue={part.expectedLifeHours} />
      </Field>
      <Field label={`Sabit maliyet (${currency}/sa)`} name="flatCostPerHour" hint="Doluysa fiyat / ömür yerine kullanılır.">
        <NumberInput name="flatCostPerHour" defaultValue={part.flatCostPerHour} />
      </Field>
      <Field label="Takıldığı yazıcı saati" name="installedAtHours">
        <NumberInput name="installedAtHours" defaultValue={part.installedAtHours} />
      </Field>
      <Field label="Not" name="notes" className="sm:col-span-2">
        <input name="notes" defaultValue={part.notes ?? ""} className={inputClass} />
      </Field>
      <Footer label="Kaydet" />
    </ActionForm>
  );
}

export function AddPartForm({
  printerId,
  printerHours,
  partTypes,
  currency,
}: {
  printerId: number;
  printerHours: number;
  partTypes: { id: number; name: string }[];
  currency: string;
}) {
  return (
    <ActionForm action={addPart.bind(null, printerId)} className={formGrid} resetOnSuccess>
      <Field label="Parça türü" name="partTypeId">
        <select name="partTypeId" defaultValue="" className={inputClass}>
          <option value="" disabled>
            Seçin
          </option>
          {partTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={`Fiyat (${currency})`} name="price" hint="Boşsa türün varsayılanı.">
        <NumberInput name="price" />
      </Field>
      <Field label="Beklenen ömür (saat)" name="expectedLifeHours" hint="Ömür ve sabit maliyet boşsa türün varsayılanları.">
        <NumberInput name="expectedLifeHours" />
      </Field>
      <Field label={`Sabit maliyet (${currency}/sa)`} name="flatCostPerHour">
        <NumberInput name="flatCostPerHour" />
      </Field>
      <Field label="Takıldığı yazıcı saati" name="installedAtHours">
        <NumberInput name="installedAtHours" defaultValue={printerHours} />
      </Field>
      <Field label="Takılma tarihi" name="installedAt">
        <input type="date" name="installedAt" defaultValue={today()} className={inputClass} />
      </Field>
      <Field label="Not" name="notes" className="sm:col-span-full">
        <input name="notes" className={inputClass} />
      </Field>
      <Footer label="Ekle" />
    </ActionForm>
  );
}
