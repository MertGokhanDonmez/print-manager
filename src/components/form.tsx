"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import type { FormState } from "@/lib/form";
import { buttonClass, type ButtonVariant } from "./ui";

type FormAction = (fd: FormData) => Promise<FormState>;

const FormCtx = createContext<{ state: FormState | null; pending: boolean }>({ state: null, pending: false });

const UNEXPECTED = "Beklenmeyen bir hata oluştu.";

/**
 * Server action'ı çağıran form. Alan hatalarını Field bileşenlerine iletir.
 * Başarılı kayıttan sonra form değerleri korunur (resetOnSuccess hariç).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<FormState | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <FormCtx.Provider value={{ state, pending }}>
      <form
        className={className}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          startTransition(async () => {
            try {
              const res = await action(fd);
              setState(res);
              if (res.ok && resetOnSuccess) form.reset();
              if (res.ok && res.redirectTo) router.push(res.redirectTo);
            } catch {
              setState({ ok: false, message: UNEXPECTED });
            }
          });
        }}
      >
        {children}
      </form>
    </FormCtx.Provider>
  );
}

export function Field({
  label,
  name,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  name: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const { state } = useContext(FormCtx);
  const error = state && !state.ok ? state.errors?.[name] : undefined;
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <div className="mt-1">{children}</div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>
      )}
    </label>
  );
}

export function CheckboxField({
  label,
  name,
  defaultChecked,
  hint,
}: {
  label: ReactNode;
  name: string;
  defaultChecked?: boolean;
  hint?: ReactNode;
}) {
  return (
    <label className="flex items-start gap-2">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4 rounded border-gray-300" />
      <span>
        <span className="text-sm font-medium text-gray-700">{label}</span>
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
    </label>
  );
}

export function SubmitButton({ children = "Kaydet", variant = "primary" }: { children?: ReactNode; variant?: ButtonVariant }) {
  const { pending } = useContext(FormCtx);
  return (
    <button type="submit" disabled={pending} className={`${buttonClass[variant]} disabled:opacity-50`}>
      {pending ? "Kaydediliyor…" : children}
    </button>
  );
}

export function FormMessage() {
  const { state } = useContext(FormCtx);
  if (!state?.message) return null;
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>
      {state.message}
    </p>
  );
}

/** Onay isteyip argümansız bir server action çalıştıran buton (silme vb.). */
export function ConfirmButton({
  action,
  confirmText,
  children,
  variant = "danger",
}: {
  action: () => Promise<FormState>;
  confirmText: string;
  children: ReactNode;
  variant?: ButtonVariant;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        className={`${buttonClass[variant]} disabled:opacity-50`}
        onClick={() => {
          if (!window.confirm(confirmText)) return;
          startTransition(async () => {
            try {
              const res = await action();
              setError(res.ok ? null : (res.message ?? UNEXPECTED));
              if (res.ok && res.redirectTo) router.push(res.redirectTo);
            } catch {
              setError(UNEXPECTED);
            }
          });
        }}
      >
        {children}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
