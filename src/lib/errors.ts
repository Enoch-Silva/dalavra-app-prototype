// Plano, secção 5: códigos estáveis devolvidos pelas funções SQL em error.message.

type PgError = { message?: string; details?: string | null; code?: string } | null | undefined;

export const ERROR_CODES = [
  "PRICE_CHANGED",
  "OUT_OF_STOCK",
  "PRODUCT_UNAVAILABLE",
  "PRODUCER_UNAVAILABLE",
  "PRODUCT_NOT_DELIVERABLE",
  "DELIVERY_UNAVAILABLE",
  "PICKUP_UNAVAILABLE",
  "ADDRESS_REQUIRED",
  "ADDRESS_OUT_OF_ZONE",
  "PROFILE_INCOMPLETE",
  "OWN_PRODUCT",
  "PROOF_ALREADY_SENT",
  "DATE_IN_PAST",
  "INVALID_STATE",
  "ORDER_NOT_FOUND",
  "PRODUCER_PROPOSES_FIRST",
  "EMPTY_CART",
  "INVALID_QUANTITY",
  "NOT_AUTHENTICATED",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export function errorCode(error: PgError): ErrorCode | null {
  const msg = error?.message ?? "";
  return (ERROR_CODES as readonly string[]).find((c) => msg === c || msg.includes(c)) as ErrorCode | null ?? null;
}

/** O id do produto vem em error.details para os erros de produto. */
export function errorProductId(error: PgError): string | null {
  const d = error?.details?.trim();
  return d && /^[0-9a-f-]{36}$/i.test(d) ? d : null;
}

/** Erro de chave duplicada do Postgres (mensagem já enviada, por exemplo). */
export function isDuplicate(error: PgError): boolean {
  return error?.code === "23505";
}

export type ErrorMessage = { code: ErrorCode | null; message: string; productId: string | null; reload: boolean };

/**
 * Mensagem para mostrar ao utilizador.
 * productName: nome do produto indicado em error.details (quando a página o conhece).
 */
export function errorMessage(error: PgError, productName?: string | null): ErrorMessage {
  const code = errorCode(error);
  const productId = errorProductId(error);
  const name = productName ?? "Um produto";
  let message: string;
  let reload = false;
  switch (code) {
    case "PRICE_CHANGED":
      message = `O preço de ${productName ?? "um produto"} mudou. Reveja a cesta antes de enviar.`;
      break;
    case "OUT_OF_STOCK":
      message = `Já não há ${productName ?? "um dos produtos"} nessa quantidade.`;
      break;
    case "PRODUCT_UNAVAILABLE":
    case "PRODUCER_UNAVAILABLE":
      message = `${name} deixou de estar disponível.`;
      break;
    case "PRODUCT_NOT_DELIVERABLE":
      message = `${name} só pode ser levantado no local.`;
      break;
    case "DELIVERY_UNAVAILABLE":
    case "PICKUP_UNAVAILABLE":
      message = "O produtor mudou as opções de entrega. Escolha outra vez.";
      break;
    case "ADDRESS_REQUIRED":
    case "ADDRESS_OUT_OF_ZONE":
      message = "Escolha uma morada dentro da zona de entrega.";
      break;
    case "PROFILE_INCOMPLETE":
      message = "Complete o nome e o telemóvel para enviar o pedido.";
      break;
    case "OWN_PRODUCT":
      message = "Não pode comprar os seus próprios produtos.";
      break;
    case "PROOF_ALREADY_SENT":
      message = "Já enviou o comprovativo. Fale com o produtor no chat.";
      break;
    case "DATE_IN_PAST":
      message = "Escolha hoje ou outro dia.";
      break;
    case "INVALID_STATE":
    case "ORDER_NOT_FOUND":
      message = "O pedido mudou entretanto.";
      reload = true;
      break;
    case "NOT_AUTHENTICATED":
      message = "A sessão terminou. Entre outra vez.";
      break;
    default:
      message = "Não foi possível concluir. Verifique a ligação e tente outra vez.";
  }
  return { code, message, productId, reload };
}
