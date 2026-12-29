"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createClient, type BrowserClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { filterConditions, type OrderFilter } from "./filters";

// Pedidos do comprador (RLS: só os seus). Lidos no browser com React Query.

/** Prefixo das consultas de pedidos do comprador. Invalidar depois de enviar, pagar, ler mensagens… */
export const buyerOrdersKey = ["pedidos", "comprador"] as const;

export const PAGE_SIZE = 20;

export type BuyerOrderItem = Pick<Tables<"order_items">, "product_id" | "name" | "quantity" | "unit" | "image_path">;

export type BuyerOrder = Pick<
  Tables<"orders">,
  | "id"
  | "ref"
  | "status"
  | "payment_status"
  | "payment_timing"
  | "fulfillment"
  | "producer_id"
  | "producer_name"
  | "total"
  | "created_at"
  | "delivered_at"
  | "proof_sent_at"
> & {
  items: BuyerOrderItem[];
  unread: number;
  /** O produtor propôs dia e hora e falta responder. */
  proposalWaiting: boolean;
};

type Cursor = { createdAt: string; id: string };
export type BuyerOrdersPage = { orders: BuyerOrder[]; next: Cursor | null };

const ORDER_COLUMNS =
  "id, ref, status, payment_status, payment_timing, fulfillment, producer_id, producer_name, total, created_at, delivered_at, proof_sent_at, " +
  "order_items(product_id, name, quantity, unit, image_path), delivery_proposals(status, proposed_by)";

type OrderRow = Omit<BuyerOrder, "items" | "unread" | "proposalWaiting"> & {
  order_items: BuyerOrderItem[] | null;
  delivery_proposals: Pick<Tables<"delivery_proposals">, "status" | "proposed_by">[] | null;
};

/** Mensagens por ler de cada pedido: da outra parte (sender_id ≠ eu; as de sistema não contam) e sem read_at. */
export async function fetchUnreadCounts(supabase: BrowserClient, orderIds: string[], userId: string): Promise<Record<string, number>> {
  if (!orderIds.length) return {};
  const { data, error } = await supabase
    .from("order_messages")
    .select("order_id")
    .in("order_id", orderIds)
    .is("read_at", null)
    .neq("sender_id", userId);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const m of data ?? []) counts[m.order_id] = (counts[m.order_id] ?? 0) + 1;
  return counts;
}

export async function fetchBuyerOrdersPage(
  supabase: BrowserClient,
  userId: string,
  filter: OrderFilter,
  cursor: Cursor | null,
): Promise<BuyerOrdersPage> {
  let q = supabase.from("orders").select(ORDER_COLUMNS).eq("buyer_id", userId);
  const c = filterConditions(filter);
  if (c.status) q = q.in("status", c.status);
  if (c.paymentStatus) q = q.eq("payment_status", c.paymentStatus);
  if (cursor) {
    // «Ver mais» por cursor (created_at, id): não repete nem salta pedidos quando chegam novos.
    q = q.or(`created_at.lt."${cursor.createdAt}",and(created_at.eq."${cursor.createdAt}",id.lt.${cursor.id})`);
  }
  const { data, error } = await q
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1)
    .overrideTypes<OrderRow[], { merge: false }>();
  if (error) throw error;
  const rows = data ?? [];
  const page = rows.slice(0, PAGE_SIZE);
  const unread = await fetchUnreadCounts(
    supabase,
    page.map((o) => o.id),
    userId,
  );
  const last = page.at(-1);
  return {
    orders: page.map(({ order_items, delivery_proposals, ...o }) => ({
      ...o,
      items: order_items ?? [],
      unread: unread[o.id] ?? 0,
      proposalWaiting: !!delivery_proposals?.some((p) => p.status === "open" && p.proposed_by !== userId),
    })),
    next: rows.length > PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

export function useBuyerOrders(userId: string | null, filter: OrderFilter) {
  return useInfiniteQuery({
    queryKey: [...buyerOrdersKey, userId, filter],
    enabled: !!userId,
    initialPageParam: null as Cursor | null,
    queryFn: ({ pageParam }) => fetchBuyerOrdersPage(createClient(), userId!, filter, pageParam),
    getNextPageParam: (last) => last.next,
  });
}

// ── Pedidos de um checkout (ecrã «Pedidos enviados») ─────────────────────────

export type CheckoutOrder = Tables<"orders"> & {
  items: Pick<Tables<"order_items">, "name" | "quantity" | "unit">[];
  /** Número Multicaixa Express do produtor (producer_payment: visível a quem tem pedido com ele). */
  mcxPhone: string | null;
};

export const checkoutOrdersKey = (checkoutId: string | null) => [...buyerOrdersKey, "checkout", checkoutId] as const;

type CheckoutRow = Tables<"orders"> & { order_items: CheckoutOrder["items"] | null };

export async function fetchCheckoutOrders(supabase: BrowserClient, checkoutId: string, userId: string): Promise<CheckoutOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(name, quantity, unit)")
    .eq("checkout_id", checkoutId)
    .eq("buyer_id", userId)
    .order("created_at", { ascending: true })
    .order("ref", { ascending: true })
    .overrideTypes<CheckoutRow[], { merge: false }>();
  if (error) throw error;
  const rows = data ?? [];
  const prepaid = [...new Set(rows.filter((o) => o.payment_timing === "prepaid").map((o) => o.producer_id))];
  const phones: Record<string, string> = {};
  if (prepaid.length) {
    const { data: pay, error: payError } = await supabase.from("producer_payment").select("producer_id, mcx_phone").in("producer_id", prepaid);
    if (payError) throw payError;
    for (const p of pay ?? []) phones[p.producer_id] = p.mcx_phone;
  }
  return rows.map(({ order_items, ...o }) => ({ ...o, items: order_items ?? [], mcxPhone: phones[o.producer_id] ?? null }));
}

export function useCheckoutOrders(checkoutId: string | null, userId: string | null) {
  return useQuery({
    queryKey: [...checkoutOrdersKey(checkoutId), userId],
    enabled: !!checkoutId && !!userId,
    queryFn: () => fetchCheckoutOrders(createClient(), checkoutId!, userId!),
  });
}
