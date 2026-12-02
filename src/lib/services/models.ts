import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { parseUpload } from "@/lib/parsers";
import { writeUpload } from "@/lib/uploads";

const EXT: Record<string, string> = { GCODE_3MF: ".gcode.3mf", GCODE: ".gcode", STL: ".stl" };

function displayName(fileName: string): string {
  return fileName.replace(/\.(gcode\.3mf|3mf|gcode|gco|g|stl)$/i, "").trim() || fileName;
}

/**
 * Yüklenen dosyayı ayrıştırır, diske yazar ve kaydeder.
 * Aynı içerik daha önce yüklendiyse mevcut kaydı döndürür.
 */
export async function saveUpload(fileName: string, data: Uint8Array): Promise<{ id: number; existing: boolean }> {
  const sha256 = createHash("sha256").update(data).digest("hex");
  const existing = await prisma.modelFile.findFirst({ where: { sha256 }, select: { id: true } });
  if (existing) return { id: existing.id, existing: true };

  const parsed = parseUpload(fileName, data);
  const storagePath = `models/${sha256}${EXT[parsed.kind]}`;
  await writeUpload(storagePath, data);

  if (parsed.kind === "STL") {
    const m = await prisma.modelFile.create({
      data: {
        name: displayName(fileName),
        fileName,
        storagePath,
        fileType: "STL",
        sizeBytes: data.byteLength,
        sha256,
        isEstimate: true,
        volumeCm3: parsed.stl.volumeCm3,
        rawMetadata: JSON.stringify(parsed.stl),
      },
    });
    return { id: m.id, existing: false };
  }

  const s = parsed.slice;
  const model = await prisma.modelFile.create({
    data: {
      name: displayName(fileName),
      fileName,
      storagePath,
      fileType: s.kind,
      sizeBytes: data.byteLength,
      sha256,
      isEstimate: false,
      rawMetadata: JSON.stringify({
        slicer: s.slicer,
        printerModel: s.printerModel,
        nozzleMm: s.nozzleMm,
        warnings: s.warnings,
      }),
    },
  });

  for (const p of s.plates) {
    let thumbnailPath: string | null = null;
    if (p.thumbnailPng) {
      thumbnailPath = `thumbs/${model.id}_${p.index}.png`;
      await writeUpload(thumbnailPath, p.thumbnailPng);
    }
    await prisma.modelPlate.create({
      data: {
        modelFileId: model.id,
        plateIndex: p.index,
        printTimeSec: p.printTimeSec,
        totalFilamentG: p.weightG,
        objectCount: p.objectCount,
        thumbnailPath,
        filaments: {
          create: p.filaments.map((f) => ({
            slotIndex: f.slot,
            material: f.material,
            colorHex: f.colorHex,
            usedG: f.usedG,
            usedM: f.usedM,
          })),
        },
      },
    });
  }
  return { id: model.id, existing: false };
}
