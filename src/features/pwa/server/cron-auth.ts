import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Autorização das rotas chamadas pelo pg_cron / pg_net: `Authorization: Bearer <CRON_SECRET>`.
 * Compara em tempo constante (resumos SHA-256 do mesmo tamanho, timingSafeEqual).
 */
export function isAuthorizedCron(authorization: string | null | undefined, secret: string | null | undefined): boolean {
  if (!secret || !authorization) return false;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authorization.trim());
  if (!match) return false;
  const given = createHash("sha256").update(match[1], "utf8").digest();
  const expected = createHash("sha256").update(secret, "utf8").digest();
  return timingSafeEqual(given, expected);
}
