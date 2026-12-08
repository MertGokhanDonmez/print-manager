import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { FILES_PREFIX, readBackupFile } from "./backup";

describe("readBackupFile", () => {
  it("tam yedek zip: CSV'ler tablolara, dosyalar/ altı yüklenen dosyalara ayrılır", () => {
    const zip = zipSync({
      "Spool.csv": strToU8("id,brand\n3,Elegoo\n"),
      [`${FILES_PREFIX}models/a.gcode.3mf`]: strToU8("3mf"),
      [`${FILES_PREFIX}thumbs/1_1.png`]: strToU8("png"),
    });
    const r = readBackupFile("yedek-tam.zip", zip);
    expect(Object.keys(r.tables)).toEqual(["Spool"]);
    expect(Object.keys(r.uploads).sort()).toEqual(["models/a.gcode.3mf", "thumbs/1_1.png"]);
  });

  it("dosyasız CSV zip ve JSON'da yüklenen dosya yok", () => {
    expect(readBackupFile("y.zip", zipSync({ "Spool.csv": strToU8("id\n1\n") })).uploads).toEqual({});
    const json = strToU8(JSON.stringify({ app: "print-manager", tables: { Spool: [] } }));
    expect(readBackupFile("y.json", json).uploads).toEqual({});
  });
});
