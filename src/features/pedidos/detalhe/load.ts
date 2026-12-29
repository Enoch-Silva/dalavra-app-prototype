import "server-only";
import { productImageUrl } from "@/lib/env";
import { smallVariant } from "@/lib/images";
import type { ServerClient } from "@/lib/supabase/server";
import type { OrderBundle } from "./types";

/** Quantas mensagens trazer na primeira carga (as mais recentes). */
const MESSAGES_LIMIT = 300;

export const isOrderRef = (ref: string) => /^TD-\d{1,12}$/.test(ref);

/**
 * Lê um pedido pela referência, com a sessão do utilizador. A RLS só deixa as duas partes lê-lo:
 * para uma terceira conta devolve null (a página responde com notFound()).
 */
export async function loadOrderBundle(supabase: ServerClient, ref: string, userId: string): Promise<OrderBundle | null> {
  if (!isOrderRef(ref)) return null;
  const { data: order, error } = await supabase.from("orders").select("*").eq("ref", ref).maybeSingle();
  if (error) throw error;
  if (!order) return null;
  const role = order.buyer_id === userId ? "buyer" : order.producer_id === userId ? "producer" : null;
  if (!role) return null;

  const needsPayment = role === "buyer" && order.payment_timing === "prepaid";
  const [items, messages, proposals, payment, contact] = await Promise.all([
    supabase.from("order_items").select("*").eq("order_id", order.id),
    supabase
      .from("order_messages")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false })
      .limit(MESSAGES_LIMIT),
    supabase.from("delivery_proposals").select("*").eq("order_id", order.id).order("created_at", { ascending: true }),
    needsPayment
      ? supabase.from("producer_payment").select("mcx_phone").eq("producer_id", order.producer_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.rpc("get_order_contact", { p_order: order.id }),
  ]);
  for (const r of [items, messages, proposals]) if (r.error) throw r.error;

  return {
    role,
    userId,
    order,
    items: (items.data ?? []).map((i) => ({ ...i, thumb: i.image_path ? productImageUrl(smallVariant(i.image_path)) : null })),
    messages: (messages.data ?? []).reverse(),
    proposals: proposals.data ?? [],
    mcxPhone: payment.data?.mcx_phone ?? null,
    contact: contact.error ? null : (contact.data ?? null),
  };
}
