export function SpoolSwatch({ color, size = "md" }: { color: string | null; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-10 w-10" : "h-6 w-6";
  return (
    <span
      className={`inline-block shrink-0 rounded-full border border-gray-300 ${cls}`}
      style={{ backgroundColor: color ?? "#e5e7eb" }}
      aria-hidden
    />
  );
}

export function spoolTitle(s: { brand: string; material: string; colorName: string }) {
  return `${s.brand} ${s.material} ${s.colorName}`;
}
