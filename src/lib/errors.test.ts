import { describe, expect, it } from "vitest";
import { errorMessage, isDuplicate } from "./errors";

const PID = "0b9f7c1e-3a2d-4c5b-9e8f-1a2b3c4d5e6f";

describe("errorMessage (secção 5)", () => {
  it("mostra o nome do produto", () => {
    const e = errorMessage({ message: "PRICE_CHANGED", details: PID }, "Tomate maduro");
    expect(e.message).toBe("O preço de Tomate maduro mudou. Reveja a cesta antes de enviar.");
    expect(e.productId).toBe(PID);
  });
  it("cobre todos os códigos do plano", () => {
    const cases: [string, string][] = [
      ["OUT_OF_STOCK", "Já não há Couve nessa quantidade."],
      ["PRODUCT_UNAVAILABLE", "Couve deixou de estar disponível."],
      ["PRODUCER_UNAVAILABLE", "Couve deixou de estar disponível."],
      ["PRODUCT_NOT_DELIVERABLE", "Couve só pode ser levantado no local."],
      ["DELIVERY_UNAVAILABLE", "O produtor mudou as opções de entrega. Escolha outra vez."],
      ["PICKUP_UNAVAILABLE", "O produtor mudou as opções de entrega. Escolha outra vez."],
      ["ADDRESS_REQUIRED", "Escolha uma morada dentro da zona de entrega."],
      ["ADDRESS_OUT_OF_ZONE", "Escolha uma morada dentro da zona de entrega."],
      ["PROFILE_INCOMPLETE", "Complete o nome e o telemóvel para enviar o pedido."],
      ["OWN_PRODUCT", "Não pode comprar os seus próprios produtos."],
      ["PROOF_ALREADY_SENT", "Já enviou o comprovativo. Fale com o produtor no chat."],
      ["DATE_IN_PAST", "Escolha hoje ou outro dia."],
      ["INVALID_STATE", "O pedido mudou entretanto."],
    ];
    for (const [code, text] of cases) expect(errorMessage({ message: code }, "Couve").message).toBe(text);
  });
  it("INVALID_STATE pede para recarregar", () => {
    expect(errorMessage({ message: "INVALID_STATE" }).reload).toBe(true);
  });
  it("erro desconhecido", () => {
    expect(errorMessage({ message: "fetch failed" }).code).toBeNull();
  });
  it("23505 é duplicado", () => {
    expect(isDuplicate({ code: "23505" })).toBe(true);
  });
});
