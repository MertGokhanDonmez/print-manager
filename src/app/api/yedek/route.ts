import { NextResponse, type NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth-server";
import { UserError } from "@/lib/errors";
import { exportCsvZip, exportJson, readBackupFile, restoreTables, restoreUploads } from "@/lib/services/backup";

export const runtime = "nodejs";

function stamp() {
  return new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
}

export async function GET(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  const format = req.nextUrl.searchParams.get("format");
  if (format === "csv" || format === "tam") {
    const full = format === "tam";
    const zip = await exportCsvZip(full);
    return new NextResponse(Buffer.from(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="print-manager-${stamp()}-${full ? "tam" : "csv"}.zip"`,
      },
    });
  }
  return new NextResponse(await exportJson(), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="print-manager-${stamp()}.json"`,
    },
  });
}

const MAX = 200 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Dosya seçin." }, { status: 400 });
    if (fd.get("confirm") !== "EVET") return NextResponse.json({ error: "Onay için EVET yazın." }, { status: 400 });
    if (file.size > MAX) return NextResponse.json({ error: "Dosya çok büyük." }, { status: 413 });
    const { tables, uploads } = readBackupFile(file.name, new Uint8Array(await file.arrayBuffer()));
    const counts = await restoreTables(tables);
    const files = await restoreUploads(uploads);
    return NextResponse.json({ ok: true, counts, files });
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: 422 });
    console.error(e);
    return NextResponse.json({ error: "Geri yükleme başarısız, veri değişmedi." }, { status: 500 });
  }
}
