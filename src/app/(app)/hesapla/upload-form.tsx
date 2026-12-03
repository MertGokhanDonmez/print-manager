"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui";

const isStl = (f: File) => f.name.toLowerCase().endsWith(".stl");

export function UploadForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function uploadOne(file: File): Promise<number> {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/models", { method: "POST", body: fd });
    const body = (await res.json().catch(() => ({}))) as { id?: number; error?: string };
    if (!res.ok || body.id == null) throw new Error(`${file.name}: ${body.error ?? "yüklenemedi."}`);
    return body.id;
  }

  async function upload(list: File[]) {
    if (list.length === 0) return;
    setError(null);
    if (list.length > 1 && !list.every(isStl)) {
      setError("Birden fazla dosya sadece STL için. 3MF ve G-code dosyalarını tek tek yükleyin.");
      return;
    }
    if (list.length > 100) {
      setError("En fazla 100 STL.");
      return;
    }
    try {
      // Aynı anda 4 dosya; sıra korunur
      const ids: number[] = new Array(list.length);
      let next = 0;
      let done = 0;
      setBusy(list.length > 1 ? `Yükleniyor 0/${list.length}…` : "Yükleniyor…");
      const worker = async () => {
        while (next < list.length) {
          const i = next++;
          ids[i] = await uploadOne(list[i]);
          done++;
          if (list.length > 1) setBusy(`Yükleniyor ${done}/${list.length}…`);
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, list.length) }, worker));
      setBusy("Açılıyor…");
      router.push(list.length === 1 ? `/hesapla/model/${ids[0]}` : `/hesapla/stl?ids=${ids.join(",")}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dosya yüklenemedi.");
      setBusy(null);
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
        upload(Array.from(e.dataTransfer.files));
      }}
    >
      <p className="text-sm text-gray-700">
        Bambu Studio&apos;dan <strong>.gcode.3mf</strong> veya <strong>.gcode</strong>, ya da bir veya birden fazla <strong>.stl</strong> (tahmin)
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept=".3mf,.gcode,.stl"
        className="hidden"
        onChange={(e) => {
          upload(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <button type="button" className={`${buttonClass.primary} mt-3 disabled:opacity-50`} disabled={busy != null} onClick={() => input.current?.click()}>
        {busy ?? "Dosya seç"}
      </button>
      <p className="mt-2 text-xs text-gray-500">veya dosyaları buraya sürükleyin. Birden fazla STL seçersen tabla sayısı ve süre otomatik hesaplanır.</p>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
