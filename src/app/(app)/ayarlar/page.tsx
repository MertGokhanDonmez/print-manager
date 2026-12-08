import Link from "next/link";
import { ActionForm, CheckboxField, Field, FormMessage, SubmitButton } from "@/components/form";
import { Card, NumberInput, PageHeader, buttonClass, formGrid, inputClass } from "@/components/ui";
import { getSettings } from "@/lib/settings";
import { CURRENCIES, ROUNDING_MODES, ROUNDING_MODE_LABELS } from "@/lib/types";
import { saveSettings } from "./actions";
import { RestoreForm } from "./restore-form";
import { authEnabled } from "@/lib/auth";
import { logout } from "../../giris/actions";

export default async function SettingsPage() {
  const s = await getSettings();
  const cur = s.currency;

  return (
    <>
      <PageHeader title="Ayarlar" subtitle="Maliyet ve fiyat hesaplarında kullanılan varsayılan değerler." />

      <ActionForm action={saveSettings} className="space-y-4">
        <Card title="Genel">
          <div className={formGrid}>
            <Field label="Para birimi" name="currency" hint="3 harfli kod: CZK, EUR, TRY...">
              <input name="currency" list="currencies" defaultValue={cur} autoComplete="off" className={inputClass} />
              <datalist id="currencies">
                {CURRENCIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
          </div>
        </Card>

        <Card title="Elektrik">
          <div className={formGrid}>
            <Field label={`Tarife (${cur}/kWh)`} name="electricityTariff">
              <NumberInput name="electricityTariff" defaultValue={s.electricityTariff} />
            </Field>
          </div>
          <p className="mt-3 text-xs text-gray-500">
            Yazıcının ortalama gücü (W) her yazıcının kendi sayfasında:{" "}
            <Link href="/yazici" className="text-blue-700 hover:underline">
              Yazıcı
            </Link>
          </p>
        </Card>

        <Card title="İşçilik">
          <div className={formGrid}>
            <Field label={`Saatlik ücret (${cur})`} name="laborHourlyRate">
              <NumberInput name="laborHourlyRate" defaultValue={s.laborHourlyRate} />
            </Field>
            <Field label="Hazırlık (dk, plate başına)" name="defaultPrepMin">
              <NumberInput name="defaultPrepMin" defaultValue={s.defaultPrepMin} />
            </Field>
            <Field label="Son işlem (dk, adet başına)" name="defaultPostMin">
              <NumberInput name="defaultPostMin" defaultValue={s.defaultPostMin} />
            </Field>
          </div>
        </Card>

        <Card title="Maliyet payları">
          <div className={formGrid}>
            <Field label="Fire payı (%)" name="wastePct" hint="Filament maliyetine eklenir.">
              <NumberInput name="wastePct" defaultValue={s.wastePct} />
            </Field>
            <Field label="Başarısız baskı riski (%)" name="failureRiskPct" hint="Maliyete eklenen pay.">
              <NumberInput name="failureRiskPct" defaultValue={s.failureRiskPct} />
            </Field>
            <div className="sm:pt-6">
              <CheckboxField
                label="Riski geçmişten hesapla"
                name="failureRiskAuto"
                defaultChecked={s.failureRiskAuto}
                hint="Baskı kayıtlarındaki başarısızlık oranı kullanılır (Aşama 5)."
              />
            </div>
          </div>
        </Card>

        <Card title="Fiyatlandırma">
          <div className={formGrid}>
            <Field label="Minimum çarpan" name="multiplierMin">
              <NumberInput name="multiplierMin" defaultValue={s.multiplierMin} />
            </Field>
            <Field label="Normal çarpan" name="multiplierNormal">
              <NumberInput name="multiplierNormal" defaultValue={s.multiplierNormal} />
            </Field>
            <Field label="Premium çarpan" name="multiplierPremium">
              <NumberInput name="multiplierPremium" defaultValue={s.multiplierPremium} />
            </Field>
            <Field label="Yuvarlama" name="roundingMode">
              <select name="roundingMode" defaultValue={s.roundingMode} className={inputClass}>
                {ROUNDING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {ROUNDING_MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Card>

        <Card title="KDV / DPH">
          <div className={formGrid}>
            <div className="sm:pt-6">
              <CheckboxField label="KDV uygula" name="vatEnabled" defaultChecked={s.vatEnabled} />
            </div>
            <Field label="KDV oranı (%)" name="vatPct">
              <NumberInput name="vatPct" defaultValue={s.vatPct} />
            </Field>
          </div>
        </Card>

        <Card title="Paketleme ve kargo (varsayılan)">
          <div className={formGrid}>
            <Field label={`Paketleme (${cur})`} name="defaultPackaging">
              <NumberInput name="defaultPackaging" defaultValue={s.defaultPackaging} />
            </Field>
            <Field label={`Kargo (${cur})`} name="defaultShipping">
              <NumberInput name="defaultShipping" defaultValue={s.defaultShipping} />
            </Field>
          </div>
        </Card>

        <Card title="Uyarılar ve filament">
          <div className={formGrid}>
            <Field label="Parça uyarı eşiği (% ömür)" name="partWarnPct">
              <NumberInput name="partWarnPct" defaultValue={s.partWarnPct} />
            </Field>
            <Field label="Düşük stok eşiği (g)" name="lowStockThresholdG">
              <NumberInput name="lowStockThresholdG" defaultValue={s.lowStockThresholdG} />
            </Field>
            <Field label="Boş makara ağırlığı (g)" name="defaultEmptySpoolG" hint="Tartıyla ölçümde düşülür.">
              <NumberInput name="defaultEmptySpoolG" defaultValue={s.defaultEmptySpoolG} />
            </Field>
          </div>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton />
          <FormMessage />
        </div>
      </ActionForm>

      <Card title="Satış platformları" className="mt-4">
        <p className="text-sm text-gray-600">Etsy, Instagram, doğrudan satış gibi kanalların komisyonları.</p>
        <Link href="/ayarlar/platformlar" className="mt-2 inline-block text-sm font-medium text-blue-700 hover:underline">
          Platformları yönet →
        </Link>
      </Card>

      <Card title="Yedekleme" className="mt-4">
        <p className="text-sm text-gray-600">
          Tüm veritabanı (ayarlar, yazıcılar, parçalar, makaralar, teklifler, baskılar, satışlar, bakım). JSON ve CSV'de yüklenen model
          dosyaları ve küçük resimler yoktur; <strong>Tam yedek</strong> bunları da içerir (başka sunucuya taşımak için).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/api/yedek?format=json" className={buttonClass.secondary}>
            JSON indir
          </a>
          <a href="/api/yedek?format=csv" className={buttonClass.secondary}>
            CSV indir (zip)
          </a>
          <a href="/api/yedek?format=tam" className={buttonClass.secondary}>
            Tam yedek indir (dosyalar dahil, zip)
          </a>
        </div>
        <div className="mt-4 border-t border-gray-100 pt-4">
          <RestoreForm />
        </div>
      </Card>

      {authEnabled() && (
        <Card title="Oturum" className="mt-4">
          <form action={logout}>
            <button type="submit" className={buttonClass.secondary}>
              Çıkış yap
            </button>
          </form>
        </Card>
      )}
    </>
  );
}
