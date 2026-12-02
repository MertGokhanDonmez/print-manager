"use client";

import { useActionState } from "react";
import { buttonClass, inputClass } from "@/components/ui";
import { login } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="text-sm font-medium text-gray-700">Şifre</span>
        <input type="password" name="password" autoFocus autoComplete="current-password" className={`${inputClass} mt-1`} />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={pending} className={`${buttonClass.primary} w-full disabled:opacity-50`}>
        {pending ? "Giriş yapılıyor…" : "Giriş"}
      </button>
    </form>
  );
}
