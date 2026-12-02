"use client";

import { useState } from "react";
import type { ChoiceGroup } from "@/lib/brands";
import { inputClass } from "./ui";

const OTHER = "__other__";

/**
 * Açılır listeden seçim; listede yoksa "Diğer" ile serbest yazı.
 * Formdaki değer `name` adlı gizli alandan gönderilir.
 */
export function ChoiceInput({
  name,
  groups,
  defaultValue,
  placeholder = "Seçin",
  otherLabel = "Diğer (yaz)",
}: {
  name: string;
  groups: ChoiceGroup[];
  defaultValue: string;
  placeholder?: string;
  otherLabel?: string;
}) {
  const all = groups.flatMap((g) => g.options);
  const known = all.find((o) => o.toLowerCase() === defaultValue.trim().toLowerCase());
  const [choice, setChoice] = useState(known ?? (defaultValue.trim() ? OTHER : ""));
  const [custom, setCustom] = useState(known ? "" : defaultValue);
  const value = choice === OTHER ? custom : choice;

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={value} />
      <select className={inputClass} value={choice} onChange={(e) => setChoice(e.target.value)}>
        <option value="">{placeholder}</option>
        {groups.length === 1
          ? groups[0].options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))
          : groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </optgroup>
            ))}
        <option value={OTHER}>{otherLabel}</option>
      </select>
      {choice === OTHER && (
        <input className={inputClass} value={custom} autoFocus placeholder="Yazın" onChange={(e) => setCustom(e.target.value)} />
      )}
    </div>
  );
}
