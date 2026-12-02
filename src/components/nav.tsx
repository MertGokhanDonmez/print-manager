"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/", label: "Pano" },
  { href: "/hesapla", label: "Hesapla" },
  { href: "/teklifler", label: "Teklifler" },
  { href: "/baskilar", label: "Baskılar" },
  { href: "/satislar", label: "Satışlar" },
  { href: "/filament", label: "Filament" },
  { href: "/yazici", label: "Yazıcı" },
  { href: "/bakim", label: "Bakım" },
  { href: "/ayarlar", label: "Ayarlar" },
];

export function Nav() {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    // Yazıcının bakım sayfası /yazici/[id]/bakim altında: menüde Bakım seçili görünsün
    const maint = pathname.startsWith("/bakim") || /^\/yazici\/[^/]+\/bakim/.test(pathname);
    if (href === "/bakim") return maint;
    if (href === "/yazici" && maint) return false;
    return pathname.startsWith(href);
  };

  return (
    <nav className="sticky top-0 z-10 print:hidden border-b border-gray-200 bg-white md:h-screen md:w-56 md:shrink-0 md:border-b-0 md:border-r">
      <div className="flex items-center justify-between gap-2 px-4 pt-3 md:block md:py-5">
        <Link href="/" className="text-lg font-semibold">
          Print Manager
        </Link>
        <div className="md:mt-3">
          <ThemeToggle />
        </div>
      </div>
      <ul className="flex gap-1 overflow-x-auto px-2 py-2 md:flex-col md:px-3">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className={`block whitespace-nowrap rounded-md px-3 py-2 text-sm ${
                isActive(l.href) ? "bg-blue-50 font-medium text-blue-700" : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
