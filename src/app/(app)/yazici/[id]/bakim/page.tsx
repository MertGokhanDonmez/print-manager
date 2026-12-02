import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, CheckboxField, ConfirmButton, Field, FormMessage, SubmitButton } from "@/components/form";
import { Badge, Card, Disclosure, NumberInput, PageHeader, formGrid, inputClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatHours, formatNumber } from "@/lib/format";
import { dueText, maintenanceStatus, type MaintenanceLevel } from "@/lib/maintenance";
import { createTask, deleteTask, markTaskDone, updateTask } from "./actions";

const LEVEL: Record<MaintenanceLevel, { label: string; color: "green" | "amber" | "red" }> = {
  ok: { label: "Zamanı var", color: "green" },
  soon: { label: "Yaklaşıyor", color: "amber" },
  overdue: { label: "Gecikti", color: "red" },
};

type TaskDefaults = { name: string; description: string | null; intervalHours: number | null; intervalDays: number | null };

function TaskFields({ t }: { t: TaskDefaults }) {
  return (
    <>
      <Field label="Görev" name="name" className="sm:col-span-2">
        <input name="name" defaultValue={t.name} className={inputClass} />
      </Field>
      <Field label="Her (saat)" name="intervalHours">
        <NumberInput name="intervalHours" defaultValue={t.intervalHours} />
      </Field>
      <Field label="Her (gün)" name="intervalDays" hint="İkisi de girilirse hangisi önce dolarsa.">
        <NumberInput name="intervalDays" defaultValue={t.intervalDays} />
      </Field>
      <Field label="Açıklama" name="description" className="sm:col-span-2">
        <input name="description" defaultValue={t.description ?? ""} className={inputClass} />
      </Field>
    </>
  );
}

export default async function MaintenancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const printerId = Number(id);
  if (!Number.isInteger(printerId)) notFound();
  const printer = await prisma.printer.findUnique({
    where: { id: printerId },
    include: { maintenance: { orderBy: { id: "asc" }, include: { logs: { orderBy: { doneAt: "desc" }, take: 5 } } } },
  });
  if (!printer) notFound();
  const now = new Date();
  const rows = printer.maintenance
    .map((t) => ({ t, s: maintenanceStatus(t, printer.totalHours, now, printer.createdAt) }))
    .sort((a, b) => Number(b.t.active) - Number(a.t.active) || (["overdue", "soon", "ok"].indexOf(a.s.level) - ["overdue", "soon", "ok"].indexOf(b.s.level)));

  return (
    <>
      <PageHeader
        title={`Bakım planı: ${printer.name}`}
        subtitle={
          <>
            Şu an {formatHours(printer.totalHours)}.{" "}
            <Link href={`/yazici/${printer.id}`} className="text-blue-700 hover:underline">
              Yazıcıya dön
            </Link>
          </>
        }
      />
      <div className="space-y-4">
        {rows.map(({ t, s }) => (
          <Card
            key={t.id}
            title={t.name}
            actions={t.active ? <Badge color={LEVEL[s.level].color}>{LEVEL[s.level].label}</Badge> : <Badge>Pasif</Badge>}
          >
            <p className="text-sm text-gray-600">
              {[t.intervalHours && `her ${formatNumber(t.intervalHours, 0)} saat`, t.intervalDays && `her ${t.intervalDays} gün`]
                .filter(Boolean)
                .join(" veya ")}
              {t.active && ` · ${dueText(s)}`}
            </p>
            {t.description && <p className="mt-1 text-xs text-gray-500">{t.description}</p>}
            <p className="mt-1 text-xs text-gray-500">
              Son: {t.lastDoneAt ? `${formatDate(t.lastDoneAt)} (${formatHours(t.lastDoneAtHours ?? 0)})` : "hiç"}
            </p>

            {t.active && (
              <ActionForm action={markTaskDone.bind(null, t.id)} className="mt-3 flex flex-wrap items-center gap-2">
                <input name="note" placeholder="Not (isteğe bağlı)" className={`${inputClass} max-w-xs`} />
                <SubmitButton>Yapıldı</SubmitButton>
                <FormMessage />
              </ActionForm>
            )}

            <div className="mt-3 space-y-2">
              {t.logs.length > 0 && (
                <Disclosure summary={`Geçmiş (${t.logs.length})`}>
                  <ul className="space-y-1 text-sm">
                    {t.logs.map((l) => (
                      <li key={l.id}>
                        {formatDate(l.doneAt)} · {formatHours(l.doneAtHours)}
                        {l.note && ` · ${l.note}`}
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              )}
              <Disclosure summary="Düzenle">
                <ActionForm action={updateTask.bind(null, t.id)} className={formGrid}>
                  <TaskFields t={t} />
                  <div className="sm:pt-6">
                    <CheckboxField label="Aktif" name="active" defaultChecked={t.active} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
                    <SubmitButton />
                    <FormMessage />
                  </div>
                </ActionForm>
                <div className="mt-3">
                  <ConfirmButton action={deleteTask.bind(null, t.id)} confirmText={`"${t.name}" ve geçmişi silinsin mi?`}>
                    Görevi sil
                  </ConfirmButton>
                </div>
              </Disclosure>
            </div>
          </Card>
        ))}

        <Card title="Yeni görev">
          <ActionForm action={createTask.bind(null, printer.id)} className={formGrid} resetOnSuccess>
            <TaskFields t={{ name: "", description: null, intervalHours: null, intervalDays: null }} />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
              <SubmitButton>Ekle</SubmitButton>
              <FormMessage />
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
