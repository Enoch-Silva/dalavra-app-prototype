import type { Tables } from "@/lib/supabase/database.types";
import type { OrderRole } from "./top-case";

export type { OrderRole };

export type OrderItem = Tables<"order_items"> & {
  /** URL da foto pequena (400 px) do produto, ou null. */
  thumb: string | null;
};

/** Tudo o que a página de um pedido precisa, lido no servidor com a sessão (RLS). */
export type OrderBundle = {
  role: OrderRole;
  userId: string;
  order: Tables<"orders">;
  items: OrderItem[];
  proposals: Tables<"delivery_proposals">[];
  messages: Tables<"order_messages">[];
  /** Número Multicaixa Express do produtor (só para o comprador, a pagar agora). */
  mcxPhone: string | null;
  /** WhatsApp da outra parte: get_order_contact devolve null antes de Pago ou Combinado. */
  contact: string | null;
};
