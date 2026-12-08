// Tüm veritabanının JSON / CSV(zip) yedeği ve geri yüklenmesi. Tablo listesi Prisma şemasından okunur.
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { Prisma } from "@prisma/client";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { coerceRow, parseCsv, toCsv, type FieldSpec, type ScalarType } from "@/lib/backup-format";
import { prisma } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { uploadRoot, writeUpload } from "@/lib/uploads";

/** Tam yedekte yüklenen dosyalar (model, küçük resim) zip içinde bu klasörde durur. */
export const FILES_PREFIX = "dosyalar/";

/** Ekleme sırası: önce bağımlı olunan tablolar. Silme bunun tersi. */
const ORDER = [
  "Settings",
  "PartType",
  "Printer",
  "Part",
  "SalesPlatform",
  "Spool",
  "ModelFile",
  "ModelPlate",
  "PlateFilament",
  "Quote",
  "QuoteFilament",
  "QuoteExtra",
  "PrintJob",
  "PrintJobFilament",
  "SpoolMovement",
  "Sale",
  "MaintenanceTask",
  "MaintenanceLog",
];

interface ModelSpec {
  name: string;
  fields: FieldSpec[];
}

function models(): ModelSpec[] {
  const all = Prisma.dmmf.datamodel.models.map((m) => ({
    name: m.name,
    fields: m.fields
      .filter((f) => f.kind === "scalar" || f.kind === "enum")
      .map((f) => ({ name: f.name, type: (f.kind === "enum" ? "String" : f.type) as ScalarType, nullable: !f.isRequired })),
  }));
  const rank = (n: string) => {
    const i = ORDER.indexOf(n);
    return i === -1 ? ORDER.length : i;
  };
  return all.sort((a, b) => rank(a.name) - rank(b.name));
}

type Delegate = {
  findMany: (a?: unknown) => Promise<Record<string, unknown>[]>;
  deleteMany: (a?: unknown) => Promise<unknown>;
  createMany: (a: { data: Record<string, unknown>[] }) => Promise<unknown>;
};
const delegate = (client: unknown, model: string) =>
  (client as Record<string, Delegate>)[model.charAt(0).toLowerCase() + model.slice(1)];

export type BackupTables = Record<string, Record<string, unknown>[]>;

export async function exportTables(): Promise<BackupTables> {
  const out: BackupTables = {};
  for (const m of models()) out[m.name] = await delegate(prisma, m.name).findMany({ orderBy: { id: "asc" } });
  return out;
}

export async function exportJson(): Promise<string> {
  return JSON.stringify({ app: "print-manager", version: 1, exportedAt: new Date().toISOString(), tables: await exportTables() });
}

async function listUploadFiles(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await listUploadFiles(p)));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** CSV zip; withFiles ile yüklenen dosyalar da (dosyalar/ altında) eklenir: tam yedek, sunucu taşıma için. */
export async function exportCsvZip(withFiles = false): Promise<Uint8Array> {
  const tables = await exportTables();
  const files: Record<string, Uint8Array> = {};
  for (const m of models()) {
    files[`${m.name}.csv`] = strToU8(
      toCsv(
        m.fields.map((f) => f.name),
        tables[m.name] ?? [],
      ),
    );
  }
  if (withFiles) {
    const root = uploadRoot();
    for (const p of await listUploadFiles(root)) {
      files[FILES_PREFIX + relative(root, p).split(sep).join("/")] = new Uint8Array(await readFile(p));
    }
  }
  return zipSync(files);
}

export interface BackupContents {
  tables: BackupTables;
  /** Tam yedekteki yüklenen dosyalar: uploads köküne göre yol → içerik */
  uploads: Record<string, Uint8Array>;
}

/** Yükleme dosyasından tabloları (ve tam yedekse dosyaları) okur (.json veya CSV'leri içeren .zip). */
export function readBackupFile(fileName: string, data: Uint8Array): BackupContents {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".json")) {
    let parsed: { app?: string; tables?: BackupTables };
    try {
      parsed = JSON.parse(strFromU8(data));
    } catch {
      throw new UserError("JSON dosyası okunamadı.");
    }
    if (parsed.app !== "print-manager" || !parsed.tables) throw new UserError("Bu dosya bu uygulamanın yedeği değil.");
    return { tables: parsed.tables, uploads: {} };
  }
  if (lower.endsWith(".zip")) {
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(data);
    } catch {
      throw new UserError("Zip dosyası açılamadı.");
    }
    const tables: BackupTables = {};
    const uploads: Record<string, Uint8Array> = {};
    for (const [name, bytes] of Object.entries(files)) {
      if (name.startsWith(FILES_PREFIX)) {
        const rel = name.slice(FILES_PREFIX.length);
        if (rel && !rel.endsWith("/")) uploads[rel] = bytes;
        continue;
      }
      const base = name.split("/").pop() ?? name;
      if (base.toLowerCase().endsWith(".csv")) tables[base.slice(0, -4)] = parseCsv(strFromU8(bytes));
    }
    if (Object.keys(tables).length === 0) throw new UserError("Zip içinde CSV bulunamadı.");
    return { tables, uploads };
  }
  throw new UserError("Sadece .json veya .zip (CSV) yedeği yüklenebilir.");
}

/**
 * Mevcut tüm veriyi silip yedeği yükler. Tek transaction: hata olursa hiçbir şey değişmez.
 * Yedekte olmayan tablo boş kalır (Settings hariç, o varsayılanla yeniden oluşturulur).
 */
export async function restoreTables(tables: BackupTables): Promise<Record<string, number>> {
  const specs = models();
  const known = new Set(specs.map((m) => m.name));
  const unknown = Object.keys(tables).filter((t) => !known.has(t));
  if (unknown.length) throw new UserError(`Tanınmayan tablo: ${unknown.join(", ")}`);

  // Önce hepsini dönüştür; hata transaction'dan önce çıksın
  const prepared = specs.map((m) => {
    const rows = tables[m.name] ?? [];
    return {
      name: m.name,
      rows: rows.map((r, i) => {
        try {
          return coerceRow(r, m.fields);
        } catch (e) {
          throw new UserError(`${m.name} satır ${i + 1}: ${(e as Error).message}`);
        }
      }),
    };
  });

  const counts: Record<string, number> = {};
  await prisma.$transaction(
    async (tx) => {
      for (const m of [...specs].reverse()) await delegate(tx, m.name).deleteMany({});
      for (const p of prepared) {
        if (p.rows.length) await delegate(tx, p.name).createMany({ data: p.rows });
        counts[p.name] = p.rows.length;
      }
      if (!counts.Settings) await tx.settings.create({ data: { id: 1 } });
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
  return counts;
}

/** Tam yedekteki dosyaları uploads köküne yazar (aynı yoldakinin üzerine). Kök dışına yazılamaz. */
export async function restoreUploads(uploads: Record<string, Uint8Array>): Promise<number> {
  let n = 0;
  for (const [rel, bytes] of Object.entries(uploads)) {
    try {
      await writeUpload(rel, bytes);
    } catch {
      throw new UserError(`Dosya yazılamadı: ${rel}`);
    }
    n++;
  }
  return n;
}
