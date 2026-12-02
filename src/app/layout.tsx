import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/nav";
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
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <div className="md:flex">
          <Nav />
          <main className="min-w-0 flex-1 p-4 md:p-8">
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
