"use client";

import { useEffect, useState } from "react";

type Theme = "system" | "light" | "dark";
const KEY = "pm-theme";

/** Sayfa çizilmeden önce çalışır (layout <head>), açılışta beyaz yanıp sönmeyi önler. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})();`;

function apply(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

const LABELS: Record<Theme, string> = { system: "Sistem", light: "Açık", dark: "Koyu" };

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme((localStorage.getItem(KEY) as Theme | null) ?? "system");
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);

  const choose = (t: Theme) => {
    setTheme(t);
    localStorage.setItem(KEY, t);
    apply(t);
  };

  return (
    <div className="inline-flex rounded-md border border-gray-200 p-0.5 text-xs" role="group" aria-label="Tema">
      {(Object.keys(LABELS) as Theme[]).map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => choose(t)}
          aria-pressed={theme === t}
          className={`rounded px-2 py-1 ${theme === t ? "bg-gray-100 font-medium text-gray-900" : "text-gray-500 hover:text-gray-900"}`}
        >
          {LABELS[t]}
        </button>
      ))}
    </div>
  );
}
