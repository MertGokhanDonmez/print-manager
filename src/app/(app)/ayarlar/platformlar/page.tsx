import { ActionForm, CheckboxField, ConfirmButton, Field, FormMessage, SubmitButton } from "@/components/form";
import { Badge, Card, Disclosure, NumberInput, PageHeader, formGrid, inputClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatMoney, formatNumber } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { createPlatform, deletePlatform, updatePlatform } from "../actions";

type P = { name: string; commissionPct: number; commissionFixed: number; active: boolean };

function PlatformFields({ p, currency }: { p: P; currency: string }) {
  return (
    <>
      <Field label="Ad" name="name">
        <input name="name" defaultValue={p.name} className={inputClass} placeholder="ör. Etsy" />
      </Field>
      <Field label="Komisyon (%)" name="commissionPct" hint="KDV dahil satış tutarından.">
        <NumberInput name="commissionPct" defaultValue={p.commissionPct} />
      </Field>
      <Field label={`Sabit ücret (${currency}, sipariş)`} name="commissionFixed">
        <NumberInput name="commissionFixed" defaultValue={p.commissionFixed} />
      </Field>
      <div className="sm:pt-6">
        <CheckboxField label="Aktif" name="active" defaultChecked={p.active} hint="Pasif platform hesaplayıcıda listelenmez." />
      </div>
    </>
  );
}

export default async function PlatformsPage() {
  const [settings, platforms] = await Promise.all([getSettings(), prisma.salesPlatform.findMany({ orderBy: { name: "asc" } })]);
  const cur = settings.currency;

  return (
    <>
      <PageHeader title="Satış platformları" subtitle="Komisyon oranları teklif ve satışlarda kullanılır." />
      <div className="space-y-4">
        {platforms.map((p) => (
          <Card key={p.id} title={p.name} actions={p.active ? undefined : <Badge>Pasif</Badge>}>
            <p className="text-sm text-gray-600">
              %{formatNumber(p.commissionPct, 2)} + {formatMoney(p.commissionFixed, cur)}
            </p>
            <div className="mt-3 space-y-2">
              <Disclosure summary="Düzenle">
                <ActionForm action={updatePlatform.bind(null, p.id)} className={formGrid}>
                  <PlatformFields p={p} currency={cur} />
                  <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
                    <SubmitButton />
                    <FormMessage />
                  </div>
                </ActionForm>
              </Disclosure>
              <ConfirmButton action={deletePlatform.bind(null, p.id)} confirmText={`${p.name} silinsin mi?`}>
                Sil
              </ConfirmButton>
            </div>
          </Card>
        ))}
        <Card title="Yeni platform">
          <ActionForm action={createPlatform} className={formGrid} resetOnSuccess>
            <PlatformFields p={{ name: "", commissionPct: 0, commissionFixed: 0, active: true }} currency={cur} />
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
