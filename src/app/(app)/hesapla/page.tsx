import Link from "next/link";
import { Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatHours, formatNumber } from "@/lib/format";
import { UploadForm } from "./upload-form";

export default async function CalcHomePage() {
  const models = await prisma.modelFile.findMany({
    orderBy: { createdAt: "desc" },
    take: 15,
    include: { plates: { orderBy: { plateIndex: "asc" } } },
  });

  return (
    <>
      <PageHeader
        title="Maliyet hesapla"
        subtitle="Dilimlenmiş dosya yükleyin; süre, gram, renkler ve plate bilgileri otomatik okunur."
        actions={
          <LinkButton href="/hesapla/manuel" variant="secondary">
            Dosyasız hesapla
          </LinkButton>
        }
      />
      <UploadForm />

      <Card title="Son yüklenenler" className="mt-4">
        {models.length === 0 ? (
          <p className="text-sm text-gray-600">Henüz dosya yok.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {models.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <Link href={`/hesapla/model/${m.id}`} className="font-medium hover:underline">
                    {m.name}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {formatDate(m.createdAt)}
                    {m.plates.length > 0 &&
                      ` · ${m.plates.length} plate · ${formatHours(m.plates.reduce((a, p) => a + p.printTimeSec, 0) / 3600)} · ${formatNumber(
                        m.plates.reduce((a, p) => a + p.totalFilamentG, 0),
                        1,
                      )} g`}
                    {m.volumeCm3 != null && ` · ${formatNumber(m.volumeCm3, 1)} cm³`}
                  </p>
                </div>
                {m.isEstimate ? <Badge color="amber">STL tahmin</Badge> : <Badge>{m.fileType === "GCODE" ? "G-code" : "3MF"}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
