import { z } from "zod";

/** Server action'ların form bileşenine döndürdüğü sonuç. */
export type FormState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  redirectTo?: string;
};

const REQUIRED = "Zorunlu alan";
const NOT_NUMBER = "Sayı girin";

/** "12,5" ve "12.5" ikisini de kabul eder. Boş değer undefined olur. */
function toNumber(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const s = v.trim().replace(/\s/g, "").replace(",", ".");
  return s === "" ? undefined : Number(s);
}

type NumOpts = { min?: number; max?: number; int?: boolean };

function numberSchema(o: NumOpts) {
  let s = z.number({ required_error: REQUIRED, invalid_type_error: NOT_NUMBER });
  if (o.int) s = s.int("Tam sayı girin");
  if (o.min !== undefined) s = s.min(o.min, `En az ${o.min} olmalı`);
  if (o.max !== undefined) s = s.max(o.max, `En fazla ${o.max} olmalı`);
  return s;
}

export const num = (o: NumOpts = {}) => z.preprocess(toNumber, numberSchema(o));

export const optNum = (o: NumOpts = {}) =>
  z.preprocess((v) => toNumber(v) ?? null, numberSchema(o).nullable());

export const text = () => z.string({ required_error: REQUIRED }).trim().min(1, REQUIRED);

export const optText = () =>
  z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null), z.string().nullable());

/** Checkbox: işaretliyse "on" gelir, değilse alan hiç gelmez. */
export const bool = () => z.preprocess((v) => v === "on" || v === "true", z.boolean());

export const optDate = () =>
  z.preprocess(
    (v) => {
      if (typeof v !== "string" || v.trim() === "") return null;
      const d = new Date(v);
      return Number.isNaN(d.getTime()) ? v : d;
    },
    z.date({ invalid_type_error: "Geçersiz tarih" }).nullable(),
  );

function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of fd.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

export function parseForm<S extends z.ZodTypeAny>(
  schema: S,
  fd: FormData,
): { ok: true; data: z.infer<S> } | { ok: false; state: FormState } {
  const result = schema.safeParse(formToObject(fd));
  if (result.success) return { ok: true, data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".");
    if (!errors[key]) errors[key] = issue.message;
  }
  return { ok: false, state: { ok: false, message: "Lütfen işaretli alanları düzeltin.", errors } };
}
