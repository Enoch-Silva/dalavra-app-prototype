import { z } from "zod";

// Corpo de /api/push/subscribe. O browser manda `PushSubscription.toJSON()`.

/**
 * Serviços de avisos dos browsers (Chrome/Android: FCM; Firefox: Mozilla; Safari/iPhone: Apple;
 * Edge: Windows). O servidor faz POST ao `endpoint` guardado: aceitar outro domínio seria deixar
 * qualquer conta pôr o servidor a chamar endereços à escolha.
 */
const PUSH_HOSTS = /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|push\.apple\.com|notify\.windows\.com)$/;

export function isPushServiceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

const endpoint = z.string().max(2048).refine(isPushServiceUrl, "Serviço de avisos desconhecido");

export const subscribeBody = z.object({
  endpoint,
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(128),
  }),
});

export const unsubscribeBody = z.object({ endpoint });

export type SubscribeBody = z.infer<typeof subscribeBody>;
