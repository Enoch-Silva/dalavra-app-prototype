import type { Enums } from "@/lib/supabase/database.types";

/** "A" · "A e B" · "A, B e C" */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

const PLACES: Record<string, string> = {
  quinta: "na quinta",
  horta: "na horta",
  fazenda: "na fazenda",
  granja: "na granja",
  lavra: "na lavra",
  machamba: "na machamba",
  chacara: "na chácara",
  sitio: "no sítio",
  pomar: "no pomar",
  viveiro: "no viveiro",
};

/**
 * «Levantar na quinta», «na horta» (design 03): vem do nome do produtor.
 * "Quinta Nova Esperança" → "na quinta"; "Horta do Sr. Manuel" → "na horta"; outros → "no local".
 */
export function pickupPlace(producerName: string | null | undefined): string {
  const first = (producerName ?? "")
    .trim()
    .split(/\s+/)[0]
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return (first && PLACES[first]) || "no local";
}

/** "Entrega em Viana, Belas e Cacuaco" */
export function deliveryZonesText(zones: string[]): string | null {
  return zones.length ? `Entrega em ${listNames(zones)}` : null;
}

export type PaymentOption = {
  value: Enums<"payment_timing">;
  title: string;
  description: string;
  /** Texto mais curto do web (w03), quando difere do mobile. */
  webDescription?: string;
};

/** «Quando quer pagar?» — textos e ordem do design 03 e w03, que mudam com a forma de receção. */
export function paymentOptions(fulfillment: Enums<"fulfillment">, place: string): PaymentOption[] {
  if (fulfillment === "delivery") {
    return [
      { value: "prepaid", title: "Pagar agora", description: "Por Multicaixa Express. Envia o comprovativo no chat." },
      {
        value: "on_delivery",
        title: "Pagar na entrega",
        description: "Em dinheiro ou Multicaixa Express, quando receber os produtos.",
        webDescription: "Em dinheiro ou Multicaixa Express, quando receber.",
      },
    ];
  }
  return [
    { value: "on_delivery", title: "Pagar no levantamento", description: `Em dinheiro ou Multicaixa Express, ${place}.` },
    { value: "prepaid", title: "Pagar agora", description: "Por Multicaixa Express, antes de levantar." },
  ];
}

/** A primeira opção do design é a que vem escolhida. */
export function defaultPaymentTiming(fulfillment: Enums<"fulfillment">): Enums<"payment_timing"> {
  return paymentOptions(fulfillment, "").at(0)!.value;
}
