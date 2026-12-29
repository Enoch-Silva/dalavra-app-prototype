import { buildPushPayload } from "../push-payload";

// Envio dos avisos pendentes (/api/push/dispatch). A rota liga isto ao Supabase e ao web-push;
// aqui fica a lógica, com as dependências passadas por parâmetro para se poder testar.

export type PendingNotification = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  url: string;
  created_at: string;
};

export type StoredSubscription = { endpoint: string; user_id: string; p256dh: string; auth: string };

/** Resultado de um envio. `statusCode` do serviço de avisos, se respondeu. */
export type SendOutcome = { ok: true } | { ok: false; statusCode: number | null };

export type DispatchDeps = {
  /** Reclama até `limit` avisos por enviar (marca `sent_at`) e devolve-os. */
  claim(limit: number): Promise<PendingNotification[]>;
  subscriptionsFor(userIds: string[]): Promise<StoredSubscription[]>;
  send(subscription: StoredSubscription, payload: string): Promise<SendOutcome>;
  removeSubscriptions(endpoints: string[]): Promise<void>;
  now(): Date;
};

export type DispatchOptions = {
  batchSize?: number;
  maxBatches?: number;
  /** Avisos mais antigos do que isto já não interessam: reclamam-se sem enviar. */
  maxAgeMs?: number;
  concurrency?: number;
};

export type DispatchResult = {
  claimed: number;
  sent: number;
  failed: number;
  expired: number;
  withoutSubscription: number;
  removedSubscriptions: number;
};

/** O serviço de avisos diz que a subscrição já não existe. */
export function isGoneStatus(statusCode: number | null | undefined): boolean {
  return statusCode === 404 || statusCode === 410;
}

async function runLimited<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
    }
  });
  await Promise.all(workers);
}

export async function dispatchNotifications(deps: DispatchDeps, options: DispatchOptions = {}): Promise<DispatchResult> {
  const { batchSize = 100, maxBatches = 5, maxAgeMs = 24 * 60 * 60 * 1000, concurrency = 10 } = options;
  const result: DispatchResult = { claimed: 0, sent: 0, failed: 0, expired: 0, withoutSubscription: 0, removedSubscriptions: 0 };

  for (let batch = 0; batch < maxBatches; batch++) {
    const rows = await deps.claim(batchSize);
    result.claimed += rows.length;
    if (rows.length === 0) break;

    const now = deps.now().getTime();
    const fresh = rows.filter((n) => {
      const created = Date.parse(n.created_at);
      return Number.isNaN(created) || now - created <= maxAgeMs;
    });
    result.expired += rows.length - fresh.length;

    const userIds = [...new Set(fresh.map((n) => n.user_id))];
    const subscriptions = userIds.length ? await deps.subscriptionsFor(userIds) : [];
    const byUser = new Map<string, StoredSubscription[]>();
    for (const s of subscriptions) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

    const jobs: { subscription: StoredSubscription; payload: string }[] = [];
    for (const n of fresh) {
      const subs = byUser.get(n.user_id);
      if (!subs?.length) {
        result.withoutSubscription++;
        continue;
      }
      const payload = JSON.stringify(buildPushPayload(n));
      for (const subscription of subs) jobs.push({ subscription, payload });
    }

    const gone = new Set<string>();
    await runLimited(jobs, concurrency, async ({ subscription, payload }) => {
      if (gone.has(subscription.endpoint)) return;
      const outcome = await deps.send(subscription, payload).catch((): SendOutcome => ({ ok: false, statusCode: null }));
      if (outcome.ok) {
        result.sent++;
        return;
      }
      result.failed++;
      if (isGoneStatus(outcome.statusCode)) gone.add(subscription.endpoint);
    });

    if (gone.size) {
      await deps.removeSubscriptions([...gone]);
      result.removedSubscriptions += gone.size;
    }
    if (rows.length < batchSize) break;
  }
  return result;
}
