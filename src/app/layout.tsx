import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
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
    <html lang="tr">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased print:bg-white">{children}</body>
    </html>
  );
}
