"use client";

import { useState } from "react";

export interface BarDatum {
  label: string;
  value: number;
}

/**
 * Tek serili aylık çubuk grafik. Tek renk, ince çubuklar, 0 tabanlı tek eksen.
 * Üzerine gelince değer gösterilir; son değer ve en yüksek değer etiketlenir; tablo görünümü vardır.
 */
export function BarChart({ title, data, unit }: { title: string; data: BarDatum[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const fmt = (v: number) =>
    `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: Math.abs(v) < 100 ? 1 : 0 }).format(v)} ${unit}`;

  const W = 600;
  const H = 180;
  const padL = 8;
  const padR = 8;
  const padT = 22;
  const padB = 22;
  const dataMax = Math.max(0, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  // Hepsi 0 ise taban altta dursun
  const max = dataMax === 0 && min === 0 ? 1 : dataMax;
  const span = max - min || 1;
  const y = (v: number) => padT + ((max - v) / span) * (H - padT - padB);
  const zero = y(0);
  const step = (W - padL - padR) / Math.max(1, data.length);
  const barW = Math.max(4, Math.min(28, step * 0.55));
  const maxIdx = data.reduce((bi, d, i) => (d.value > data[bi].value ? i : bi), 0);
  const last = data.length - 1;
  const total = data.reduce((a, d) => a + d.value, 0);
  const shown = hover ?? null;

  return (
    <figure className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <figcaption className="text-sm font-semibold">{title}</figcaption>
        <button type="button" className="text-xs text-blue-700 hover:underline" onClick={() => setTable((t) => !t)}>
          {table ? "Grafik" : "Tablo"}
        </button>
      </div>
      <p className="mt-0.5 text-xs text-gray-500">
        {shown != null ? `${data[shown].label}: ${fmt(data[shown].value)}` : `12 ay toplamı: ${fmt(total)}`}
      </p>
      {table ? (
        <table className="mt-2 w-full text-sm">
          <tbody className="divide-y divide-gray-100">
            {data.map((d) => (
              <tr key={d.label}>
                <td className="py-1 text-gray-600">{d.label}</td>
                <td className="py-1 text-right tabular-nums">{fmt(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
          <line x1={padL} x2={W - padR} y1={zero} y2={zero} stroke="var(--color-gray-300, #d1d5db)" strokeWidth={1} />
          {data.map((d, i) => {
            const cx = padL + step * i + step / 2;
            const top = y(Math.max(0, d.value));
            const h = Math.abs(y(d.value) - zero);
            const r = Math.min(4, barW / 2, h / 2);
            const neg = d.value < 0;
            // Veri ucu yuvarlak, taban düz
            const path =
              h <= 0
                ? ""
                : neg
                  ? `M${cx - barW / 2},${zero} h${barW} v${h - r} q0,${r} ${-r},${r} h${-(barW - 2 * r)} q${-r},0 ${-r},${-r} z`
                  : `M${cx - barW / 2},${zero} v${-(h - r)} q0,${-r} ${r},${-r} h${barW - 2 * r} q${r},0 ${r},${r} v${h - r} z`;
            const label = (i === last || i === maxIdx) && d.value !== 0;
            return (
              <g key={d.label} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${d.label}: ${fmt(d.value)}`}>
                <rect x={cx - step / 2} y={0} width={step} height={H} fill="transparent" />
                {hover === i && <rect x={cx - step / 2 + 1} y={padT - 4} width={step - 2} height={H - padT - padB + 8} fill="var(--color-gray-100, #f3f4f6)" rx={4} />}
                {path && <path d={path} fill={hover == null || hover === i ? "var(--color-blue-600, #2563eb)" : "var(--color-blue-300, #93c5fd)"} />}
                {label && (
                  <text x={cx} y={neg ? y(d.value) + 12 : top - 6} textAnchor="middle" fontSize={13} fill="var(--color-gray-700, #374151)">
                    {fmt(d.value)}
                  </text>
                )}
                {(i % 2 === last % 2 || data.length <= 6) && (
                  <text x={cx} y={H - 6} textAnchor="middle" fontSize={13} fill="var(--color-gray-500, #6b7280)">
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
