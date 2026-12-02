import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

/** Yüklenen dosyaların kökü. Docker'da UPLOAD_DIR=/app/uploads. */
export function uploadRoot(): string {
  return resolve(process.env.UPLOAD_DIR ?? join(process.cwd(), "uploads"));
}

/** Kök altında göreli yol; kök dışına çıkmayı engeller. */
export function uploadPath(relative: string): string {
  const root = uploadRoot();
  const full = resolve(root, relative);
  if (full !== root && !full.startsWith(root + sep)) throw new Error("Geçersiz dosya yolu");
  return full;
}

export async function writeUpload(relative: string, data: Uint8Array): Promise<void> {
  const full = uploadPath(relative);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function readUpload(relative: string): Promise<Buffer> {
  return readFile(uploadPath(relative));
}
