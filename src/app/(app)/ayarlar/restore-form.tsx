"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, inputClass } from "@/components/ui";

export function RestoreForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        setMsg(null);
        try {
          const res = await fetch("/api/yedek", { method: "POST", body: new FormData(form) });
          const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; counts?: Record<string, number>; files?: number };
          if (!res.ok || !body.ok) setMsg({ ok: false, text: body.error ?? "Geri yükleme başarısız." });
          else {
            const n = Object.values(body.counts ?? {}).reduce((a, b) => a + b, 0);
            setMsg({ ok: true, text: `Geri yüklendi (${n} kayıt${body.files ? `, ${body.files} dosya` : ""}).` });
            form.reset();
            router.refresh();
          }
        } catch {
          setMsg({ ok: false, text: "Geri yükleme başarısız." });
        } finally {
          setBusy(false);
        }
      }}
    >
      <input type="file" name="file" accept=".json,.zip" className="block text-sm" required />
      <label className="block">
        <span className="text-xs text-gray-600">Mevcut tüm veri silinip yedekteki veri yüklenecek. Onay için EVET yazın:</span>
        <input name="confirm" className={`${inputClass} mt-1 max-w-[10rem]`} autoComplete="off" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={`${buttonClass.danger} disabled:opacity-50`} disabled={busy}>
          {busy ? "Yükleniyor…" : "Yedeği geri yükle"}
        </button>
        {msg && <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
