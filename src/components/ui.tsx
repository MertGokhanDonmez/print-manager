// Hook kullanmayan, hem sunucu hem istemci bileşenlerinde kullanılabilen parçalar.
import Link from "next/link";
import type { ReactNode } from "react";
import type { LifeLevel } from "@/lib/cost/wear";

export const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export const buttonClass = {
  primary:
    "inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700",
  secondary:
    "inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50",
  danger:
    "inline-flex items-center justify-center rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50",
} as const;

export type ButtonVariant = keyof typeof buttonClass;

export const formGrid = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  actions,
  className = "",
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-lg border border-gray-200 bg-white p-4 shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

const badgeColors = {
  gray: "bg-gray-100 text-gray-700",
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800",
  blue: "bg-blue-100 text-blue-800",
  pink: "bg-pink-100 text-pink-800",
} as const;

/** Utku için yapılan baskı/teklif işareti */
export function UtkuBadge() {
  return <Badge color="pink">Utku ❤️</Badge>;
}

export function Badge({ color = "gray", children }: { color?: keyof typeof badgeColors; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${badgeColors[color]}`}>
      {children}
    </span>
  );
}

export function LifeBadge({ level }: { level: LifeLevel }) {
  if (level === "over") return <Badge color="red">Ömrü doldu</Badge>;
  if (level === "warn") return <Badge color="amber">Değişim yaklaşıyor</Badge>;
  if (level === "ok") return <Badge color="green">İyi</Badge>;
  return null;
}

export function ProgressBar({ pct, level }: { pct: number; level: LifeLevel }) {
  const width = Math.min(100, Math.max(0, pct));
  const color = level === "over" ? "bg-red-500" : level === "warn" ? "bg-amber-500" : "bg-green-500";
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-gray-200"
      role="progressbar"
      aria-valuenow={Math.round(width)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`h-full ${color}`} style={{ width: `${width}%` }} />
    </div>
  );
}

export function Alert({ tone = "amber", children }: { tone?: "amber" | "red" | "blue"; children: ReactNode }) {
  const cls =
    tone === "red"
      ? "border-red-200 bg-red-50 text-red-800"
      : tone === "blue"
        ? "border-blue-200 bg-blue-50 text-blue-800"
        : "border-amber-200 bg-amber-50 text-amber-900";
  return <div className={`rounded-md border px-3 py-2 text-sm ${cls}`}>{children}</div>;
}

export function LinkButton({
  href,
  variant = "primary",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass[variant]}>
      {children}
    </Link>
  );
}

/** JavaScript gerektirmeyen açılır bölüm. */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="rounded-md border border-gray-200">
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium text-blue-700">{summary}</summary>
      <div className="border-t border-gray-200 p-3">{children}</div>
    </details>
  );
}

/** Ondalık için virgül veya nokta kabul eden metin kutusu. */
export function NumberInput({
  name,
  defaultValue,
  placeholder,
}: {
  name: string;
  defaultValue?: number | null;
  placeholder?: string;
}) {
  return (
    <input
      name={name}
      inputMode="decimal"
      autoComplete="off"
      defaultValue={defaultValue ?? ""}
      placeholder={placeholder}
      className={inputClass}
    />
  );
}
