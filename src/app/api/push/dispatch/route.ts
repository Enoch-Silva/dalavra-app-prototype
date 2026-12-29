import { NextResponse } from "next/server";
import { sendNotification, WebPushError } from "web-push";
import { isAuthorizedCron } from "@/features/pwa/server/cron-auth";
import { dispatchNotifications, type DispatchDeps } from "@/features/pwa/server/dispatch";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

// Chamada pelo Postgres (gatilho em notifications e pg_cron de 5 em 5 minutos, com pg_net):
// reclama os avisos por enviar, envia-os com web-push e apaga as subscrições mortas.
// Nos registos só vão códigos e contagens: nunca telefones nem o texto das mensagens.

/** Quanto tempo o serviço de avisos guarda um aviso para um telemóvel desligado. */
const TTL_SECONDS = 24 * 60 * 60;

export async function POST(request: Request) {
  const env = serverEnv();
  if (!isAuthorizedCron(request.headers.get("authorization"), env.CRON_SECRET)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const admin = createAdminClient();
  const vapidDetails = { subject: env.VAPID_SUBJECT, publicKey: publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };

  const deps: DispatchDeps = {
    // Reclamar = `update notifications set sent_at = now() where sent_at is null returning *`, por lotes:
    // escolhem-se os mais antigos e o `is sent_at null` no update garante que duas chamadas ao
    // mesmo tempo não reclamam (nem enviam) o mesmo aviso.
    async claim(limit) {
      const { data: pending, error } = await admin
        .from("notifications")
        .select("id")
        .is("sent_at", null)
        .order("created_at", { ascending: true })
        .limit(limit);
      if (error) throw new Error(`claim/select ${error.code}`);
      if (!pending.length) return [];
      const { data, error: updateError } = await admin
        .from("notifications")
        .update({ sent_at: new Date().toISOString() })
        .in(
          "id",
          pending.map((p) => p.id),
        )
        .is("sent_at", null)
        .select("id, user_id, title, body, url, created_at");
      if (updateError) throw new Error(`claim/update ${updateError.code}`);
      return data;
    },
    async subscriptionsFor(userIds) {
      const { data, error } = await admin.from("push_subscriptions").select("endpoint, user_id, p256dh, auth").in("user_id", userIds);
      if (error) throw new Error(`subscriptions ${error.code}`);
      return data;
    },
    async send(subscription, payload) {
      try {
        await sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, payload, {
          vapidDetails,
          TTL: TTL_SECONDS,
          urgency: "high",
          timeout: 10_000,
        });
        return { ok: true };
      } catch (error) {
        return { ok: false, statusCode: error instanceof WebPushError ? error.statusCode : null };
      }
    },
    async removeSubscriptions(endpoints) {
      const { error } = await admin.from("push_subscriptions").delete().in("endpoint", endpoints);
      if (error) console.error("push/dispatch: falhou apagar subscrições", { code: error.code });
    },
    now: () => new Date(),
  };

  try {
    const result = await dispatchNotifications(deps);
    if (result.failed > 0) console.warn("push/dispatch: envios falhados", { failed: result.failed, removed: result.removedSubscriptions });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("push/dispatch: erro", { message: error instanceof Error ? error.message : "desconhecido" });
    return NextResponse.json({ error: "DISPATCH_FAILED" }, { status: 500 });
  }
}
