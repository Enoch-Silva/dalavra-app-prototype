import { safeNext } from "@/lib/safe-next";

/** Tipos de link de e-mail aceites por `verifyOtp({ type, token_hash })`. */
export const EMAIL_OTP_TYPES = ["signup", "invite", "magiclink", "recovery", "email_change", "email"] as const;
export type EmailOtp = (typeof EMAIL_OTP_TYPES)[number];

export function isEmailOtpType(value: string | null | undefined): value is EmailOtp {
  return !!value && (EMAIL_OTP_TYPES as readonly string[]).includes(value);
}

/** Páginas de acesso: depois de entrar ou confirmar não faz sentido voltar a elas. */
const AUTH_PATHS = ["/entrar", "/criar-conta", "/confirmar-email", "/recuperar", "/auth/"];

function isAuthPath(path: string) {
  return AUTH_PATHS.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(`${p}?`) || path.startsWith(`${p}/`)));
}

/**
 * Para onde ir depois de entrar: só caminhos internos (safeNext) e nunca de volta
 * a uma página de acesso (evita voltar a /entrar depois de entrar).
 */
export function afterAuthPath(next: string | null | undefined, fallback = "/"): string {
  const path = safeNext(next, fallback);
  return isAuthPath(path) ? fallback : path;
}

/** Caminho por omissão depois de abrir o link do e-mail, por tipo de link. */
export function defaultNextFor(type: string | null | undefined): string {
  if (type === "recovery") return "/nova-palavra-passe";
  if (type === "email_change") return "/perfil";
  return "/";
}

/**
 * `next` do link do e-mail (rota /auth/confirm). Pode ser:
 * - um caminho interno ("/cesta");
 * - o URL completo de {{ .RedirectTo }}, que é `${SITE_URL}/auth/confirm?next=/cesta` (o modelo
 *   de confirmação de conta usa-o para não perder o `next` de quem criou a conta).
 * Qualquer outra origem é ignorada.
 */
export function resolveConfirmNext(raw: string | null | undefined, allowedOrigins: string[], type: string | null | undefined): string {
  const fallback = defaultNextFor(type);
  if (!raw) return fallback;

  let path: string;
  if (raw.startsWith("/")) {
    path = safeNext(raw, fallback);
  } else {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return fallback;
    }
    if (!allowedOrigins.includes(url.origin)) return fallback;
    path = safeNext(url.pathname + url.search + url.hash, fallback);
  }

  // /auth/confirm?next=/cesta → /cesta (um só nível)
  const inner = new URL(path, "http://x");
  if (inner.pathname === "/auth/confirm") path = safeNext(inner.searchParams.get("next"), fallback);

  return isAuthPath(path) ? fallback : path;
}

/** URL para `emailRedirectTo`/`redirectTo` do Supabase: passa sempre por /auth/confirm. */
export function confirmRedirectUrl(siteUrl: string, next: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/auth/confirm?next=${encodeURIComponent(next)}`;
}

/** Junta parâmetros a um caminho interno, mantendo os que já lá estão. `null` apaga. */
export function withQuery(path: string, params: Record<string, string | null | undefined>): string {
  const url = new URL(path, "http://x");
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  return url.pathname + url.search + url.hash;
}

/** Ligação entre páginas de acesso que leva o `next` consigo (/entrar ↔ /criar-conta). */
export function authHref(path: string, next: string | null | undefined): string {
  const safe = next ? afterAuthPath(next, "") : "";
  return safe && safe !== "/" ? withQuery(path, { next: safe }) : path;
}

/** `?next=` da barra de endereço, no cliente (lido só no momento de submeter). */
export function currentNext(fallback = "/"): string {
  if (typeof window === "undefined") return fallback;
  return afterAuthPath(new URLSearchParams(window.location.search).get("next"), fallback);
}
