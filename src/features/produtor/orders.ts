import { formatItem, type ProductUnit } from "@/lib/format";
import { formatLongDate, formatRelativeDay, formatTime, formatWhen } from "@/lib/dates";
import { fulfillmentWords, orderStatusKey, type StatusKey } from "@/lib/order-status";
import type { Tables } from "@/lib/supabase/database.types";

// Pedidos do lado do produtor: o que cada linha do painel e da lista mostra.

export const ORDER_SELECT =
  "id, ref, status, payment_status, payment_timing, fulfillment, buyer_name, total, created_at, proof_sent_at, paid_at, scheduled_date, scheduled_window, order_items(name, quantity, unit)" as const;

export type ProducerOrder = Pick<
  Tables<"orders">,
  | "id"
  | "ref"
  | "status"
  | "payment_status"
  | "payment_timing"
  | "fulfillment"
  | "buyer_name"
  | "total"
  | "created_at"
  | "proof_sent_at"
  | "paid_at"
  | "scheduled_date"
  | "scheduled_window"
> & { order_items: { name: string; quantity: number; unit: ProductUnit }[] };

export type OrderFilter = "all" | StatusKey;

/** Filtros na URL de /painel/pedidos (?estado=pago). */
export const FILTER_SLUG: Record<OrderFilter, string> = {
  all: "todos",
  pending: "pendente",
  paid: "pago",
  confirmed: "combinado",
  delivered: "entregue",
  cancelled: "cancelado",
};

export function filterFromSlug(slug: string | string[] | null | undefined): OrderFilter {
  const s = Array.isArray(slug) ? slug[0] : slug;
  const found = (Object.keys(FILTER_SLUG) as OrderFilter[]).find((k) => FILTER_SLUG[k] === s);
  return found ?? "all";
}

export function orderLink(ref: string): string {
  return `/painel/pedidos/${ref}`;
}

/**
 * Cada etiqueta (lib/order-status) traduzida em filtros da base,
 * para a lista paginada não ter de filtrar no telemóvel.
 */
export type StatusQuery = { status?: Tables<"orders">["status"][]; payment?: Tables<"orders">["payment_status"] };

export const STATUS_QUERY: Record<StatusKey, StatusQuery> = {
  cancelled: { status: ["cancelled"] },
  delivered: { status: ["delivered"] },
  paid: { status: ["pending", "confirmed"], payment: "paid" },
  confirmed: { status: ["confirmed"], payment: "unpaid" },
  pending: { status: ["pending"], payment: "unpaid" },
};

export function matchesStatusQuery(o: Pick<Tables<"orders">, "status" | "payment_status">, q: StatusQuery): boolean {
  return (!q.status || q.status.includes(o.status)) && (!q.payment || o.payment_status === q.payment);
}

/** O comprador enviou o comprovativo e falta o produtor confirmar (o mesmo que to_confirm). */
export function isToConfirm(o: Pick<ProducerOrder, "status" | "payment_timing" | "payment_status" | "proof_sent_at">): boolean {
  return o.status === "pending" && o.payment_timing === "prepaid" && o.payment_status === "unpaid" && !!o.proof_sent_at;
}

/** Ainda há alguma coisa a fazer (nem entregue nem cancelado). */
export function isOpen(o: Pick<ProducerOrder, "status">): boolean {
  return o.status === "pending" || o.status === "confirmed";
}

/** «Pedidos em curso» do painel: Pendente e Combinado (por pagar, não cancelados). */
export function isInProgress(o: Pick<ProducerOrder, "status" | "payment_status">): boolean {
  const key = orderStatusKey(o);
  return key === "pending" || key === "confirmed";
}

/** Primeiro os que esperam confirmação de pagamento; depois os mais recentes. */
export function sortInProgress<T extends ProducerOrder>(orders: readonly T[]): T[] {
  return [...orders].sort((a, b) => {
    const c = Number(isToConfirm(b)) - Number(isToConfirm(a));
    return c !== 0 ? c : b.created_at.localeCompare(a.created_at);
  });
}

/** «Tomate 2 kg, cenoura 1 kg» (numa frase, só a primeira letra é maiúscula). */
export function itemsSummary(items: ProducerOrder["order_items"]): string {
  return items.map((i, n) => formatItem(n ? i.name[0].toLowerCase() + i.name.slice(1) : i.name, i.quantity, i.unit)).join(", ");
}

/** «TD-1042, hoje às 10:32» · «TD-1029, 8 nov» */
export function orderHeading(o: Pick<ProducerOrder, "ref" | "created_at">, now: Date): string {
  const when = formatWhen(o.created_at, now);
  return `${o.ref}, ${/^(Hoje|Ontem)/.test(when) ? `${when[0].toLowerCase()}${when.slice(1).replace(", ", " às ")}` : when}`;
}

/** «Pago hoje, 10:32» · «Pago ontem, 17:05» · «Pago a 8 nov» */
export function paidWhen(paidAt: string, now: Date): string {
  const when = formatWhen(paidAt, now);
  return /^(Hoje|Ontem)/.test(when) ? `Pago ${when[0].toLowerCase()}${when.slice(1)}` : `Pago a ${when}`;
}

/** «Levantamento hoje, 14h–16h» · «Entrega sábado, 21 nov, 10h–12h», ou null sem dia combinado. */
export function scheduleText(o: Pick<ProducerOrder, "fulfillment" | "scheduled_date" | "scheduled_window">, now: Date): string | null {
  if (!o.scheduled_date) return null;
  const relative = formatRelativeDay(o.scheduled_date, now);
  const day = relative === formatLongDate(o.scheduled_date) ? relative[0].toLowerCase() + relative.slice(1) : relative;
  const window = o.scheduled_window ? `, ${o.scheduled_window}` : "";
  return `${fulfillmentWords(o.fulfillment).Noun} ${day}${window}`;
}

/** Paga ao receber e ainda por pagar: «paga no local» ou «paga na entrega». */
export function payOnSiteText(o: Pick<ProducerOrder, "payment_timing" | "payment_status" | "status" | "fulfillment">): string | null {
  if (o.payment_timing !== "on_delivery" || o.payment_status !== "unpaid" || o.status === "cancelled") return null;
  return o.fulfillment === "pickup" ? "paga no local" : "paga na entrega";
}

/** Linha de destaque do cartão (10): comprovativo, ou dia combinado e forma de pagar. */
export function cardHighlight(o: ProducerOrder, now: Date): { tone: "proof" | "info"; text: string } | null {
  if (isToConfirm(o) && o.proof_sent_at) return { tone: "proof", text: `Comprovativo recebido às ${formatTime(o.proof_sent_at)}` };
  if (!isOpen(o)) return null;
  const schedule = scheduleText(o, now);
  if (!schedule) return null;
  const pay = payOnSiteText(o);
  return { tone: "info", text: pay ? `${schedule}. ${pay[0].toUpperCase()}${pay.slice(1)}` : schedule };
}

/** Segunda linha da coluna «Produtos» (w07): como e quando recebe. Só nos pedidos em aberto. */
export function fulfillmentLine(o: ProducerOrder, now: Date): string | null {
  if (!isOpen(o)) return null;
  return scheduleText(o, now) ?? fulfillmentWords(o.fulfillment).place;
}

/** Coluna «Comprovativo» (w07). */
export function proofCell(o: ProducerOrder): { tone: "new" | "seen" | "info" | "none"; text: string } {
  if (isToConfirm(o) && o.proof_sent_at) return { tone: "new", text: `Recebido ${formatTime(o.proof_sent_at)}` };
  if (o.proof_sent_at) return { tone: "seen", text: "Recebido" };
  const pay = payOnSiteText(o);
  if (pay) return { tone: "info", text: pay[0].toUpperCase() + pay.slice(1) };
  return { tone: "none", text: "—" };
}

/** Ação de cada linha: confirmar o pagamento, abrir a conversa ou só ver. */
export function orderAction(o: ProducerOrder): "confirm" | "chat" | "view" {
  if (isToConfirm(o)) return "confirm";
  return isOpen(o) ? "chat" : "view";
}
