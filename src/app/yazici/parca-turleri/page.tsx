import { ActionForm, CheckboxField, ConfirmButton, Field, FormMessage, SubmitButton } from "@/components/form";
import { Badge, Card, Disclosure, NumberInput, PageHeader, formGrid, inputClass } from "@/components/ui";
import { averageLife } from "@/lib/cost/wear";
import { prisma } from "@/lib/db";
import { formatHours, formatMoney } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { PART_CATEGORIES, PART_CATEGORY_LABELS, partCategoryLabel } from "@/lib/types";
import { applyAverageLife, createPartType, updatePartType } from "../actions";

type TypeDefaults = {
  name: string;
  category: string;
  defaultPrice: number | null;
  expectedLifeHours: number | null;
  flatCostPerHour: number | null;
  useActualAverage: boolean;
};

function PartTypeFields({ d, currency }: { d: TypeDefaults; currency: string }) {
  return (
    <>
      <Field label="Ad" name="name">
        <input name="name" defaultValue={d.name} className={inputClass} />
      </Field>
      <Field label="Kategori" name="category">
        <select name="category" defaultValue={d.category} className={inputClass}>
          {PART_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {PART_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={`Varsayılan fiyat (${currency})`} name="defaultPrice">
        <NumberInput name="defaultPrice" defaultValue={d.defaultPrice} />
      </Field>
      <Field label="Beklenen ömür (saat)" name="expectedLifeHours">
        <NumberInput name="expectedLifeHours" defaultValue={d.expectedLifeHours} />
      </Field>
      <Field label={`Sabit maliyet (${currency}/sa)`} name="flatCostPerHour" hint="Ömür yerine sabit saatlik tutar.">
        <NumberInput name="flatCostPerHour" defaultValue={d.flatCostPerHour} />
      </Field>
      <div className="sm:pt-6">
        <CheckboxField
          label="Gerçek ortalamayı kullan"
          name="useActualAverage"
          defaultChecked={d.useActualAverage}
          hint="Yeni takılan parçanın ömrü, geçmiş değişimlerin ortalamasından alınır."
        />
      </div>
    </>
  );
}

export default async function PartTypesPage() {
  const [settings, types] = await Promise.all([
    getSettings(),
    prisma.partType.findMany({
      orderBy: { id: "asc" },
      include: { parts: { where: { actualLifeHours: { not: null } }, select: { actualLifeHours: true } } },
    }),
  ]);
  const cur = settings.currency;

  return (
    <>
      <PageHeader title="Parça türleri" subtitle="Yeni parça eklenirken ve değiştirilirken kullanılan varsayılanlar." />

      <div className="space-y-4">
        {types.map((t) => {
          const lives = t.parts.map((p) => p.actualLifeHours as number);
          const avg = averageLife(lives);
          return (
            <Card
              key={t.id}
              title={t.name}
              actions={t.useActualAverage ? <Badge color="blue">Gerçek ortalama</Badge> : undefined}
            >
              <p className="text-sm text-gray-600">
                {partCategoryLabel(t.category)} · {formatMoney(t.defaultPrice, cur)} ·{" "}
                {t.flatCostPerHour != null
                  ? `${formatMoney(t.flatCostPerHour, cur)}/sa sabit`
                  : t.expectedLifeHours != null
                    ? `${formatHours(t.expectedLifeHours)} ömür`
                    : "-"}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                Gerçek ömür ortalaması:{" "}
                {avg != null ? `${formatHours(avg)} (${lives.length} değişim)` : "henüz değişim kaydı yok"}
              </p>

              <div className="mt-3 space-y-2">
                {avg != null && t.flatCostPerHour == null && (
                  <ConfirmButton
                    action={applyAverageLife.bind(null, t.id)}
                    confirmText="Beklenen ömür gerçek ortalamaya güncellensin mi? Bu türdeki takılı parçalar da güncellenir."
                    variant="secondary"
                  >
                    Beklenen ömrü ortalamaya güncelle
                  </ConfirmButton>
                )}
                <Disclosure summary="Düzenle">
                  <ActionForm action={updatePartType.bind(null, t.id)} className={formGrid}>
                    <PartTypeFields d={t} currency={cur} />
                    <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
                      <SubmitButton />
                      <FormMessage />
                    </div>
                  </ActionForm>
                </Disclosure>
              </div>
            </Card>
          );
        })}

        <Card title="Yeni parça türü">
          <ActionForm action={createPartType} className={formGrid} resetOnSuccess>
            <PartTypeFields
              d={{
                name: "",
                category: "OTHER",
                defaultPrice: null,
                expectedLifeHours: null,
                flatCostPerHour: null,
                useActualAverage: false,
              }}
              currency={cur}
            />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
              <SubmitButton>Ekle</SubmitButton>
              <FormMessage />
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
