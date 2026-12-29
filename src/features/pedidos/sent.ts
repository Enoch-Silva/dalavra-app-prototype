import { pickupPlace } from "@/features/cesta/texts";
import { formatItem } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";

type SentOrder = Pick<Tables<"orders">, "ref" | "payment_timing" | "fulfillment" | "producer_name">;

/** "o TD-1042" · "o TD-1042 e o TD-1043" */
function refs(list: SentOrder[]): string {
  const parts = list.map((o) => `o ${o.ref}`);
  return parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Frase do cabeçalho do 04:
 * «Pague o TD-1042 agora pelo Multicaixa Express. O TD-1043 paga-se no levantamento, ao preço combinado.»
 */
export function sentSummary(orders: SentOrder[]): string {
  const sentences: string[] = [];
  const prepaid = orders.filter((o) => o.payment_timing === "prepaid");
  if (prepaid.length) sentences.push(`Pague ${refs(prepaid)} agora pelo Multicaixa Express.`);
  for (const fulfillment of ["pickup", "delivery"] as const) {
    const later = orders.filter((o) => o.payment_timing === "on_delivery" && o.fulfillment === fulfillment);
    if (!later.length) continue;
    const verb = later.length === 1 ? "paga-se" : "pagam-se";
    const when = fulfillment === "pickup" ? "no levantamento" : "na entrega";
    sentences.push(`${cap(refs(later))} ${verb} ${when}, ao preço combinado.`);
  }
  return sentences.join(" ");
}

/** Faixa verde do w04: «2 pedidos enviados.» + o que fazer a seguir. */
export function sentBannerText(orders: SentOrder[]): { title: string; body: string } {
  const n = orders.length;
  const title = n === 1 ? "1 pedido enviado." : `${n} pedidos enviados.`;
  const allPrepaid = n > 0 && orders.every((o) => o.payment_timing === "prepaid");
  const body = allPrepaid
    ? n === 1
      ? "Pague ao produtor por Multicaixa Express e envie o comprovativo no chat do pedido."
      : "Pague a cada produtor por Multicaixa Express e envie o comprovativo no chat de cada pedido."
    : sentSummary(orders);
  return { title, body };
}

/** «Tomate 2 kg, cenoura 1 kg, entrega ao domicílio» (cartão do 04): uma frase, só a primeira letra é maiúscula. */
export function orderLine(order: Pick<Tables<"orders">, "fulfillment" | "producer_name"> & { items: Pick<Tables<"order_items">, "name" | "quantity" | "unit">[] }): string {
  const items = order.items.map((i, n) => formatItem(n ? i.name.charAt(0).toLowerCase() + i.name.slice(1) : i.name, i.quantity, i.unit));
  const how = order.fulfillment === "delivery" ? "entrega ao domicílio" : `levantar ${pickupPlace(order.producer_name)}`;
  return [...items, how].join(", ");
}
