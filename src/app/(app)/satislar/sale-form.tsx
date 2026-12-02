"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { NumField } from "@/components/num-field";
import { buttonClass, inputClass } from "@/components/ui";
import type { RefPlatform } from "@/lib/cost/calc-ref";
import { saleProfit } from "@/lib/cost/records";
import { formatMoney, formatPct } from "@/lib/format";
import { saveSale } from "./actions";

export interface SaleFormInit {
  soldAt: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  shippingCharged: number;
  shippingCost: number;
  packagingCost: number;
  platformId: number | null;
  commissionPct: number;
  commissionFixed: number;
  vatEnabled: boolean;
  vatPct: number;
  customer: string;
  notes: string;
  quoteId: number | null;
  printJobId: number | null;
}

const box = "rounded-lg border border-gray-200 bg-white p-4 shadow-sm";

function L({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </label>
  );
}

export function SaleForm({
  init,
  platforms,
  currency,
  costHint,
}: {
  init: SaleFormInit;
  platforms: RefPlatform[];
  currency: string;
  costHint: string;
}) {
  const router = useRouter();
  const [s, setS] = useState(init);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const set = (p: Partial<SaleFormInit>) => setS((prev) => ({ ...prev, ...p }));
  const money = (v: number) => formatMoney(v, currency);
  const nn = (v: number | null) => Math.max(0, v ?? 0);

  const r = useMemo(
    () =>
      saleProfit({
        quantity: s.quantity,
        unitPrice: s.unitPrice,
        shippingCharged: s.shippingCharged,
        vatPct: s.vatEnabled ? s.vatPct : null,
        commissionPct: s.commissionPct,
        commissionFixed: s.commissionFixed,
        costBasis: s.unitCost * s.quantity,
        shippingCost: s.shippingCost,
        packagingCost: s.packagingCost,
      }),
    [s],
  );

  const submit = () => {
    setMsg(null);
    start(async () => {
      const res = await saveSale({ ...s, customer: s.customer.trim() || null, notes: s.notes.trim() || null });
      if (res.ok && res.redirectTo) router.push(res.redirectTo);
      else setMsg(res.message ?? "Hata");
    });
  };

  const grid = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <section className={box}>
          <div className={grid}>
            <L label="Tarih">
              <input type="date" className={inputClass} value={s.soldAt} onChange={(e) => set({ soldAt: e.target.value })} />
            </L>
            <L label="Adet">
              <NumField value={s.quantity} onChange={(v) => set({ quantity: Math.max(1, Math.round(v ?? 1)) })} />
            </L>
            <L label={`Birim satış fiyatı (${currency})`} hint={s.vatEnabled ? "KDV dahil" : undefined}>
              <NumField value={s.unitPrice} onChange={(v) => set({ unitPrice: nn(v) })} />
            </L>
            <L label={`Birim üretim maliyeti (${currency})`} hint={costHint}>
              <NumField value={s.unitCost} onChange={(v) => set({ unitCost: nn(v) })} />
            </L>
            <L label="Müşteri">
              <input className={inputClass} value={s.customer} onChange={(e) => set({ customer: e.target.value })} />
            </L>
          </div>
        </section>
        <section className={box}>
          <div className={grid}>
            <L label="Platform">
              <select
                className={inputClass}
                value={s.platformId ?? ""}
                onChange={(e) => {
                  const p = platforms.find((x) => x.id === Number(e.target.value)) ?? null;
                  set({ platformId: p?.id ?? null, commissionPct: p?.commissionPct ?? 0, commissionFixed: p?.commissionFixed ?? 0 });
                }}
              >
                <option value="">Platform yok</option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </L>
            <L label="Komisyon (%)">
              <NumField value={s.commissionPct} onChange={(v) => set({ commissionPct: Math.min(100, nn(v)) })} />
            </L>
            <L label={`Sabit ücret (${currency})`}>
              <NumField value={s.commissionFixed} onChange={(v) => set({ commissionFixed: nn(v) })} />
            </L>
            <L label={`Müşteriden alınan kargo (${currency})`}>
              <NumField value={s.shippingCharged} onChange={(v) => set({ shippingCharged: nn(v) })} />
            </L>
            <L label={`Ödenen kargo (${currency})`}>
              <NumField value={s.shippingCost} onChange={(v) => set({ shippingCost: nn(v) })} />
            </L>
            <L label={`Paketleme (${currency})`}>
              <NumField value={s.packagingCost} onChange={(v) => set({ packagingCost: nn(v) })} />
            </L>
            <L label="KDV / DPH">
              <div className="flex items-center gap-2">
                <input type="checkbox" className="h-4 w-4" checked={s.vatEnabled} onChange={(e) => set({ vatEnabled: e.target.checked })} />
                <NumField value={s.vatPct} onChange={(v) => set({ vatPct: Math.min(100, nn(v)) })} ariaLabel="KDV oranı" />
                <span className="text-sm text-gray-500">%</span>
              </div>
            </L>
          </div>
        </section>
        <section className={box}>
          <L label="Not">
            <textarea className={inputClass} rows={2} value={s.notes} onChange={(e) => set({ notes: e.target.value })} />
          </L>
        </section>
      </div>
      <aside className="lg:sticky lg:top-4 lg:self-start">
        <section className={box}>
          <h2 className="mb-2 font-semibold">Gerçek kâr</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              <tr>
                <td className="py-1.5">Tahsilat</td>
                <td className="py-1.5 text-right tabular-nums">{money(r.revenue)}</td>
              </tr>
              <tr>
                <td className="py-1.5">KDV</td>
                <td className="py-1.5 text-right tabular-nums">−{money(r.vatAmount)}</td>
              </tr>
              <tr>
                <td className="py-1.5">Komisyon</td>
                <td className="py-1.5 text-right tabular-nums">−{money(r.commission)}</td>
              </tr>
              <tr>
                <td className="py-1.5">Üretim maliyeti</td>
                <td className="py-1.5 text-right tabular-nums">−{money(s.unitCost * s.quantity)}</td>
              </tr>
              <tr>
                <td className="py-1.5">Kargo + paketleme</td>
                <td className="py-1.5 text-right tabular-nums">−{money(s.shippingCost + s.packagingCost)}</td>
              </tr>
              <tr className={`font-semibold ${r.profit < 0 ? "text-red-700" : "text-green-700"}`}>
                <td className="py-2">Net kâr</td>
                <td className="py-2 text-right tabular-nums">{money(r.profit)}</td>
              </tr>
            </tbody>
          </table>
          {r.marginPct != null && <p className="text-xs text-gray-500">Marj {formatPct(r.marginPct, 1)} (KDV hariç gelire göre)</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className={`${buttonClass.primary} disabled:opacity-50`} disabled={pending} onClick={submit}>
              {pending ? "Kaydediliyor…" : "Satışı kaydet"}
            </button>
            {msg && <p className="text-sm text-red-600">{msg}</p>}
          </div>
        </section>
      </aside>
    </div>
  );
}
