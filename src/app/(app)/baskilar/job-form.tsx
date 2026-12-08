"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { NumField } from "@/components/num-field";
import { Alert, buttonClass, inputClass } from "@/components/ui";
import type { RefPrinter, RefSpool } from "@/lib/cost/calc-ref";
import { jobCost } from "@/lib/cost/records";
import { formatHours, formatMoney, formatNumber } from "@/lib/format";
import { JOB_STATUSES, JOB_STATUS_LABELS, type JobStatus } from "@/lib/types";
import { saveJob } from "./actions";

export interface JobFormInit {
  printerId: number;
  name: string;
  startedAt: string;
  durationSec: number;
  status: JobStatus;
  piecesProduced: number;
  quoteId: number | null;
  modelFileId: number | null;
  notes: string;
  forUtku: boolean;
  filaments: { spoolId: number | null; grams: number; hint: string | null }[];
}

const box = "rounded-lg border border-gray-200 bg-white p-4 shadow-sm";

export function JobForm({
  init,
  printers,
  spools,
  tariff,
  currency,
}: {
  init: JobFormInit;
  printers: RefPrinter[];
  spools: RefSpool[];
  tariff: number;
  currency: string;
}) {
  const router = useRouter();
  const [f, setF] = useState(init);
  const [planned] = useState(() => ({ durationSec: init.durationSec, grams: init.filaments.map((x) => x.grams), pieces: init.piecesProduced }));
  const [donePct, setDonePct] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const money = (v: number) => formatMoney(v, currency);
  const set = (p: Partial<JobFormInit>) => setF((prev) => ({ ...prev, ...p }));

  const printer = printers.find((p) => p.id === f.printerId) ?? null;
  const cost = useMemo(
    () =>
      jobCost({
        hours: f.durationSec / 3600,
        filaments: f.filaments.map((x) => ({ grams: x.grams, pricePerKg: f.forUtku ? 0 : (spools.find((s) => s.id === x.spoolId)?.pricePerKg ?? 0) })),
        powerW: printer?.powerW ?? 0,
        electricityTariff: f.forUtku ? 0 : tariff,
        wearPerHour: printer?.wearPerHour ?? 0,
        depreciationPerHour: printer?.depreciationPerHour ?? 0,
      }),
    [f, printer, spools, tariff],
  );

  const hours = Math.floor(f.durationSec / 3600);
  const minutes = Math.round((f.durationSec % 3600) / 60);
  const setTime = (h: number, m: number) => set({ durationSec: Math.max(0, h) * 3600 + Math.max(0, m) * 60 });

  const applyPct = (pct: number | null) => {
    setDonePct(pct);
    if (pct == null) return;
    const k = Math.min(100, Math.max(0, pct)) / 100;
    setF((prev) => ({
      ...prev,
      durationSec: Math.round((planned.durationSec * k) / 60) * 60,
      filaments: prev.filaments.map((x, i) => ({ ...x, grams: Math.round((planned.grams[i] ?? x.grams) * k * 100) / 100 })),
    }));
  };

  const submit = () => {
    setMsg(null);
    start(async () => {
      const res = await saveJob({
        ...f,
        notes: f.notes.trim() || null,
        filaments: f.filaments.filter((x) => x.grams > 0 || x.spoolId != null).map((x) => ({ spoolId: x.spoolId ?? 0, grams: x.grams })),
      });
      if (res.ok && res.redirectTo) router.push(res.redirectTo);
      else setMsg(res.message ?? "Hata");
    });
  };

  const failed = f.status !== "SUCCESS";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <button
          type="button"
          aria-pressed={f.forUtku}
          onClick={() => set({ forUtku: !f.forUtku })}
          className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left shadow-sm transition-colors ${
            f.forUtku ? "border-pink-400 bg-pink-50 text-pink-800" : "border-gray-200 bg-white text-gray-700 hover:border-pink-300"
          }`}
        >
          <span>
            <span className="font-semibold">Utku için ❤️</span>
            <span className="block text-xs opacity-80">
              {f.forUtku ? "Açık: filament ve elektrik maliyete eklenmiyor, stok yine düşülür." : "Seçersen filament ve elektrik maliyete eklenmez."}
            </span>
          </span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${f.forUtku ? "bg-pink-200 text-pink-900" : "bg-gray-100 text-gray-600"}`}>
            {f.forUtku ? "Açık" : "Kapalı"}
          </span>
        </button>
        <section className={box}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="text-sm font-medium text-gray-700">Ad</span>
              <input className={`${inputClass} mt-1`} value={f.name} onChange={(e) => set({ name: e.target.value })} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Tarih</span>
              <input type="date" className={`${inputClass} mt-1`} value={f.startedAt} onChange={(e) => set({ startedAt: e.target.value })} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Yazıcı</span>
              <select className={`${inputClass} mt-1`} value={f.printerId} onChange={(e) => set({ printerId: Number(e.target.value) })}>
                {printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Sonuç</span>
              <select
                className={`${inputClass} mt-1`}
                value={f.status}
                onChange={(e) => {
                  const status = e.target.value as JobStatus;
                  set({ status, piecesProduced: status === "SUCCESS" ? planned.pieces : 0 });
                  if (status === "SUCCESS") applyPct(100);
                }}
              >
                {JOB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {JOB_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Sağlam çıkan adet</span>
              <div className="mt-1">
                <NumField value={f.piecesProduced} onChange={(v) => set({ piecesProduced: Math.max(0, Math.round(v ?? 0)) })} />
              </div>
            </label>
          </div>

          {failed && (
            <div className="mt-3 space-y-2">
              <Alert>Yarıda kalan baskıda gerçekleşen süreyi ve harcanan gramı girin. Planlanan değerlerden yüzdeyle de doldurabilirsiniz.</Alert>
              <label className="flex items-center gap-2 text-sm">
                <span>Durduğu yer (%)</span>
                <span className="w-24">
                  <NumField value={donePct} allowNull placeholder="ör. 40" onChange={applyPct} />
                </span>
                <span className="text-xs text-gray-500">
                  Plan: {formatHours(planned.durationSec / 3600)}, {formatNumber(planned.grams.reduce((a, b) => a + b, 0), 1)} g
                </span>
              </label>
            </div>
          )}

          <div className="mt-3">
            <span className="text-sm font-medium text-gray-700">Süre</span>
            <div className="mt-1 flex max-w-xs items-center gap-2">
              <NumField value={hours} onChange={(v) => setTime(v ?? 0, minutes)} ariaLabel="Saat" />
              <span className="text-sm text-gray-500">sa</span>
              <NumField value={minutes} onChange={(v) => setTime(hours, v ?? 0)} ariaLabel="Dakika" />
              <span className="text-sm text-gray-500">dk</span>
            </div>
          </div>
        </section>

        <section className={box}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Harcanan filament</h2>
            <button
              type="button"
              className="text-sm font-medium text-blue-700 hover:underline"
              onClick={() => setF((p) => ({ ...p, filaments: [...p.filaments, { spoolId: null, grams: 0, hint: null }] }))}
            >
              + Satır ekle
            </button>
          </div>
          {spools.length === 0 && <Alert>Stokta makara yok. Önce Filament sayfasından makara ekleyin.</Alert>}
          <div className="space-y-2">
            {f.filaments.map((x, i) => {
              const sp = spools.find((s) => s.id === x.spoolId);
              const total = f.filaments.filter((y) => y.spoolId === x.spoolId).reduce((a, y) => a + y.grams, 0);
              return (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_120px_auto] sm:items-end">
                  <label className="block">
                    <span className="text-xs text-gray-500">{x.hint ?? "Makara"}</span>
                    <select
                      className={`${inputClass} mt-1`}
                      value={x.spoolId ?? ""}
                      onChange={(e) =>
                        setF((p) => ({
                          ...p,
                          filaments: p.filaments.map((y, j) => (j === i ? { ...y, spoolId: e.target.value ? Number(e.target.value) : null } : y)),
                        }))
                      }
                    >
                      <option value="">Makara seçin</option>
                      {spools.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label} · {formatNumber(s.remainingG, 0)} g kaldı
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-500">Gram</span>
                    <div className="mt-1">
                      <NumField
                        value={x.grams}
                        onChange={(v) =>
                          setF((p) => ({ ...p, filaments: p.filaments.map((y, j) => (j === i ? { ...y, grams: Math.max(0, v ?? 0) } : y)) }))
                        }
                      />
                    </div>
                  </label>
                  <button
                    type="button"
                    className="text-sm text-red-700 hover:underline sm:pb-2"
                    onClick={() => setF((p) => ({ ...p, filaments: p.filaments.filter((_, j) => j !== i) }))}
                  >
                    Sil
                  </button>
                  {sp && total > sp.remainingG && (
                    <p className="text-xs text-amber-700 sm:col-span-full">
                      Makarada kayıtlı {formatNumber(sp.remainingG, 0)} g var; stok eksiye düşecek. Tartıyla stoğu düzeltmeniz gerekebilir.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className={box}>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Not</span>
            <textarea className={`${inputClass} mt-1`} rows={2} value={f.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <section className={box}>
          <h2 className="mb-2 font-semibold">Gerçekleşen maliyet</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              <tr>
                <td className="py-1.5">Filament</td>
                <td className="py-1.5 text-right tabular-nums">{money(cost.filament)}</td>
              </tr>
              <tr>
                <td className="py-1.5">Elektrik</td>
                <td className="py-1.5 text-right tabular-nums">{money(cost.electricity)}</td>
              </tr>
              <tr>
                <td className="py-1.5">Parça yıpranması</td>
                <td className="py-1.5 text-right tabular-nums">{money(cost.wear)}</td>
              </tr>
              <tr>
                <td className="py-1.5">Amortisman</td>
                <td className="py-1.5 text-right tabular-nums">{money(cost.depreciation)}</td>
              </tr>
              <tr className="font-semibold">
                <td className="py-2">Toplam</td>
                <td className="py-2 text-right tabular-nums">{money(cost.total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-500">İşçilik dahil değil. Kayıtta yazıcı saati, parça kullanımı ve stok otomatik güncellenir.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className={`${buttonClass.primary} disabled:opacity-50`} disabled={pending} onClick={submit}>
              {pending ? "Kaydediliyor…" : "Baskıyı kaydet"}
            </button>
            {msg && <p className="text-sm text-red-600">{msg}</p>}
          </div>
        </section>
      </aside>
    </div>
  );
}
