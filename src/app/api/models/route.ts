import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-server";
import { UserError } from "@/lib/errors";
import { saveUpload } from "@/lib/services/models";

const MAX_BYTES = 300 * 1024 * 1024;

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Dosya seçilmedi." }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "Dosya 300 MB'tan büyük." }, { status: 413 });
    const data = new Uint8Array(await file.arrayBuffer());
    const res = await saveUpload(file.name, data);
    return NextResponse.json(res);
  } catch (e) {
    if (e instanceof UserError) return NextResponse.json({ error: e.message }, { status: 422 });
    console.error(e);
    return NextResponse.json({ error: "Dosya işlenemedi." }, { status: 500 });
  }
}
