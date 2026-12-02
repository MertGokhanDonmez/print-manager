"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, authToken, safeEqual } from "@/lib/auth";

export async function login(_prev: string | null, fd: FormData): Promise<string | null> {
  const pw = process.env.APP_PASSWORD;
  const next = String(fd.get("next") ?? "/");
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (!pw) redirect(target);
  const given = String(fd.get("password") ?? "");
  if (!safeEqual(await authToken(given), await authToken(pw))) {
    await new Promise((r) => setTimeout(r, 500));
    return "Şifre yanlış.";
  }
  (await cookies()).set(AUTH_COOKIE, await authToken(pw), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect(target);
}

export async function logout(): Promise<void> {
  (await cookies()).delete(AUTH_COOKIE);
  redirect("/giris");
}
