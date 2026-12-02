"use client";

import { buttonClass, type ButtonVariant } from "./ui";

export function PrintButton({ label = "Yazdır / PDF", variant = "secondary" }: { label?: string; variant?: ButtonVariant }) {
  return (
    <button type="button" className={`${buttonClass[variant]} print:hidden`} onClick={() => window.print()}>
      {label}
    </button>
  );
}

export function CopyButton({ text, label = "Kopyala" }: { text: string; label?: string }) {
  return (
    <button
      type="button"
      className={buttonClass.secondary}
      onClick={(e) => {
        const btn = e.currentTarget;
        navigator.clipboard?.writeText(text).then(() => {
          btn.textContent = "Kopyalandı";
          setTimeout(() => (btn.textContent = label), 1500);
        });
      }}
    >
      {label}
    </button>
  );
}
