"use client";

import type { QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { clearOutbox } from "@/features/chat/outbox";
import { clearPrivateCaches, unsubscribePush } from "@/features/pwa/cleanup";
import { useCart } from "@/features/cesta/store";

/**
 * Terminar sessão: limpa a fila do chat, as caches privadas e a subscrição de avisos
 * (Fase 10) antes de sair. A cesta só perde o checkoutId (os produtos ficam).
 */
export async function signOut(queryClient?: QueryClient) {
  await Promise.allSettled([unsubscribePush(), clearOutbox(), clearPrivateCaches()]);
  await createClient().auth.signOut();
  useCart.setState({ checkoutId: null });
  queryClient?.clear();
}
