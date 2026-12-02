import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE, isValidSession } from "./auth";

/**
 * Middleware dışında bırakılan route'lar için giriş kontrolü (büyük dosya yüklemeleri
 * middleware'den geçerse gövde 10 MB'ta kesilir). Giriş yoksa 401 yanıtı döner.
 */
export async function requireAuth(): Promise<NextResponse | null> {
  if (!process.env.APP_PASSWORD) return null;
  const ok = await isValidSession((await cookies()).get(AUTH_COOKIE)?.value);
  return ok ? null : NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
}
