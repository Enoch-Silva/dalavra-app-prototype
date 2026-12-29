import { pickupPlace } from "@/features/cesta/texts";
import type { Tables } from "@/lib/supabase/database.types";
import { formatRelativeDay, formatShortDate, formatTime, luandaDate, todayISO, addDays } from "@/lib/dates";
import type { OrderItem } from "./types";

/** «Tomate maduro», «Cenoura fresca» → «tomate, cenoura» (cabeçalho do chat, design 14). */
export function itemsSummary(items: Pick<OrderItem, "name">[]): string {
  const words: string[] = [];
  for (const i of items) {
    const w = i.name.trim().split(/\s+/)[0]?.toLowerCase();
    if (w && !words.includes(w)) words.push(w);
  }
  return words.join(", ");
}

/** «Rua 12, Casa 34, Kikuxi — Viana» → «Viana» (linha da entrega nos produtos, design 11). */
export function placeArea(placeText: string): string {
  const parts = placeText.split(" — ");
  return parts[parts.length - 1].trim();
}

/** «Recebido hoje às 10:32» · «recebido ontem às 17:05» · «recebido a 8 nov às 9:10». */
export function atText(prefix: string, iso: string, now: Date = new Date()): string {
  const day = luandaDate(iso);
  const today = todayISO(now);
  const when =
    day === today || day === addDays(today, -1) ? formatRelativeDay(day, now) : `a ${formatShortDate(day)}`;
  return `${prefix} ${when} às ${formatTime(iso)}`;
}

type Order = Tables<"orders">;

/** «Rua 12, Casa 34, Kikuxi — Viana» · «Na horta, Kikolo, junto ao mercado, Cacuaco» */
export function placeLine(order: Pick<Order, "fulfillment" | "place_text" | "producer_name">): string {
  if (order.fulfillment === "delivery") return order.place_text;
  const where = pickupPlace(order.producer_name);
  return `${where[0].toUpperCase()}${where.slice(1)}, ${order.place_text}`;
}

/** Textos prontos do WhatsApp (designs 19–22, w11, w12). */
export function whatsappTexts(order: Pick<Order, "ref" | "fulfillment" | "buyer_name">) {
  return {
    /** Cabeçalho do chat do comprador. */
    buyer: `Olá, sobre o pedido ${order.ref} no daLavra.`,
    /** Cartão da entrega combinada. */
    buyerDelivery: `Olá, sobre ${order.fulfillment === "delivery" ? "a entrega" : "o levantamento"} do pedido ${order.ref}.`,
    producer: `Olá ${order.buyer_name.trim().split(/\s+/)[0]}, sobre o pedido ${order.ref}.`,
  };
}

/** A proposta à espera de resposta, se houver (a base de dados só deixa uma aberta por pedido). */
export function openProposal<P extends Pick<Tables<"delivery_proposals">, "status">>(proposals: readonly P[]): P | null {
  return proposals.findLast((p) => p.status === "open") ?? null;
}
