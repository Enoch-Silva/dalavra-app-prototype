import type { QueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { ORDER_SELECT, STATUS_QUERY, sortInProgress, type OrderFilter, type ProducerOrder } from "./orders";

// Leituras do produtor. Servem o servidor (primeira pintura) e o cliente (React Query):
// recebem o cliente Supabase de cada lado. A RLS deixa ver os produtos ativos de todos,
// por isso filtra-se sempre por producer_id.

type Client = SupabaseClient<Database>;

export const producerKeys = {
  all: ["produtor"] as const,
  products: ["produtor", "produtos"] as const,
  productCounts: ["produtor", "produtos", "contagem"] as const,
  orders: ["produtor", "pedidos"] as const,
  inProgress: ["produtor", "pedidos", "em-curso"] as const,
  paidRecently: ["produtor", "pedidos", "pagos"] as const,
  recent: (filter: OrderFilter) => ["produtor", "pedidos", "recentes", filter] as const,
  list: (filter: OrderFilter) => ["produtor", "pedidos", "lista", filter] as const,
};

/**
 * Depois de mudar um pedido (marcar como pago, combinar, cancelar…), o painel e a lista
 * voltam a ler. Para usar também na página do pedido do produtor.
 */
export function invalidateProducerData(qc: QueryClient) {
  return Promise.all([qc.invalidateQueries({ queryKey: ["producer-dashboard"] }), qc.invalidateQueries({ queryKey: producerKeys.all })]);
}

// ─── Produtos ──────────────────────────────────────────────────────────────

const PRODUCT_SELECT =
  "id, name, price, unit, stock, is_active, delivery_available, category_id, created_at, categories(name), product_images(path, position)" as const;

export async function fetchMyProducts(supabase: Client, producerId: string) {
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("producer_id", producerId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => {
    const images = [...(p.product_images ?? [])].sort((a, b) => a.position - b.position);
    return {
      id: p.id,
      name: p.name,
      price: p.price,
      unit: p.unit,
      stock: p.stock,
      is_active: p.is_active,
      delivery_available: p.delivery_available,
      category_id: p.category_id,
      category: p.categories?.name ?? "",
      image: images[0]?.path ?? null,
    };
  });
}

export type MyProduct = Awaited<ReturnType<typeof fetchMyProducts>>[number];

/** Ativos (visíveis no catálogo) e esgotados (stock 0), como no 12, w07 e w09. */
export function productCounts(products: readonly Pick<MyProduct, "is_active" | "stock">[]) {
  return {
    active: products.filter((p) => p.is_active).length,
    soldOut: products.filter((p) => p.stock === 0).length,
  };
}

export async function fetchProductCounts(supabase: Client, producerId: string) {
  const { data, error } = await supabase.from("products").select("is_active, stock").eq("producer_id", producerId);
  if (error) throw error;
  return productCounts(data ?? []);
}

// ─── Indicadores ───────────────────────────────────────────────────────────

export async function fetchDashboard(supabase: Client) {
  const { data, error } = await supabase.from("producer_dashboard").select("*").maybeSingle();
  if (error) throw error;
  return {
    to_confirm: Number(data?.to_confirm ?? 0),
    receivable: Number(data?.receivable ?? 0),
    paid_7d: Number(data?.paid_7d ?? 0),
  };
}

export type DashboardNumbers = Awaited<ReturnType<typeof fetchDashboard>>;

// ─── Pedidos ───────────────────────────────────────────────────────────────

/** Pendentes e combinados por pagar; os que esperam confirmação vêm primeiro. */
export async function fetchInProgress(supabase: Client, producerId: string): Promise<ProducerOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("producer_id", producerId)
    .in("status", ["pending", "confirmed"])
    .eq("payment_status", "unpaid")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return sortInProgress(data ?? []);
}

/** Os últimos pagamentos registados. */
export async function fetchPaidRecently(supabase: Client, producerId: string, limit = 3): Promise<ProducerOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("producer_id", producerId)
    .eq("payment_status", "paid")
    .order("paid_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export type OrdersCursor = { created_at: string; id: string };
export type OrdersPage = { rows: ProducerOrder[]; next: OrdersCursor | null };

/** Uma página de pedidos (mais recentes primeiro), com cursor (created_at, id) para «Ver mais». */
export async function fetchOrdersPage(
  supabase: Client,
  producerId: string,
  filter: OrderFilter,
  cursor: OrdersCursor | null,
  limit = 20,
): Promise<OrdersPage> {
  let query = supabase.from("orders").select(ORDER_SELECT).eq("producer_id", producerId);
  if (filter !== "all") {
    const q = STATUS_QUERY[filter];
    if (q.status) query = query.in("status", q.status);
    if (q.payment) query = query.eq("payment_status", q.payment);
  }
  if (cursor) {
    query = query.or(`created_at.lt."${cursor.created_at}",and(created_at.eq."${cursor.created_at}",id.lt.${cursor.id})`);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throw error;
  const rows = data ?? [];
  const more = rows.length > limit;
  const page = more ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return { rows: page, next: more && last ? { created_at: last.created_at, id: last.id } : null };
}
