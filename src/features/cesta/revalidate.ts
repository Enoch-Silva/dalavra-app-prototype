import type { BrowserClient } from "@/lib/supabase/client";
import type { CartSnapshot } from "./snapshot";

export type RevalidateResult =
  | { kind: "recovered"; checkoutId: string; producerIds: string[] }
  | { kind: "snapshot"; snapshot: CartSnapshot };

/**
 * Antes de revalidar, confirma se um envio anterior (cuja resposta se perdeu: rede que caiu a meio,
 * separador fechado) chegou a criar os pedidos. Se sim, a cesta não é revalidada nem reenviada com outro
 * checkout_id: recupera-se o envio. Só depois se compara com o servidor (o que pode mudar a cesta e,
 * com ela, o checkout_id).
 */
export async function revalidateCart(deps: {
  checkoutId: string | null;
  userId: string | null;
  findCheckout: (checkoutId: string) => Promise<string[]>;
  fetchSnapshot: () => Promise<CartSnapshot>;
}): Promise<RevalidateResult> {
  if (deps.checkoutId && deps.userId) {
    const producerIds = await deps.findCheckout(deps.checkoutId);
    if (producerIds.length) return { kind: "recovered", checkoutId: deps.checkoutId, producerIds };
  }
  return { kind: "snapshot", snapshot: await deps.fetchSnapshot() };
}

/** Produtores com pedido já criado neste checkout (do próprio comprador, pela RLS). */
export async function findCheckoutProducers(supabase: BrowserClient, checkoutId: string, userId: string): Promise<string[]> {
  const { data, error } = await supabase.from("orders").select("producer_id").eq("checkout_id", checkoutId).eq("buyer_id", userId);
  if (error) throw error;
  return (data ?? []).map((o) => o.producer_id);
}
