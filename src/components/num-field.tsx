"use client";

import { useEffect, useState } from "react";
import { inputClass } from "./ui";

function parse(text: string): number | null {
  const t = text.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const show = (v: number | null) => (v == null ? "" : String(Math.round(v * 10000) / 10000));

/** Kontrollü sayı kutusu: virgül/nokta kabul eder, yazarken metni bozmaz. */
export function NumField({
  value,
  onChange,
  allowNull = false,
  placeholder,
  className,
  ariaLabel,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  allowNull?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(show(value));

  useEffect(() => {
    setText((t) => (parse(t) === value ? t : show(value)));
  }, [value]);

  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      aria-label={ariaLabel}
      placeholder={placeholder}
      className={className ?? inputClass}
      value={text}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        const n = parse(t);
        if (n != null) onChange(n);
        else if (t.trim() === "" && allowNull) onChange(null);
      }}
      onBlur={() => {
        if (parse(text) == null && !allowNull) setText(show(value));
      }}
    />
  );
}
