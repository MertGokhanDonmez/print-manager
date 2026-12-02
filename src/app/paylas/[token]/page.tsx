import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { QuoteDocument } from "@/components/quote-document";
import { prisma } from "@/lib/db";
import { quoteDocData } from "@/lib/services/quotes";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Fiyat teklifi", robots: { index: false, follow: false } };

export default async function SharedQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{10,64}$/.test(token)) notFound();
  const [settings, q] = await Promise.all([getSettings(), prisma.quote.findUnique({ where: { publicToken: token } })]);
  if (!q) notFound();

  return (
    <main className="px-4 py-8 print:p-0">
      <QuoteDocument q={quoteDocData(q, settings.currency)} />
      <div className="mt-4 text-center">
        <PrintButton label="Yazdır / PDF" />
      </div>
    </main>
  );
}
