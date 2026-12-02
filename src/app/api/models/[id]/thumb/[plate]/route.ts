import { requireAuth } from "@/lib/auth-server";
import { prisma } from "@/lib/db";
import { readUpload } from "@/lib/uploads";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; plate: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { id, plate } = await params;
  const p = await prisma.modelPlate.findUnique({
    where: { modelFileId_plateIndex: { modelFileId: Number(id), plateIndex: Number(plate) } },
    select: { thumbnailPath: true },
  });
  if (!p?.thumbnailPath) return new Response("Yok", { status: 404 });
  try {
    const data = await readUpload(p.thumbnailPath);
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Yok", { status: 404 });
  }
}
