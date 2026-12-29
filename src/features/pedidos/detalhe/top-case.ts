// Que topo mostrar em /pedidos/[ref] e /painel/pedidos/[ref] (plano, secção 6) e o que cada
// parte pode fazer. Lógica pura: testada em top-case.test.ts.

import type { Tables } from "@/lib/supabase/database.types";

type OrderState = Pick<Tables<"orders">, "status" | "payment_timing" | "payment_status" | "proof_sent_at">;

export type OrderRole = "buyer" | "producer";

/** Topo do comprador, um caso por linha da tabela da secção 6 (+ entregue e cancelado). */
export type BuyerTopCase =
  | "prepaid-unpaid" // 14: valor, número MCX, referência, copiar
  | "prepaid-proof-sent" // 14: o mesmo + «A aguardar que o produtor confirme»
  | "paid-unscheduled" // 19: «Falta combinar o dia»
  | "paid-scheduled" // 20: cartão da entrega, WhatsApp, Recebi os produtos
  | "on-delivery-pending" // 04, cartão TD-1043: valor fixo, «O produtor propõe o dia no chat»
  | "on-delivery-scheduled" // 21: cartão, «Vou pagar com», Recebi os produtos
  | "delivered"
  | "cancelled";

export function buyerTopCase(o: OrderState): BuyerTopCase {
  if (o.status === "cancelled") return "cancelled";
  if (o.status === "delivered") return "delivered";
  if (o.payment_timing === "prepaid") {
    if (o.payment_status !== "paid") return o.proof_sent_at ? "prepaid-proof-sent" : "prepaid-unpaid";
    return o.status === "confirmed" ? "paid-scheduled" : "paid-unscheduled";
  }
  return o.status === "confirmed" ? "on-delivery-scheduled" : "on-delivery-pending";
}

/** Topo do produtor (secção 6). */
export type ProducerTopCase =
  | "prepaid-unpaid" // 11, 16, w08: pedido e «Marcar como pago»
  | "propose" // 18, w12: «Propor entrega» / «Propor levantamento»
  | "paid-scheduled" // pago e combinado (não está na tabela; cartão da entrega)
  | "on-delivery-scheduled" // 22: valor a receber, duas confirmações, «Recebi o pagamento e entreguei»
  | "delivered-unpaid" // decisão 6: o cliente já recebeu e falta registar o dinheiro
  | "delivered"
  | "cancelled";

export function producerTopCase(o: OrderState): ProducerTopCase {
  if (o.status === "cancelled") return "cancelled";
  if (o.status === "delivered") return o.payment_status === "paid" ? "delivered" : "delivered-unpaid";
  if (o.payment_timing === "prepaid" && o.payment_status !== "paid") return "prepaid-unpaid";
  if (o.status === "confirmed") return o.payment_timing === "prepaid" ? "paid-scheduled" : "on-delivery-scheduled";
  return "propose";
}

/**
 * «Cancelar pedido» (cancel_order): pendente ou combinado e sem pagamento registado (decisão 4).
 * O comprador não pode depois de enviar o comprovativo (decisão 5).
 */
export function canCancel(o: OrderState, role: OrderRole): boolean {
  if (o.status !== "pending" && o.status !== "confirmed") return false;
  if (o.payment_status === "paid") return false;
  if (role === "buyer" && o.proof_sent_at) return false;
  return true;
}

/** «O cliente não apareceu» (cancel_order com p_no_show): ao receber, combinado, a partir do dia. */
export function canReportNoShow(o: OrderState & Pick<Tables<"orders">, "scheduled_date">, today: string): boolean {
  return o.payment_timing === "on_delivery" && o.status === "confirmed" && o.payment_status === "unpaid" && !!o.scheduled_date && o.scheduled_date <= today;
}

/** O interruptor «É o comprovativo de pagamento» (a RLS só aceita is_payment_proof neste caso). */
export function canSendProof(o: OrderState, role: OrderRole): boolean {
  return role === "buyer" && o.payment_timing === "prepaid" && o.payment_status === "unpaid" && o.status !== "cancelled";
}
