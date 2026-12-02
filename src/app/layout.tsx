import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { THEME_SCRIPT } from "@/components/theme-toggle";
import "./globals.css";

// Tüm sayfalar veritabanından okur, build sırasında statik üretilmesin
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Print Manager",
  description: "3D baskı maliyet ve yönetim uygulaması",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased print:bg-white">{children}</body>
    </html>
  );
}
