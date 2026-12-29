import { errorMessage, type ErrorCode } from "@/lib/errors";
import type { Tables } from "@/lib/supabase/database.types";
import { useCart, type CartGroup, type CartItem } from "./store";
import type { Fulfillment, PaymentTiming } from "./rules";

// Envio da cesta com create_orders (plano, secções 5 e 7, Fase 6).

/** Um elemento de p_orders, como o create_orders o espera. */
export type OrderInput = {
  producer_id: string;
  fulfillment: Fulfillment;
  payment_timing: PaymentTiming;
  address_id: string | null;
  items: { product_id: string; quantity: number; expected_price: number }[];
};

export type SendChoice = { fulfillment: Fulfillment; paymentTiming: PaymentTiming; addressId: string | null };

/** p_orders a partir da cesta agrupada e da escolha de cada produtor. */
export function buildOrders(groups: CartGroup[], choices: Record<string, SendChoice>): OrderInput[] {
  return groups.map((g) => {
    const c = choices[g.producerId];
    if (!c) throw new Error(`Falta a escolha do produtor ${g.producerId}`);
    return {
      producer_id: g.producerId,
      fulfillment: c.fulfillment,
      payment_timing: c.paymentTiming,
      address_id: c.fulfillment === "delivery" ? c.addressId : null,
      items: g.items.map((i) => ({ product_id: i.productId, quantity: i.quantity, expected_price: i.price })),
    };
  });
}

type RpcError = { message?: string; details?: string | null; code?: string };
export type CreateOrdersRpc = (args: {
  p_checkout: string;
  p_orders: OrderInput[];
}) => PromiseLike<{ data: Tables<"orders">[] | null; error: RpcError | null }>;

export type SubmitResult =
  | { ok: true; checkoutId: string; orders: Tables<"orders">[] }
  | { ok: false; checkoutId: string; error: RpcError };

let inflight: Promise<SubmitResult> | null = null;

/**
 * Envia a cesta. O checkout_id nasce aqui (ensureCheckoutId) e repete-se nas novas tentativas:
 * se a rede cair depois de o servidor gravar, a repetição devolve os mesmos pedidos em vez de os duplicar.
 * Só muda depois do sucesso (completeCheckout) ou quando a cesta muda (o store põe-no a null).
 * Dois toques enquanto o primeiro envio decorre devolvem o mesmo resultado (um só pedido ao servidor).
 *
 * beforeComplete corre antes de a cesta ser esvaziada (para a página já estar a sair e não mostrar «cesta vazia»).
 */
export function submitCheckout(
  rpc: CreateOrdersRpc,
  orders: OrderInput[],
  beforeComplete?: (checkoutId: string) => void,
): Promise<SubmitResult> {
  if (inflight) return inflight;
  inflight = (async (): Promise<SubmitResult> => {
    const checkoutId = useCart.getState().ensureCheckoutId();
    try {
      const { data, error } = await rpc({ p_checkout: checkoutId, p_orders: orders });
      if (error) return { ok: false, checkoutId, error };
      beforeComplete?.(checkoutId);
      useCart.getState().completeCheckout(orders.map((o) => o.producer_id));
      return { ok: true, checkoutId, orders: data ?? [] };
    } catch (e) {
      // Rede em baixo, por exemplo: o checkoutId fica para a próxima tentativa.
      return { ok: false, checkoutId, error: { message: e instanceof Error ? e.message : String(e) } };
    }
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

// ── Erros do create_orders ───────────────────────────────────────────────────

/** Depois destes, a cesta volta a ser revalidada com o servidor. */
const REVALIDATE: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "PRICE_CHANGED",
  "OUT_OF_STOCK",
  "PRODUCT_UNAVAILABLE",
  "PRODUCER_UNAVAILABLE",
  "PRODUCT_NOT_DELIVERABLE",
  "DELIVERY_UNAVAILABLE",
  "PICKUP_UNAVAILABLE",
  "ADDRESS_OUT_OF_ZONE",
]);

const ADDRESS_CODES: ReadonlySet<ErrorCode> = new Set<ErrorCode>(["ADDRESS_REQUIRED", "ADDRESS_OUT_OF_ZONE"]);

export type SendErrorView = {
  code: ErrorCode | null;
  message: string;
  /** Produto a que o erro se refere (vem em error.details). */
  productId: string | null;
  /** Produtor a que o erro se refere, quando se consegue saber. Sem produtor: mostrar junto do botão. */
  producerId: string | null;
  revalidate: boolean;
  /** Voltar a ler as moradas. */
  reloadAddresses: boolean;
  /** PROFILE_INCOMPLETE: mostrar ligação para /perfil. */
  profileLink: boolean;
  /** NOT_AUTHENTICATED: ir para /entrar?next=/cesta. */
  signIn: boolean;
};

/**
 * Traduz o erro do create_orders e diz onde o mostrar.
 * Os erros de produto trazem o id em error.details; o nome vem da cesta.
 * Os erros de produtor não trazem id: deduz-se pelo pedido quando só um pode ser o culpado.
 */
export function describeSendError(
  error: RpcError,
  ctx: { items: Record<string, CartItem>; orders: OrderInput[]; userId: string | null; producerNames?: Record<string, string> },
): SendErrorView {
  const base = errorMessage(error);
  const code = base.code;
  const product = base.productId ? ctx.items[base.productId] : undefined;

  let producerId: string | null = product?.producerId ?? null;
  if (!producerId) {
    const only = (list: OrderInput[]) => (list.length === 1 ? list[0].producer_id : null);
    switch (code) {
      case "OWN_PRODUCT":
        producerId = ctx.orders.find((o) => o.producer_id === ctx.userId)?.producer_id ?? only(ctx.orders);
        break;
      case "DELIVERY_UNAVAILABLE":
      case "ADDRESS_REQUIRED":
      case "ADDRESS_OUT_OF_ZONE":
        producerId = only(ctx.orders.filter((o) => o.fulfillment === "delivery"));
        break;
      case "PICKUP_UNAVAILABLE":
        producerId = only(ctx.orders.filter((o) => o.fulfillment === "pickup"));
        break;
      case "PRODUCER_UNAVAILABLE":
        producerId = only(ctx.orders);
        break;
    }
  }

  const name =
    product?.name ??
    (code === "PRODUCER_UNAVAILABLE" && producerId ? (ctx.producerNames?.[producerId] ?? null) : null);
  const { message } = errorMessage(error, name);

  return {
    code,
    message,
    productId: product ? product.productId : null,
    producerId,
    revalidate: !!code && REVALIDATE.has(code),
    reloadAddresses: !!code && ADDRESS_CODES.has(code),
    profileLink: code === "PROFILE_INCOMPLETE",
    signIn: code === "NOT_AUTHENTICATED",
  };
}
