import { describe, expect, it } from "vitest";
import { coerceRow, coerceValue, parseCsv, toCsv, type FieldSpec } from "./backup-format";

const fields: FieldSpec[] = [
  { name: "id", type: "Int", nullable: false },
  { name: "name", type: "String", nullable: false },
  { name: "note", type: "String", nullable: true },
  { name: "price", type: "Float", nullable: false },
  { name: "active", type: "Boolean", nullable: false },
  { name: "at", type: "DateTime", nullable: true },
];

describe("CSV", () => {
  it("tırnak, virgül, satır sonu ve Türkçe karakterle gidip gelir", () => {
    const rows = [
      { id: 1, name: 'Kırmızı "mat", PLA', note: "satır1\nsatır2", price: 12.5, active: true, at: new Date("2026-12-02T10:00:00.000Z") },
      { id: 2, name: "Şeffaf", note: null, price: 0, active: false, at: null },
    ];
    const csv = toCsv(
      fields.map((f) => f.name),
      rows,
    );
    const back = parseCsv(csv).map((r) => coerceRow(r, fields));
    expect(back).toEqual(rows);
  });

  it("BOM ve boş satırları yok sayar", () => {
    expect(parseCsv("﻿a,b\r\n1,2\r\n\r\n")).toEqual([{ a: "1", b: "2" }]);
  });
});

describe("coerceValue", () => {
  it("JSON değerleri", () => {
    expect(coerceValue("2026-01-01T00:00:00.000Z", fields[5])).toEqual(new Date("2026-01-01T00:00:00.000Z"));
    expect(coerceValue(5, fields[0])).toBe(5);
    expect(coerceValue(true, fields[4])).toBe(true);
  });

  it("hatalı değerde açıklayıcı hata", () => {
    expect(() => coerceValue("abc", fields[3])).toThrow(/price/);
    expect(() => coerceValue("1.5", fields[0])).toThrow(/id/);
    expect(() => coerceValue(null, fields[1])).toThrow(/boş olamaz/);
  });

  it("eksik alan atlanır (varsayılan kullanılır)", () => {
    expect(coerceRow({ id: 1 }, fields.slice(0, 2).concat([{ name: "x", type: "Int", nullable: true }]))).toEqual({ id: 1 });
  });
});
