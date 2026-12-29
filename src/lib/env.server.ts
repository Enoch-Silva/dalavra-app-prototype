import "server-only";
import { z } from "zod";
import { publicEnv } from "./env";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  VAPID_PRIVATE_KEY: z.string().min(1),
  VAPID_SUBJECT: z.string().regex(/^(mailto:.+|https:\/\/.+)$/, "mailto: ou https://"),
  CRON_SECRET: z.string().min(16, "pelo menos 16 caracteres"),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => `${i.path.join(".")} (${i.message})`).join(", ");
    throw new Error(`Variáveis de servidor em falta ou inválidas: ${names}. Veja .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

/** Chamado no arranque do servidor (instrumentation.ts). */
export function validateEnv() {
  publicEnv();
  serverEnv();
}
