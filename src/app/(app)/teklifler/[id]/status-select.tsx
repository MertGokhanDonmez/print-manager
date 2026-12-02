"use client";

import { useState, useTransition } from "react";
import { inputClass } from "@/components/ui";
import { QUOTE_STATUSES, QUOTE_STATUS_LABELS } from "@/lib/types";
import { setQuoteStatus } from "../actions";

export function StatusSelect({ quoteId, value }: { quoteId: number; value: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <select
        className={`${inputClass} max-w-xs`}
        defaultValue={value}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value;
          startTransition(async () => {
            const r = await setQuoteStatus(quoteId, v);
            setError(r.ok ? null : (r.message ?? "Hata"));
          });
        }}
      >
        {QUOTE_STATUSES.map((s) => (
          <option key={s} value={s}>
            {QUOTE_STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
