// Yedek dosyası biçimleri: CSV yazma/okuma ve alan tiplerine dönüştürme. Saf fonksiyonlar.

export type ScalarType = "Int" | "Float" | "Boolean" | "DateTime" | "String";

export interface FieldSpec {
  name: string;
  type: ScalarType;
  nullable: boolean;
}

function csvCell(v: unknown): string {
  if (v == null) return "";
  const s = v instanceof Date ? v.toISOString() : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const lines = [columns.map(csvCell).join(",")];
  for (const r of rows) lines.push(columns.map((c) => csvCell(r[c])).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** RFC 4180 CSV. İlk satır başlıktır. */
export function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^﻿/, "");
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    records.push(row);
  }
  const [header, ...body] = records.filter((r) => !(r.length === 1 && r[0] === ""));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/**
 * JSON veya CSV'den gelen değeri alan tipine çevirir.
 * CSV'de boş hücre: nullable alanda null, String alanda "".
 */
export function coerceValue(v: unknown, f: FieldSpec): unknown {
  if (v === undefined) return undefined;
  if (v === null || (v === "" && f.type !== "String")) {
    if (!f.nullable) throw new Error(`${f.name} boş olamaz`);
    return null;
  }
  if (v === "" && f.type === "String" && f.nullable) return null;
  switch (f.type) {
    case "Int":
    case "Float": {
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isFinite(n) || (f.type === "Int" && !Number.isInteger(n))) throw new Error(`${f.name}: sayı değil (${String(v)})`);
      return n;
    }
    case "Boolean":
      if (typeof v === "boolean") return v;
      if (v === "true" || v === "1") return true;
      if (v === "false" || v === "0") return false;
      throw new Error(`${f.name}: true/false değil (${String(v)})`);
    case "DateTime": {
      const d = v instanceof Date ? v : new Date(String(v));
      if (Number.isNaN(d.getTime())) throw new Error(`${f.name}: geçersiz tarih (${String(v)})`);
      return d;
    }
    default:
      return String(v);
  }
}

export function coerceRow(row: Record<string, unknown>, fields: FieldSpec[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = coerceValue(row[f.name], f);
    if (v !== undefined) out[f.name] = v;
  }
  return out;
}
