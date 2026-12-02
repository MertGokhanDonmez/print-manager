// İsteğe bağlı tek şifreli giriş. APP_PASSWORD tanımlı değilse kapalı.
// Web Crypto kullanır: hem middleware (edge) hem Node tarafında çalışır.

export const AUTH_COOKIE = "pm_auth";

export function authEnabled(): boolean {
  return !!process.env.APP_PASSWORD;
}

/** Çerez değeri: şifreden türetilen HMAC. Şifre değişince eski oturumlar geçersiz olur. */
export async function authToken(password: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("print-manager-session-v1"));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Sabit süreli karşılaştırma. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isValidSession(cookie: string | undefined): Promise<boolean> {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return true;
  if (!cookie) return false;
  return safeEqual(cookie, await authToken(pw));
}
