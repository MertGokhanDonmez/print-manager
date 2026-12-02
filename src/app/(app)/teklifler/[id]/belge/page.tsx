import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { QuoteDocument } from "@/components/quote-document";
import { prisma } from "@/lib/db";
import { quoteDocData } from "@/lib/services/quotes";
import { getSettings } from "@/lib/settings";

export default async function QuoteDocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const quoteId = Number(id);
  if (!Number.isInteger(quoteId)) notFound();
  const [settings, q] = await Promise.all([getSettings(), prisma.quote.findUnique({ where: { id: quoteId } })]);
  if (!q) notFound();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/teklifler/${q.id}`} className="text-sm text-blue-700 hover:underline">
          ← Teklife dön
        </Link>
        <PrintButton label="Yazdır / PDF kaydet" variant="primary" />
      </div>
      <QuoteDocument q={quoteDocData(q, settings.currency)} />
      <p className="mt-3 text-center text-xs text-gray-500 print:hidden">
        PDF için yazdırma penceresinde hedef olarak &quot;PDF olarak kaydet&quot; seçin.
      </p>
    </>
  );
}
