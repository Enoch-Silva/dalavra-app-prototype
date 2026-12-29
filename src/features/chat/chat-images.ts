"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { OutboxImage } from "./outbox";
import { ORDER_IMAGES } from "./send";

/** Validade das URLs assinadas (bucket privado order-images). */
const SIGNED_TTL_S = 10 * 60;

/**
 * Imagens que este telemóvel acabou de enviar: mostra-se o ficheiro local em vez de o voltar a
 * descarregar. Só em memória (nada fica guardado quando a app fecha).
 */
const localByPath = new Map<string, string>();
const localByMessage = new Map<string, string>();

/** URL local (blob:) de uma imagem ainda na fila; a mesma para o mesmo id de mensagem. */
export function outboxImageUrl(messageId: string, image: OutboxImage | null): string | null {
  if (!image || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return null;
  let url = localByMessage.get(messageId);
  if (!url) {
    url = URL.createObjectURL(new Blob([image.data], { type: image.type }));
    localByMessage.set(messageId, url);
  }
  return url;
}

/** Depois de enviada, a imagem local passa a servir o caminho no Storage. */
export function rememberSentImage(messageId: string, path: string | null) {
  const url = localByMessage.get(messageId);
  if (url && path) localByPath.set(path, url);
}

export const signedUrlKey = (path: string) => ["order-image", path] as const;

/**
 * URL assinada de uma imagem do chat, com validade curta e cache só em memória (React Query).
 * A RLS do Storage só a deixa criar às duas partes do pedido.
 */
export function useChatImageUrl(path: string | null) {
  const local = path ? localByPath.get(path) : undefined;
  const query = useQuery({
    queryKey: signedUrlKey(path ?? ""),
    enabled: !!path && !local,
    staleTime: (SIGNED_TTL_S - 120) * 1000,
    gcTime: (SIGNED_TTL_S - 60) * 1000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await createClient().storage.from(ORDER_IMAGES).createSignedUrl(path!, SIGNED_TTL_S);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  return { url: local ?? query.data ?? null, error: query.isError };
}
