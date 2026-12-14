"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { NumField } from "@/components/num-field";
import { Alert, Badge, buttonClass, inputClass } from "@/components/ui";
import { allPlatesSummary } from "@/lib/cost/all-plates";
import { applyPlate, applyPlatform, applyPrinter, freeFilamentRows, type CalcRef } from "@/lib/cost/calc-ref";
import { computeCalc, stlGrams, type CalcFilament, type CalcState, type CalcStlPart } from "@/lib/cost/quote";
import type { PriceTier } from "@/lib/cost/pricing";
import { formatHours, formatMoney, formatNumber, formatPct } from "@/lib/format";
import { ROUNDING_MODES, ROUNDING_MODE_LABELS } from "@/lib/types";
import { saveQuote } from "../teklifler/actions";

/** Dar adet kutusu (STL tablosu): tabloyu karta sığdırır */
const countInputClass = `${inputClass.replace("w-full", "w-16").replace("px-3", "px-2")} text-right tabular-nums`;
const box = "rounded-lg border border-gray-200 bg-white p-4 shadow-sm";
const grid = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className={box}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function L({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </label>
  );
}

export function Calculator({ refData, initial, quoteId }: { refData: CalcRef; initial: CalcState; quoteId: number | null }) {
  const router = useRouter();
  const [s, setS] = useState<CalcState>(initial);
  const [pending, startTransition] = useTransition();
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cur = refData.currency;
  const money = (v: number) => formatMoney(v, cur);

  const set = (patch: Partial<CalcState>) => setS((prev) => ({ ...prev, ...patch }));
  const result = useMemo(() => computeCalc(s), [s]);
  const allPlates = useMemo(() => allPlatesSummary(s, refData.plates, refData.spools), [s, refData.plates, refData.spools]);
  const { cost, options, selected, layout } = result;
  /** Gramı olup fiyatı 0 olan filament satırları: maliyete girmiyor */
  const freeRows = freeFilamentRows(result.state.filaments, !!s.forUtku);
  /** Çoklu STL: tabla, süre ve gram otomatik */
  const auto = !!layout && !layout.tooMany;
  const eff = result.state;
  const dur = (sec: number) => {
    const m = Math.round(sec / 60);
    return m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`;
  };
  const setPart = (i: number, patch: Partial<CalcStlPart>) =>
    setS((prev) => (prev.stl?.parts ? { ...prev, stl: { ...prev.stl, parts: prev.stl.parts.map((p, j) => (j === i ? { ...p, ...patch } : p)) } } : prev));
  const removePart = (i: number) =>
    setS((prev) => (prev.stl?.parts && prev.stl.parts.length > 1 ? { ...prev, stl: { ...prev.stl, parts: prev.stl.parts.filter((_, j) => j !== i) } } : prev));
  const timeModel = s.stl?.timeModel ?? refData.stlTime.model;

  const hours = Math.floor(s.printTimeSec / 3600);
  const minutes = Math.round((s.printTimeSec % 3600) / 60);
  const setTime = (h: number, m: number) => set({ printTimeSec: Math.max(0, h) * 3600 + Math.max(0, m) * 60 });

  const updateFilament = (i: number, patch: Partial<CalcFilament>) =>
    setS((prev) => ({ ...prev, filaments: prev.filaments.map((f, j) => (j === i ? { ...f, ...patch } : f)) }));

  const pickSpool = (i: number, spoolId: number | null) => {
    const sp = refData.spools.find((x) => x.id === spoolId) ?? null;
    setS((prev) => {
      const filaments = prev.filaments.map((f, j) =>
        j === i
          ? {
              ...f,
              spoolId: sp?.id ?? null,
              pricePerKg: sp?.pricePerKg ?? f.pricePerKg,
              // Dosyadan gelmeyen satırlarda tip/renk makaradan alınır
              ...(f.slot == null || prev.kind === "MANUAL" || prev.kind === "STL"
                ? { material: sp?.material ?? f.material, colorHex: sp?.colorHex ?? f.colorHex }
                : {}),
            }
          : f,
      );
      let stl = prev.stl;
      if (stl && i === 0 && sp) {
        stl = { ...stl, densityGcm3: sp.densityGcm3 };
        filaments[0] = { ...filaments[0], grams: stlGrams(stl) };
      }
      return { ...prev, filaments, stl };
    });
  };

  const updateStl = (patch: Partial<NonNullable<CalcState["stl"]>>) =>
    setS((prev) => {
      if (!prev.stl) return prev;
      const stl = { ...prev.stl, ...patch };
      const filaments = prev.filaments.length
        ? prev.filaments.map((f, j) => (j === 0 ? { ...f, grams: stlGrams(stl) } : f))
        : prev.filaments;
      return { ...prev, stl, filaments };
    });

  const save = () => {
    setSaveMsg(null);
    startTransition(async () => {
      try {
        const res = await saveQuote(s, quoteId);
        setSaveMsg({ ok: res.ok, text: res.message ?? "" });
        if (res.ok && res.redirectTo) router.push(res.redirectTo);
      } catch {
        setSaveMsg({ ok: false, text: "Beklenmeyen bir hata oluştu." });
      }
    });
  };

  const plate = refData.plates.find((p) => p.index === s.plateIndex) ?? null;
  const spoolShort = (id: number | null) => {
    const sp = refData.spools.find((x) => x.id === id);
    return sp && s.filaments.reduce((a, f) => a + (f.spoolId === id ? f.grams * cost.plates : 0), 0) > sp.remainingG;
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        <button
          type="button"
          aria-pressed={!!s.forUtku}
          onClick={() => set({ forUtku: !s.forUtku })}
          className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left shadow-sm transition-colors ${
            s.forUtku ? "border-pink-400 bg-pink-50 text-pink-800" : "border-gray-200 bg-white text-gray-700 hover:border-pink-300"
          }`}
        >
          <span>
            <span className="font-semibold">Utku için ❤️</span>
            <span className="block text-xs opacity-80">
              {s.forUtku ? "Açık: filament ve elektrik maliyete eklenmiyor." : "Seçersen filament ve elektrik maliyete eklenmez."}
            </span>
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.forUtku ? "bg-pink-200 text-pink-900" : "bg-gray-100 text-gray-600"}`}>
            {s.forUtku ? "Açık" : "Kapalı"}
          </span>
        </button>
        {refData.model && (
          <div className={box}>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{refData.model.name}</p>
              <Badge color="gray">{refData.model.fileType === "STL" ? "STL" : refData.model.fileType === "GCODE" ? "G-code" : "3MF"}</Badge>
              {s.kind === "STL" && <Badge color="amber">TAHMİN</Badge>}
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {[refData.model.slicer, refData.model.printerModel].filter(Boolean).join(" · ")}
            </p>
            {refData.model.warnings.length > 0 && (
              <div className="mt-2 space-y-1">
                {refData.model.warnings.map((w) => (
                  <Alert key={w}>{w}</Alert>
                ))}
              </div>
            )}
          </div>
        )}

        {s.kind === "STL" &&
          (s.stl?.parts?.length ? (
            <Alert>
              STL dilimlenmemiş modeldir. Parçalar A1 tablasına (256×256 mm) otomatik yerleştirilir; tabla sayısı, gram ve süre{" "}
              <strong>tahmindir</strong> (süre ortalama ±%20). Kesin değer için Bambu Studio&apos;da dilimleyip .gcode.3mf yükleyin.
            </Alert>
          ) : (
            <Alert>
              STL dilimlenmemiş bir modeldir. Gram, hacim ve yüzey alanından <strong>tahmin</strong> edilir; baskı süresini
              elle girin. Kesin değer için Bambu Studio&apos;da dilimleyip .gcode.3mf yükleyin.
            </Alert>
          ))}

        <Section title="Baskı">
          <div className={grid}>
            {refData.plates.length > 1 && (
              <L label="Plate">
                <select
                  className={inputClass}
                  value={s.plateIndex ?? ""}
                  onChange={(e) => {
                    const p = refData.plates.find((x) => x.index === Number(e.target.value));
                    if (p) setS((prev) => applyPlate(prev, p, refData.spools));
                  }}
                >
                  {refData.plates.map((p) => (
                    <option key={p.index} value={p.index}>
                      Plate {p.index} · {formatHours(p.printTimeSec / 3600)} · {formatNumber(p.weightG, 1)} g
                    </option>
                  ))}
                </select>
              </L>
            )}
            <L label="Yazıcı">
              <select
                className={inputClass}
                value={s.printerId}
                onChange={(e) => {
                  const p = refData.printers.find((x) => x.id === Number(e.target.value));
                  if (p) setS((prev) => applyPrinter(prev, p));
                }}
              >
                {refData.printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </L>
            {auto ? (
              <>
                <L label="Set sayısı" hint="Her parçanın set başına adedi aşağıda. Fiyat set başına.">
                  <NumField value={s.quantity} onChange={(v) => set({ quantity: Math.max(1, Math.round(v ?? 1)) })} />
                </L>
                <L label="Tabla ve süre (otomatik)">
                  <p className="py-2 text-sm font-semibold">
                    {cost.plates} tabla · {dur(layout!.totalSec)}
                  </p>
                </L>
              </>
            ) : (
              <>
                <L label="Baskı süresi (plate başına)" hint={s.kind === "STL" ? "Elle girin." : undefined}>
                  <div className="flex items-center gap-2">
                    <NumField value={hours} onChange={(v) => setTime(v ?? 0, minutes)} ariaLabel="Saat" />
                    <span className="text-sm text-gray-500">sa</span>
                    <NumField value={minutes} onChange={(v) => setTime(hours, v ?? 0)} ariaLabel="Dakika" />
                    <span className="text-sm text-gray-500">dk</span>
                  </div>
                </L>
                <L label="Plate başına adet" hint={plate?.objectCount != null ? `Dosyada aynı nesneden ${plate.objectCount} kopya.` : undefined}>
                  <NumField value={s.piecesPerPlate} onChange={(v) => set({ piecesPerPlate: Math.max(1, Math.round(v ?? 1)) })} />
                </L>
                <L label="Toplam adet" hint={`${cost.plates} plate basılacak · ${formatHours(cost.printHours)}`}>
                  <NumField value={s.quantity} onChange={(v) => set({ quantity: Math.max(1, Math.round(v ?? 1)) })} />
                </L>
              </>
            )}
          </div>
          {plate?.hasThumb && refData.model && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/models/${refData.model.id}/thumb/${plate.index}`}
              alt={`Plate ${plate.index}`}
              className="mt-3 h-32 w-32 rounded-md border border-gray-200 bg-gray-50 object-contain"
            />
          )}
        </Section>

        {s.stl?.parts?.length ? (
          <Section title="STL parçaları" right={<Badge color="amber">TAHMİN</Badge>}>
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-gray-500">
                  <tr>
                    <th className="py-1 font-medium">Parça</th>
                    <th className="py-1 pl-2 font-medium whitespace-nowrap">Boyut (mm)</th>
                    <th className="py-1 pl-2 text-right font-medium whitespace-nowrap">Tahmini g</th>
                    <th className="w-20 py-1 pl-2 font-medium whitespace-nowrap">Set başına</th>
                    <th className="w-8 py-1" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {s.stl.parts.map((p, i) => (
                    <tr key={i}>
                      <td className="max-w-[10rem] truncate py-1.5" title={p.name}>
                        {p.name}
                      </td>
                      <td className="py-1.5 pl-2 whitespace-nowrap tabular-nums text-gray-600">
                        {formatNumber(p.sizeMm.x, 0)}×{formatNumber(p.sizeMm.y, 0)}×{formatNumber(p.sizeMm.z, 0)}
                      </td>
                      <td className="py-1.5 pl-2 text-right tabular-nums">{formatNumber(layout?.partGrams[i] ?? 0, 1)}</td>
                      <td className="w-20 py-1.5 pl-2">
                        <NumField
                          value={p.count}
                          ariaLabel="Set başına adet"
                          className={countInputClass}
                          onChange={(v) => setPart(i, { count: Math.max(0, Math.round(v ?? 0)) })}
                        />
                      </td>
                      <td className="w-8 py-1.5 pl-1 text-right">
                        {s.stl!.parts!.length > 1 && (
                          <button
                            type="button"
                            title="Çıkar"
                            aria-label={`${p.name} parçasını çıkar`}
                            className="rounded px-1.5 text-base leading-none text-red-700 hover:bg-red-50"
                            onClick={() => removePart(i)}
                          >
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={`${grid} mt-3`}>
              <L label="Infill (%)">
                <NumField value={s.stl.infillPct} onChange={(v) => updateStl({ infillPct: Math.min(100, v ?? 0) })} />
              </L>
              <L label="Duvar sayısı">
                <NumField value={s.stl.wallCount} onChange={(v) => updateStl({ wallCount: Math.round(v ?? 0) })} />
              </L>
              <L label="Yoğunluk (g/cm³)">
                <NumField value={s.stl.densityGcm3} onChange={(v) => updateStl({ densityGcm3: v ?? 1.24 })} />
              </L>
              <L label="Parça arası boşluk (mm)">
                <NumField value={s.stl.spacingMm ?? 5} onChange={(v) => updateStl({ spacingMm: Math.max(0, v ?? 0) })} />
              </L>
              <L label="Tabla başı sabit süre (dk)" hint="Isınma, kalibrasyon, temizlik.">
                <NumField
                  value={Math.round((timeModel.plateOverheadSec / 60) * 10) / 10}
                  onChange={(v) => updateStl({ timeModel: { ...timeModel, plateOverheadSec: Math.max(0, (v ?? 0) * 60) } })}
                />
              </L>
              <L
                label="Gram başına süre (sn)"
                hint={
                  refData.stlTime.samples > 0
                    ? `Yüklediğin ${refData.stlTime.samples} dilimlenmiş tabladan.`
                    : "12 gerçek A1 dilimlemesinden. Dilimlenmiş dosya yükledikçe kendini ayarlar."
                }
              >
                <NumField value={timeModel.secPerGram} onChange={(v) => updateStl({ timeModel: { ...timeModel, secPerGram: Math.max(0, v ?? 0) } })} />
              </L>
            </div>

            {layout?.tooMany && (
              <div className="mt-3">
                <Alert tone="red">Toplam {layout.totalPieces} parça: otomatik yerleşim için çok fazla. Set sayısını veya adetleri azaltın.</Alert>
              </div>
            )}
            {layout && layout.tooBig.length > 0 && (
              <div className="mt-3">
                <Alert tone="red">A1 tablasına sığmıyor (256×256×256 mm), hesaba katılmadı: {layout.tooBig.join(", ")}</Alert>
              </div>
            )}
            {auto && (
              <div className="mt-3 rounded-md bg-gray-50 p-3">
                <p className="text-sm font-medium">
                  {layout!.plates.length} tabla · {layout!.totalPieces} parça · {formatNumber(layout!.totalGrams, 1)} g · {dur(layout!.totalSec)}
                </p>
                <ul className="mt-1 space-y-0.5 text-xs text-gray-600">
                  {layout!.plates.map((pl, i) => (
                    <li key={i}>
                      Tabla {i + 1}: {pl.pieces.map((x) => `${x.count}× ${x.name}`).join(", ")} · {formatNumber(pl.grams, 1)} g · {dur(pl.sec)}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-gray-500">Yerleşim kutu boyutlarına göre; dilimleyici daha sıkı dizebilir.</p>
              </div>
            )}
          </Section>
        ) : s.stl ? (
          <Section title="STL tahmini" right={<Badge color="amber">TAHMİN</Badge>}>
            <div className={grid}>
              <L label="Hacim">
                <p className="py-2 text-sm">{formatNumber(s.stl.volumeCm3, 2)} cm³</p>
              </L>
              <L label="Yüzey alanı">
                <p className="py-2 text-sm">{formatNumber(s.stl.areaCm2, 1)} cm²</p>
              </L>
              <L label="Tahmini gram (plate başına)">
                <p className="py-2 text-sm font-semibold">{formatNumber(stlGrams(s.stl), 1)} g</p>
              </L>
              <L label="Infill (%)">
                <NumField value={s.stl.infillPct} onChange={(v) => updateStl({ infillPct: Math.min(100, v ?? 0) })} />
              </L>
              <L label="Duvar sayısı">
                <NumField value={s.stl.wallCount} onChange={(v) => updateStl({ wallCount: Math.round(v ?? 0) })} />
              </L>
              <L label="Yoğunluk (g/cm³)">
                <NumField value={s.stl.densityGcm3} onChange={(v) => updateStl({ densityGcm3: v ?? 1.24 })} />
              </L>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              Kabuk = yüzey × duvar kalınlığı (duvar × 0,42 mm), iç hacim infill oranında dolu sayılır. Destek dahil değildir.
            </p>
          </Section>
        ) : null}

        <Section
          title="Filament"
          right={
            <button
              type="button"
              className="text-sm font-medium text-blue-700 hover:underline"
              onClick={() =>
                setS((prev) => ({
                  ...prev,
                  filaments: [...prev.filaments, { slot: null, material: "PLA", colorHex: null, grams: 0, spoolId: null, pricePerKg: 0 }],
                }))
              }
            >
              + Satır ekle
            </button>
          }
        >
          {refData.spools.length === 0 && (
            <div className="mb-3">
              <Alert>Stokta makara yok. Kg fiyatını elle girin veya Filament sayfasından makara ekleyin.</Alert>
            </div>
          )}
          {freeRows.length > 0 && (
            <div className="mb-3">
              <Alert tone="red">
                Filament kg fiyatı 0: {freeRows.map((i) => `${s.filaments[i].grams} g ${s.filaments[i].material}`).join(", ")} maliyete
                eklenmiyor, fiyat gerçeğin çok altında çıkar. Makara seçin veya kg fiyatını girin (Utku'nun filamentiyse üstteki
                &quot;Utku için&quot; düğmesini kullanın).
              </Alert>
            </div>
          )}
          <div className="space-y-3">
            {s.filaments.map((f, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 rounded-md border border-gray-100 p-3 sm:grid-cols-[auto_1fr_120px_120px_auto] sm:items-end">
                <div className="flex items-center gap-2 sm:pb-2">
                  <span className="inline-block h-6 w-6 rounded-full border border-gray-300" style={{ backgroundColor: f.colorHex ?? "#e5e7eb" }} />
                  <span className="text-sm">
                    {f.slot != null ? `Slot ${f.slot}` : "Ek"} · {f.material}
                  </span>
                </div>
                <L label="Makara">
                  <select className={inputClass} value={f.spoolId ?? ""} onChange={(e) => pickSpool(i, e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Elle fiyat</option>
                    {refData.spools.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label} · {formatNumber(sp.remainingG, 0)} g · {money(sp.pricePerKg)}/kg
                      </option>
                    ))}
                  </select>
                </L>
                <L label="Gram (plate)">
                  {auto && i === 0 ? (
                    <p className="py-2 text-sm font-medium tabular-nums" title="Tabla başı ortalama, otomatik">
                      {formatNumber(eff.filaments[0]?.grams ?? 0, 1)} <span className="text-xs font-normal text-gray-500">oto</span>
                    </p>
                  ) : (
                    <NumField value={f.grams} onChange={(v) => updateFilament(i, { grams: Math.max(0, v ?? 0) })} />
                  )}
                </L>
                <L label={`${cur}/kg`}>
                  <NumField value={f.pricePerKg} onChange={(v) => updateFilament(i, { pricePerKg: Math.max(0, v ?? 0) })} />
                </L>
                <button
                  type="button"
                  className="text-sm text-red-700 hover:underline sm:pb-2"
                  onClick={() => setS((prev) => ({ ...prev, filaments: prev.filaments.filter((_, j) => j !== i) }))}
                >
                  Sil
                </button>
                {spoolShort(f.spoolId) && (
                  <p className="text-xs text-amber-700 sm:col-span-full">Bu makarada yeterli filament yok.</p>
                )}
              </div>
            ))}
          </div>
        </Section>

        <Section title="Makine, işçilik ve paylar">
          <div className={grid}>
            <L label="Hazırlık (dk, plate başına)">
              <NumField value={s.prepMin} onChange={(v) => set({ prepMin: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Son işlem (dk, adet başına)">
              <NumField value={s.postMinPerPiece} onChange={(v) => set({ postMinPerPiece: Math.max(0, v ?? 0) })} />
            </L>
            <L label={`Saatlik ücret (${cur})`}>
              <NumField value={s.laborHourlyRate} onChange={(v) => set({ laborHourlyRate: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Güç (W)">
              <NumField value={s.powerW} onChange={(v) => set({ powerW: Math.max(0, v ?? 0) })} />
            </L>
            <L label={`Elektrik (${cur}/kWh)`}>
              <NumField value={s.electricityTariff} onChange={(v) => set({ electricityTariff: Math.max(0, v ?? 0) })} />
            </L>
            <L label={`Yıpranma (${cur}/sa)`} hint="Aktif parçaların toplamı.">
              <NumField value={s.wearPerHour} onChange={(v) => set({ wearPerHour: Math.max(0, v ?? 0) })} />
            </L>
            <L label={`Amortisman (${cur}/sa)`}>
              <NumField value={s.depreciationPerHour} onChange={(v) => set({ depreciationPerHour: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Fire payı (%)">
              <NumField value={s.wastePct} onChange={(v) => set({ wastePct: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Başarısızlık riski (%)" hint={refData.failureRiskNote ?? undefined}>
              <NumField value={s.failureRiskPct} onChange={(v) => set({ failureRiskPct: Math.min(100, Math.max(0, v ?? 0)) })} />
            </L>
          </div>
        </Section>

        <Section
          title="Ek malzeme"
          right={
            <button
              type="button"
              className="text-sm font-medium text-blue-700 hover:underline"
              onClick={() => setS((prev) => ({ ...prev, extras: [...prev.extras, { name: "", cost: 0, perPiece: true }] }))}
            >
              + Kalem ekle
            </button>
          }
        >
          {s.extras.length === 0 ? (
            <p className="text-sm text-gray-500">Zımpara, boya, vida, mıknatıs vb. yok.</p>
          ) : (
            <div className="space-y-2">
              {s.extras.map((e, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_120px_auto_auto] sm:items-center">
                  <input
                    className={inputClass}
                    placeholder="Ad"
                    value={e.name}
                    onChange={(ev) =>
                      setS((prev) => ({ ...prev, extras: prev.extras.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)) }))
                    }
                  />
                  <NumField
                    value={e.cost}
                    ariaLabel="Tutar"
                    onChange={(v) =>
                      setS((prev) => ({ ...prev, extras: prev.extras.map((x, j) => (j === i ? { ...x, cost: Math.max(0, v ?? 0) } : x)) }))
                    }
                  />
                  <select
                    className={inputClass}
                    value={e.perPiece ? "piece" : "order"}
                    onChange={(ev) =>
                      setS((prev) => ({
                        ...prev,
                        extras: prev.extras.map((x, j) => (j === i ? { ...x, perPiece: ev.target.value === "piece" } : x)),
                      }))
                    }
                  >
                    <option value="piece">Adet başına</option>
                    <option value="order">Sipariş başına</option>
                  </select>
                  <button
                    type="button"
                    className="text-sm text-red-700 hover:underline"
                    onClick={() => setS((prev) => ({ ...prev, extras: prev.extras.filter((_, j) => j !== i) }))}
                  >
                    Sil
                  </button>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Satış">
          <div className={grid}>
            <L label={`Paketleme (${cur}, sipariş)`}>
              <NumField value={s.packagingCost} onChange={(v) => set({ packagingCost: Math.max(0, v ?? 0) })} />
            </L>
            <L label={`Kargo (${cur}, sipariş)`}>
              <NumField value={s.shippingCost} onChange={(v) => set({ shippingCost: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Platform">
              <select
                className={inputClass}
                value={s.platformId ?? ""}
                onChange={(e) => {
                  const p = refData.platforms.find((x) => x.id === Number(e.target.value)) ?? null;
                  setS((prev) => applyPlatform(prev, p));
                }}
              >
                <option value="">Platform yok</option>
                {refData.platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </L>
            <L label="Komisyon (%)">
              <NumField value={s.commissionPct} onChange={(v) => set({ commissionPct: Math.min(100, Math.max(0, v ?? 0)) })} />
            </L>
            <L label={`Sabit ücret (${cur}, sipariş)`}>
              <NumField value={s.commissionFixed} onChange={(v) => set({ commissionFixed: Math.max(0, v ?? 0) })} />
            </L>
            <L label="KDV / DPH">
              <div className="flex items-center gap-2">
                <input type="checkbox" className="h-4 w-4" checked={s.vatEnabled} onChange={(e) => set({ vatEnabled: e.target.checked })} />
                <NumField value={s.vatPct} onChange={(v) => set({ vatPct: Math.min(100, Math.max(0, v ?? 0)) })} ariaLabel="KDV oranı" />
                <span className="text-sm text-gray-500">%</span>
              </div>
            </L>
          </div>
        </Section>

        <Section title="Fiyatlandırma">
          <div className={grid}>
            <L label="Minimum çarpan">
              <NumField value={s.multiplierMin} onChange={(v) => set({ multiplierMin: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Normal çarpan">
              <NumField value={s.multiplierNormal} onChange={(v) => set({ multiplierNormal: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Premium çarpan">
              <NumField value={s.multiplierPremium} onChange={(v) => set({ multiplierPremium: Math.max(0, v ?? 0) })} />
            </L>
            <L label="Hedef kâr marjı (%)" hint="KDV hariç gelire göre.">
              <NumField
                value={s.targetMarginPct}
                allowNull
                placeholder="ör. 40"
                onChange={(v) => set({ targetMarginPct: v == null ? null : Math.min(99, v) })}
              />
            </L>
            <L label={`Özel birim fiyat (${cur})`}>
              <NumField value={s.customUnitPrice} allowNull placeholder="Elle fiyat" onChange={(v) => set({ customUnitPrice: v })} />
            </L>
            <L label="Yuvarlama">
              <select className={inputClass} value={s.roundingMode} onChange={(e) => set({ roundingMode: e.target.value })}>
                {ROUNDING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {ROUNDING_MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </L>
          </div>
        </Section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <section className={box}>
          <h2 className="mb-2 font-semibold">Maliyet</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              {cost.lines.map((l) => (
                <tr key={l.key} className={l.amount === 0 ? "text-gray-400" : ""}>
                  <td className="py-1.5">{l.label}</td>
                  <td className="py-1.5 text-right tabular-nums">{money(l.amount)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Toplam maliyet</td>
                <td className="py-2 text-right tabular-nums">{money(cost.totalCost)}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-gray-600">Birim maliyet ({cost.quantity} adet)</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{money(cost.unitTotalCost)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-500">
            {cost.plates} plate · {formatHours(cost.printHours)} · {formatNumber(cost.filamentGrams, 1)} g filament
          </p>
        </section>

        {allPlates && (
          <section className={box}>
            <h2 className="mb-1 font-semibold">Tüm plateler ({allPlates.rows.length})</h2>
            <p className="mb-2 text-xs text-gray-500">
              Hepsi birlikte {allPlates.sets > 1 ? `${allPlates.sets} set` : "1 set"} · fiyat seçili kademeye göre. Satıra tıkla: o plate&apos;i aç.
            </p>
            <table className="w-full text-sm">
              <thead className="text-xs text-gray-500">
                <tr>
                  <th className="py-1 text-left font-normal">Plate</th>
                  <th className="py-1 text-right font-normal">Süre · g</th>
                  <th className="py-1 text-right font-normal">Maliyet</th>
                  <th className="py-1 text-right font-normal">Fiyat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {allPlates.rows.map((r) => (
                  <tr
                    key={r.index}
                    className={`cursor-pointer hover:bg-gray-50 ${r.index === s.plateIndex ? "font-medium text-blue-700" : ""}`}
                    onClick={() => {
                      const p = refData.plates.find((x) => x.index === r.index);
                      if (p) setS((prev) => applyPlate(prev, p, refData.spools));
                    }}
                  >
                    <td className="py-1.5">{r.index}</td>
                    <td className="py-1.5 text-right tabular-nums whitespace-nowrap">
                      {formatHours(r.printHours)} · {formatNumber(r.grams, 0)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{money(r.productionCost)}</td>
                    <td className="py-1.5 text-right tabular-nums">{r.price ? money(r.price.grossTotal) : "-"}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="py-2">Toplam</td>
                  <td className="py-2 text-right tabular-nums whitespace-nowrap">
                    {formatHours(allPlates.printHours)} · {formatNumber(allPlates.grams, 0)}
                  </td>
                  <td className="py-2 text-right tabular-nums">{money(allPlates.totalCost)}</td>
                  <td className="py-2 text-right tabular-nums">{allPlates.selected ? money(allPlates.selected.grossTotal) : "-"}</td>
                </tr>
              </tbody>
            </table>
            {allPlates.fulfillmentCost > 0 && (
              <p className="mt-1 text-xs text-gray-500">Toplam maliyete paketleme/kargo bir kez eklendi ({money(allPlates.fulfillmentCost)}).</p>
            )}
            <div className="mt-3 space-y-1">
              {allPlates.options.map((o) => (
                <div
                  key={o.tier}
                  className={`flex items-center justify-between rounded-md border px-3 py-1.5 text-sm ${
                    o.tier === allPlates.selected?.tier ? "border-blue-500 bg-blue-50" : "border-gray-200"
                  }`}
                >
                  <span>{o.label}</span>
                  <span className="text-right">
                    <span className="font-semibold tabular-nums">{money(o.grossTotal)}</span>
                    <span className={`ml-2 text-xs ${o.profit < 0 ? "text-red-700" : "text-green-700"}`}>kâr {money(o.profit)}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className={box}>
          <h2 className="mb-2 font-semibold">Satış fiyatı</h2>
          <div className="space-y-2">
            {options.map((o) => (
              <label
                key={o.tier}
                className={`block cursor-pointer rounded-md border p-3 ${s.selectedTier === o.tier ? "border-blue-500 bg-blue-50" : "border-gray-200"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="radio"
                      name="tier"
                      checked={s.selectedTier === o.tier}
                      onChange={() => set({ selectedTier: o.tier as PriceTier })}
                    />
                    {o.label}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">{money(o.unitPrice)}</span>
                </div>
                <p className="mt-1 text-xs text-gray-600">
                  Toplam {money(o.grossTotal)}
                  {o.vat > 0 && ` · KDV ${money(o.vat)}`}
                  {o.commission > 0 && ` · Komisyon ${money(o.commission)}`}
                </p>
                <p className={`text-xs font-medium ${o.profit < 0 ? "text-red-700" : "text-green-700"}`}>
                  Net kâr {money(o.profit)} · Marj {formatPct(o.marginPct, 1)}
                </p>
              </label>
            ))}
            {s.targetMarginPct != null && !options.some((o) => o.tier === "MARGIN") && (
              <p className="text-xs text-red-700">Bu komisyonla hedef marja ulaşılamıyor.</p>
            )}
          </div>
        </section>

        <section className={box}>
          <h2 className="mb-2 font-semibold">{quoteId ? "Teklifi güncelle" : "Teklif olarak kaydet"}</h2>
          <div className="space-y-2">
            <L label="Teklif adı">
              <input className={inputClass} value={s.name} onChange={(e) => set({ name: e.target.value })} />
            </L>
            <L label="Müşteri">
              <input className={inputClass} value={s.customer} onChange={(e) => set({ customer: e.target.value })} />
            </L>
            <L label="Not">
              <textarea className={inputClass} rows={2} value={s.notes} onChange={(e) => set({ notes: e.target.value })} />
            </L>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button type="button" className={`${buttonClass.primary} disabled:opacity-50`} disabled={pending || !selected} onClick={save}>
                {pending ? "Kaydediliyor…" : "Kaydet"}
              </button>
              {saveMsg && <p className={`text-sm ${saveMsg.ok ? "text-green-700" : "text-red-600"}`}>{saveMsg.text}</p>}
            </div>
            {selected && (
              <p className="text-xs text-gray-500">
                Seçili: {selected.label}, birim {money(selected.unitPrice)}
              </p>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
