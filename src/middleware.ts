import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, isValidSession } from "@/lib/auth";

// Giriş gerektirmeyen yollar: giriş sayfası ve müşteriye açık teklif linkleri
const PUBLIC = [/^\/giris(\/|$)/, /^\/paylas\//];

export async function middleware(req: NextRequest) {
  if (!process.env.APP_PASSWORD) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();
  if (await isValidSession(req.cookies.get(AUTH_COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/giris";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

// /api/models ve /api/yedek dosya yükler; middleware gövdeyi 10 MB'ta kestiği için hariç tutulur,
// giriş kontrolü bu route'ların içinde requireAuth() ile yapılır.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/models|api/yedek).*)"],
};
