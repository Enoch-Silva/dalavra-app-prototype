import { NextResponse } from "next/server";
import { subscribeBody, unsubscribeBody } from "@/features/pwa/subscription-schema";
import { getUserId } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Subscrição de avisos deste telemóvel. A sessão verifica-se com o cliente do utilizador;
// grava-se com o cliente de serviço, para um telemóvel que muda de conta passar para o novo dono
// (a RLS não deixaria tirar a linha ao dono anterior).

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function readBody(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.includes("application/json")) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function currentUser() {
  return getUserId(await createClient());
}

export async function POST(request: Request) {
  const userId = await currentUser();
  if (!userId) return json({ error: "NOT_AUTHENTICATED" }, 401);

  const parsed = subscribeBody.safeParse(await readBody(request));
  if (!parsed.success) return json({ error: "INVALID_SUBSCRIPTION" }, 400);
  const { endpoint, keys } = parsed.data;

  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert({ endpoint, user_id: userId, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: "endpoint" });
  if (error) {
    console.error("push/subscribe: falhou a gravação", { code: error.code });
    return json({ error: "SAVE_FAILED" }, 500);
  }
  return json({ ok: true });
}

export async function DELETE(request: Request) {
  const userId = await currentUser();
  if (!userId) return json({ error: "NOT_AUTHENTICATED" }, 401);

  const parsed = unsubscribeBody.safeParse(await readBody(request));
  if (!parsed.success) return json({ error: "INVALID_SUBSCRIPTION" }, 400);

  // Só apaga se a subscrição for deste utilizador.
  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", parsed.data.endpoint)
    .eq("user_id", userId);
  if (error) {
    console.error("push/subscribe: falhou a remoção", { code: error.code });
    return json({ error: "DELETE_FAILED" }, 500);
  }
  return json({ ok: true });
}
