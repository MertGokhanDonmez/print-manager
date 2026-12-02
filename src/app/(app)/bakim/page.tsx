import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatHours } from "@/lib/format";
import { maintenanceStatus } from "@/lib/maintenance";

/** Menüdeki Bakım: tek yazıcı varsa doğrudan onun bakım planı, yoksa yazıcı listesi. */
export default async function MaintenanceIndexPage() {
  const printers = await prisma.printer.findMany({
    where: { archived: false },
    orderBy: { id: "asc" },
    include: { maintenance: { where: { active: true } } },
  });
  if (printers.length === 1) redirect(`/yazici/${printers[0].id}/bakim`);
  const now = new Date();

  return (
    <>
      <PageHeader title="Bakım" />
      {printers.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-600">Önce bir yazıcı ekleyin.</p>
          <div className="mt-3">
            <LinkButton href="/yazici/yeni">Yazıcı ekle</LinkButton>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {printers.map((p) => {
            const levels = p.maintenance.map((t) => maintenanceStatus(t, p.totalHours, now, p.createdAt).level);
            const overdue = levels.filter((l) => l === "overdue").length;
            const soon = levels.filter((l) => l === "soon").length;
            return (
              <Card
                key={p.id}
                title={
                  <Link href={`/yazici/${p.id}/bakim`} className="hover:underline">
                    {p.name}
                  </Link>
                }
                actions={
                  overdue > 0 ? (
                    <Badge color="red">{overdue} gecikti</Badge>
                  ) : soon > 0 ? (
                    <Badge color="amber">{soon} yaklaşıyor</Badge>
                  ) : (
                    <Badge color="green">Sorun yok</Badge>
                  )
                }
              >
                <p className="text-sm text-gray-600">
                  {formatHours(p.totalHours)} · {p.maintenance.length} aktif bakım görevi
                </p>
                <div className="mt-3">
                  <LinkButton href={`/yazici/${p.id}/bakim`} variant="secondary">
                    Bakım planını aç
                  </LinkButton>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
