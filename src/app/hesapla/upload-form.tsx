"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui";

export function UploadForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/models", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { id?: number; error?: string };
      if (!res.ok || body.id == null) {
        setError(body.error ?? "Dosya yüklenemedi.");
        return;
      }
      router.push(`/hesapla/model/${body.id}`);
    } catch {
      setError("Dosya yüklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`rounded-lg border-2 border-dashed p-6 text-center ${drag ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-white"}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f) upload(f);
      }}
    >
      <p className="text-sm text-gray-700">
        Bambu Studio&apos;dan <strong>.gcode.3mf</strong> veya <strong>.gcode</strong>, ya da <strong>.stl</strong> (tahmin)
      </p>
      <input
        ref={input}
        type="file"
        accept=".3mf,.gcode,.stl"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      <button type="button" className={`${buttonClass.primary} mt-3 disabled:opacity-50`} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Yükleniyor…" : "Dosya seç"}
      </button>
      <p className="mt-2 text-xs text-gray-500">veya dosyayı buraya sürükleyin</p>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
