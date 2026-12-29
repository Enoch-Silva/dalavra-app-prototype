import type { Tables } from "@/lib/supabase/database.types";

type OrderLike = Pick<Tables<"orders">, "status" | "payment_status">;

export type StatusKey = "cancelled" | "delivered" | "paid" | "confirmed" | "pending";
export type StatusTone = "warn" | "ok" | "info" | "done" | "danger";

export const STATUS_LABEL: Record<StatusKey, string> = {
  pending: "Pendente",
  paid: "Pago",
  confirmed: "Combinado",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

export const STATUS_TONE: Record<StatusKey, StatusTone> = {
  pending: "warn",
  paid: "ok",
  confirmed: "info",
  delivered: "done",
  cancelled: "danger",
};

/** Plano, secção 6: a ordem importa. */
export function orderStatusKey(o: OrderLike): StatusKey {
  if (o.status === "cancelled") return "cancelled";
  if (o.status === "delivered") return "delivered";
  if (o.payment_status === "paid") return "paid";
  if (o.status === "confirmed") return "confirmed";
  return "pending";
}

export function orderStatus(o: OrderLike) {
  const key = orderStatusKey(o);
  return { key, label: STATUS_LABEL[key], tone: STATUS_TONE[key] };
}

/** Filtros das listas de pedidos (secção 9: iguais no mobile e no web). */
export const ORDER_FILTERS: { key: "all" | StatusKey; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Pendente" },
  { key: "paid", label: "Pago" },
  { key: "confirmed", label: "Combinado" },
  { key: "delivered", label: "Entregue" },
  { key: "cancelled", label: "Cancelado" },
];

/** Textos que mudam com a forma de receção. */
export function fulfillmentWords(fulfillment: Tables<"orders">["fulfillment"]) {
  return fulfillment === "delivery"
    ? {
        noun: "entrega",
        Noun: "Entrega",
        proposal: "Proposta de entrega",
        propose: "Propor entrega",
        agreed: "Entrega combinada",
        place: "Entrega ao domicílio",
      }
    : {
        noun: "levantamento",
        Noun: "Levantamento",
        proposal: "Proposta de levantamento",
        propose: "Propor levantamento",
        agreed: "Levantamento combinado",
        place: "Levantamento no local",
      };
}
