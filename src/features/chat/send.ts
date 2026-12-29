"use client";

import { errorMessage, isDuplicate } from "@/lib/errors";
import { createClient, type BrowserClient } from "@/lib/supabase/client";
import type { MessageRow } from "./messages";
import { flushOutbox, outboxMayHaveItems, updateOutboxItem, type OutboxItem, type SendResult } from "./outbox";

export const ORDER_IMAGES = "order-images";

type ErrLike = { message?: string; name?: string; code?: string; statusCode?: string | number } | null | undefined;

/** Falhou por falta de rede (fica na fila), e não por o servidor ter recusado. */
export function isNetworkFailure(error: ErrLike, status?: number): boolean {
  if (status === 0) return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const text = `${error?.name ?? ""} ${error?.message ?? ""}`;
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|StorageUnknownError|AuthRetryableFetchError/i.test(text);
}

function alreadyUploaded(error: ErrLike): boolean {
  return String(error?.statusCode) === "409" || /already exists|duplicate/i.test(error?.message ?? "");
}

/** Caminho da imagem: order-images/{order_id}/{uuid}.{ext}. Usa o id da mensagem: repetir não cria outra. */
export function chatImagePath(item: Pick<OutboxItem, "orderId" | "id" | "image">): string {
  return `${item.orderId}/${item.id}.${item.image?.ext ?? "webp"}`;
}

/** Envia um item da fila: sobe a imagem (se houver) e insere a mensagem com o id do cliente. */
export async function sendOutboxItem(supabase: BrowserClient, item: OutboxItem): Promise<SendResult<MessageRow>> {
  let imagePath = item.imagePath;
  if (item.kind === "image" && !imagePath) {
    if (!item.image) return { status: "failed", error: "A imagem perdeu-se. Escolha-a outra vez." };
    const path = chatImagePath(item);
    const blob = new Blob([item.image.data], { type: item.image.type });
    const { error } = await supabase.storage
      .from(ORDER_IMAGES)
      .upload(path, blob, { contentType: item.image.type, upsert: false, cacheControl: "3600" });
    if (error && !alreadyUploaded(error)) {
      return isNetworkFailure(error) ? { status: "retry" } : { status: "failed", error: "Não foi possível enviar a imagem." };
    }
    imagePath = path;
    await updateOutboxItem(item.id, { imagePath: path }).catch(() => {});
  }

  const { data, error, status } = await supabase
    .from("order_messages")
    .insert({
      id: item.id,
      order_id: item.orderId,
      sender_id: item.userId,
      kind: item.kind,
      body: item.body,
      image_path: item.kind === "image" ? imagePath : null,
      is_payment_proof: item.isPaymentProof,
    })
    .select("*")
    .single();
  if (!error) return { status: "sent", row: data };
  if (isDuplicate(error)) {
    // Já tinha chegado (a resposta perdeu-se): conta como enviada.
    const { data: row } = await supabase.from("order_messages").select("*").eq("id", item.id).maybeSingle();
    return { status: "sent", row };
  }
  if (isNetworkFailure(error, status)) return { status: "retry" };
  return { status: "failed", error: errorMessage(error).message };
}

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = 4000;

/**
 * Envia o que estiver na fila do utilizador com sessão. Chamado ao abrir a app, nos eventos
 * `online` e `visibilitychange` (OutboxSync) e logo depois de escrever uma mensagem.
 */
export async function flushPendingOutbox(): Promise<void> {
  if (!outboxMayHaveItems()) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    const result = await flushOutbox(userId, (item) => sendOutboxItem(supabase, item));
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    if (result.retry && navigator.onLine) {
      // Rede fraca mas «online»: tenta outra vez mais tarde, cada vez com mais espaço.
      retryTimer = setTimeout(() => void flushPendingOutbox(), retryDelay);
      retryDelay = Math.min(retryDelay * 2, 60_000);
    } else {
      retryDelay = 4000;
    }
  } catch {
    // Sem IndexedDB ou sem configuração: nada a enviar.
  }
}
