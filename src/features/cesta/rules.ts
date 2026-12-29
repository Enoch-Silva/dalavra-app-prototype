import { errorMessage } from "@/lib/errors";
import type { Enums } from "@/lib/supabase/database.types";
import { itemProblem, type CartSnapshot, type ProducerSnapshot } from "./snapshot";
import type { CartGroup, CartItem, ProducerChoice } from "./store";
import { defaultPaymentTiming, listNames } from "./texts";

export type Fulfillment = Enums<"fulfillment">;
export type PaymentTiming = Enums<"payment_timing">;

/** Morada do comprador, como a cesta a mostra. */
export type AddressOption = {
  id: string;
  label: string;
  street: string;
  reference: string | null;
  municipalityId: number;
  municipality: string;
  isDefault: boolean;
};

/** "Rua 12, Casa 34, Kikuxi — Viana" (igual ao place_text que o create_orders grava). */
export function addressLine(a: Pick<AddressOption, "street" | "municipality">): string {
  return a.municipality ? `${a.street} — ${a.municipality}` : a.street;
}

// ── Entrega ao domicílio (plano, secção 6) ────────────────────────────────────

export type DeliveryRule =
  | { ok: true }
  | { ok: false; reason: "producer" }
  | { ok: false; reason: "products"; productNames: string[] };

/**
 * A entrega só é possível se o produtor entrega E todos os produtos dele na cesta a permitem.
 * Se um produto não permitir, diz qual.
 */
export function deliveryRule(
  producer: Pick<ProducerSnapshot, "deliveryEnabled">,
  items: Pick<CartItem, "name" | "deliveryAvailable">[],
): DeliveryRule {
  if (!producer.deliveryEnabled) return { ok: false, reason: "producer" };
  const blocking = items.filter((i) => !i.deliveryAvailable).map((i) => i.name);
  return blocking.length ? { ok: false, reason: "products", productNames: blocking } : { ok: true };
}

/** Texto a mostrar quando a entrega não é possível. */
export function deliveryBlockedMessage(rule: DeliveryRule): string | null {
  if (rule.ok) return null;
  if (rule.reason === "producer") return "Este produtor não faz entregas ao domicílio.";
  const names = rule.productNames;
  return names.length === 1
    ? `${names[0]} só pode ser levantado no local.`
    : `${listNames(names)} só podem ser levantados no local.`;
}

// ── Escolha por produtor ─────────────────────────────────────────────────────

export type EffectiveChoice = {
  /** null: nenhuma forma de receber é possível neste momento. */
  fulfillment: Fulfillment | null;
  paymentTiming: PaymentTiming;
  address: AddressOption | null;
  addressInZone: boolean;
  pickupAvailable: boolean;
  delivery: DeliveryRule;
};

export function inZone(address: Pick<AddressOption, "municipalityId">, producer: Pick<ProducerSnapshot, "zones">): boolean {
  return producer.zones.some((z) => z.id === address.municipalityId);
}

/**
 * O que vale para o produtor: a escolha guardada, se ainda for possível; senão a primeira opção possível.
 * Morada: a escolhida; senão a padrão se estiver na zona; senão a primeira na zona.
 */
export function resolveChoice(
  choice: ProducerChoice | undefined,
  producer: ProducerSnapshot,
  items: Pick<CartItem, "name" | "deliveryAvailable">[],
  addresses: AddressOption[],
): EffectiveChoice {
  const delivery = deliveryRule(producer, items);
  const pickupAvailable = producer.pickupEnabled;
  let fulfillment: Fulfillment | null;
  if (choice?.fulfillment === "delivery" && delivery.ok) fulfillment = "delivery";
  else if (choice?.fulfillment === "pickup" && pickupAvailable) fulfillment = "pickup";
  else fulfillment = pickupAvailable ? "pickup" : delivery.ok ? "delivery" : null;

  const paymentTiming = choice?.paymentTiming ?? defaultPaymentTiming(fulfillment ?? "pickup");

  let address: AddressOption | null = null;
  if (fulfillment === "delivery") {
    address =
      addresses.find((a) => a.id === choice?.addressId) ??
      addresses.find((a) => a.isDefault && inZone(a, producer)) ??
      addresses.find((a) => inZone(a, producer)) ??
      null;
  }
  return {
    fulfillment,
    paymentTiming,
    address,
    addressInZone: !!address && inZone(address, producer),
    pickupAvailable,
    delivery,
  };
}

export type GroupTotals = { items: number; fee: number; total: number };

export function groupTotals(group: Pick<CartGroup, "itemsTotal">, fulfillment: Fulfillment | null | undefined, producer?: Pick<ProducerSnapshot, "deliveryFee">): GroupTotals {
  const fee = fulfillment === "delivery" ? (producer?.deliveryFee ?? 0) : 0;
  return { items: group.itemsTotal, fee, total: group.itemsTotal + fee };
}

// ── Verificação antes de enviar ──────────────────────────────────────────────

export type CartIssue = { producerId: string; productId: string | null; message: string };

const msg = (code: string, name?: string) => errorMessage({ message: code }, name).message;

/**
 * Problemas que se sabem antes de chamar o servidor (com a cesta revalidada).
 * Sem revalidação (sem rede, por exemplo) não se bloqueia: o create_orders decide.
 */
export function validateGroup(group: CartGroup, snap: CartSnapshot | undefined, choice: EffectiveChoice | undefined): CartIssue[] {
  if (!snap) return [];
  const issues: CartIssue[] = [];
  for (const item of group.items) {
    const problem = itemProblem(item, snap);
    if (problem === "unavailable") issues.push({ producerId: group.producerId, productId: item.productId, message: msg("PRODUCT_UNAVAILABLE", item.name) });
    if (problem === "soldout") issues.push({ producerId: group.producerId, productId: item.productId, message: msg("OUT_OF_STOCK", item.name) });
  }
  if (!snap.producers[group.producerId] || !choice) return issues;
  if (choice.fulfillment === null) {
    issues.push({
      producerId: group.producerId,
      productId: null,
      message: deliveryBlockedMessage(choice.delivery) ?? msg("DELIVERY_UNAVAILABLE"),
    });
  } else if (choice.fulfillment === "delivery" && (!choice.address || !choice.addressInZone)) {
    issues.push({ producerId: group.producerId, productId: null, message: msg("ADDRESS_OUT_OF_ZONE") });
  }
  return issues;
}
