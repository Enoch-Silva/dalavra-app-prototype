import type { StatusKey } from "@/lib/order-status";
import type { Enums } from "@/lib/supabase/database.types";

export type OrderFilter = "all" | StatusKey;

export type FilterConditions = {
  status?: Enums<"order_status">[];
  paymentStatus?: Enums<"payment_status">;
};

/**
 * Condições na base de dados equivalentes à etiqueta (lib/order-status, secção 6):
 * 1) cancelled → Cancelado; 2) delivered → Entregue; 3) pago → Pago; 4) confirmed → Combinado; 5) Pendente.
 */
export function filterConditions(filter: OrderFilter): FilterConditions {
  switch (filter) {
    case "all":
      return {};
    case "cancelled":
      return { status: ["cancelled"] };
    case "delivered":
      return { status: ["delivered"] };
    case "paid":
      return { status: ["pending", "confirmed"], paymentStatus: "paid" };
    case "confirmed":
      return { status: ["confirmed"], paymentStatus: "unpaid" };
    case "pending":
      return { status: ["pending"], paymentStatus: "unpaid" };
  }
}

export function matchesConditions(
  o: { status: Enums<"order_status">; payment_status: Enums<"payment_status"> },
  c: FilterConditions,
): boolean {
  return (!c.status || c.status.includes(o.status)) && (!c.paymentStatus || c.paymentStatus === o.payment_status);
}
