import { beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/errors";
import { buildOrders, describeSendError, submitCheckout, type CreateOrdersRpc, type OrderInput } from "./orders";
import { groupByProducer, useCart } from "./store";

const TOMATE = "11111111-1111-4111-8111-111111111111";
const CENOURA = "22222222-2222-4222-8222-222222222222";
const COUVE = "33333333-3333-4333-8333-333333333333";
const QUINTA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const HORTA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const MORADA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const tomate = { productId: TOMATE, producerId: QUINTA, producerName: "Quinta Nova Esperança", name: "Tomate maduro", unit: "kg" as const, price: 1500, imagePath: null, deliveryAvailable: true, stock: 10 };
const cenoura = { ...tomate, productId: CENOURA, name: "Cenoura fresca", price: 1200 };
const couve = { productId: COUVE, producerId: HORTA, producerName: "Horta do Sr. Manuel", name: "Couve", unit: "molho" as const, price: 400, imagePath: null, deliveryAvailable: false, stock: 5 };

function fillCart() {
  const s = useCart.getState();
  s.add(tomate, 2);
  s.add(cenoura, 1);
  s.add(couve, 2);
}

const choices = {
  [QUINTA]: { fulfillment: "delivery" as const, paymentTiming: "prepaid" as const, addressId: MORADA },
  [HORTA]: { fulfillment: "pickup" as const, paymentTiming: "on_delivery" as const, addressId: MORADA },
};

describe("buildOrders", () => {
  beforeEach(() => useCart.getState().clear());

  it("constrói p_orders a partir da cesta agrupada", () => {
    fillCart();
    const orders = buildOrders(groupByProducer(useCart.getState().items), choices);
    expect(orders).toEqual([
      {
        producer_id: QUINTA,
        fulfillment: "delivery",
        payment_timing: "prepaid",
        address_id: MORADA,
        items: [
          { product_id: TOMATE, quantity: 2, expected_price: 1500 },
          { product_id: CENOURA, quantity: 1, expected_price: 1200 },
        ],
      },
      {
        producer_id: HORTA,
        fulfillment: "pickup",
        payment_timing: "on_delivery",
        // levantamento: nunca leva morada, mesmo que haja uma guardada
        address_id: null,
        items: [{ product_id: COUVE, quantity: 2, expected_price: 400 }],
      },
    ]);
  });

  it("falha se faltar a escolha de um produtor", () => {
    fillCart();
    expect(() => buildOrders(groupByProducer(useCart.getState().items), { [QUINTA]: choices[QUINTA] })).toThrow();
  });
});

describe("submitCheckout", () => {
  beforeEach(() => useCart.getState().clear());

  const orders = (): OrderInput[] => buildOrders(groupByProducer(useCart.getState().items), choices);
  const okRow = { id: "o1", ref: "TD-1042" } as never;

  it("uma nova tentativa depois de a rede cair reutiliza o mesmo checkoutId", async () => {
    fillCart();
    const rpc = vi
      .fn<CreateOrdersRpc>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ data: null, error: { message: "fetch failed" } })
      .mockResolvedValueOnce({ data: [okRow], error: null });

    const first = await submitCheckout(rpc, orders());
    expect(first.ok).toBe(false);
    const second = await submitCheckout(rpc, orders());
    expect(second.ok).toBe(false);
    const third = await submitCheckout(rpc, orders());
    expect(third.ok).toBe(true);

    const ids = rpc.mock.calls.map(([args]) => args.p_checkout);
    expect(new Set(ids).size).toBe(1);
    expect(first.checkoutId).toBe(ids[0]);
    expect(third.checkoutId).toBe(ids[0]);
    // depois do sucesso: os produtores enviados saem da cesta e o checkoutId volta a null
    expect(useCart.getState().items).toEqual({});
    expect(useCart.getState().checkoutId).toBeNull();
  });

  it("dois toques rápidos fazem um só pedido ao servidor", async () => {
    fillCart();
    let resolve!: (v: Awaited<ReturnType<CreateOrdersRpc>>) => void;
    const rpc = vi.fn<CreateOrdersRpc>(() => new Promise((r) => (resolve = r)));
    const a = submitCheckout(rpc, orders());
    const b = submitCheckout(rpc, orders());
    resolve({ data: [okRow], error: null });
    const [ra, rb] = await Promise.all([a, b]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(ra).toBe(rb);
  });

  it("se a cesta mudar entre tentativas, o checkoutId é novo", async () => {
    fillCart();
    const rpc = vi.fn<CreateOrdersRpc>().mockResolvedValue({ data: null, error: { message: "PRICE_CHANGED", details: TOMATE } });
    const first = await submitCheckout(rpc, orders());
    useCart.getState().setQuantity(TOMATE, 3);
    const second = await submitCheckout(rpc, orders());
    expect(second.checkoutId).not.toBe(first.checkoutId);
  });

  it("um erro do servidor não esvazia a cesta", async () => {
    fillCart();
    const rpc = vi.fn<CreateOrdersRpc>().mockResolvedValue({ data: null, error: { message: "OUT_OF_STOCK", details: COUVE } });
    await submitCheckout(rpc, orders());
    expect(Object.keys(useCart.getState().items)).toHaveLength(3);
    expect(useCart.getState().checkoutId).not.toBeNull();
  });

  it("chama beforeComplete antes de esvaziar a cesta", async () => {
    fillCart();
    const seen: number[] = [];
    const rpc = vi.fn<CreateOrdersRpc>().mockResolvedValue({ data: [okRow], error: null });
    await submitCheckout(rpc, orders(), () => seen.push(Object.keys(useCart.getState().items).length));
    expect(seen).toEqual([3]);
  });
});

describe("describeSendError", () => {
  beforeEach(() => useCart.getState().clear());

  function ctx(overrides: Partial<Parameters<typeof describeSendError>[1]> = {}) {
    fillCart();
    const items = useCart.getState().items;
    return {
      items,
      orders: buildOrders(groupByProducer(items), choices),
      userId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      producerNames: { [QUINTA]: "Quinta Nova Esperança", [HORTA]: "Horta do Sr. Manuel" },
      ...overrides,
    };
  }

  it.each([
    ["PRICE_CHANGED", CENOURA, "O preço de Cenoura fresca mudou. Reveja a cesta antes de enviar."],
    ["OUT_OF_STOCK", COUVE, "Já não há Couve nessa quantidade."],
    ["PRODUCT_UNAVAILABLE", TOMATE, "Tomate maduro deixou de estar disponível."],
    ["PRODUCT_NOT_DELIVERABLE", CENOURA, "Cenoura fresca só pode ser levantado no local."],
  ])("%s aparece junto do produto certo", (code, productId, message) => {
    const v = describeSendError({ message: code, details: productId }, ctx());
    expect(v.message).toBe(message);
    expect(v.productId).toBe(productId);
    expect(v.producerId).toBe(productId === COUVE ? HORTA : QUINTA);
    expect(v.revalidate).toBe(true);
  });

  it.each([
    ["DELIVERY_UNAVAILABLE", QUINTA, "O produtor mudou as opções de entrega. Escolha outra vez."],
    ["PICKUP_UNAVAILABLE", HORTA, "O produtor mudou as opções de entrega. Escolha outra vez."],
    ["ADDRESS_REQUIRED", QUINTA, "Escolha uma morada dentro da zona de entrega."],
    ["ADDRESS_OUT_OF_ZONE", QUINTA, "Escolha uma morada dentro da zona de entrega."],
  ])("%s aparece junto do produtor certo", (code, producerId, message) => {
    const v = describeSendError({ message: code }, ctx());
    expect(v.message).toBe(message);
    expect(v.productId).toBeNull();
    expect(v.producerId).toBe(producerId);
  });

  it("os erros de morada mandam reler as moradas", () => {
    expect(describeSendError({ message: "ADDRESS_OUT_OF_ZONE" }, ctx()).reloadAddresses).toBe(true);
    useCart.getState().clear();
    expect(describeSendError({ message: "PRICE_CHANGED", details: TOMATE }, ctx()).reloadAddresses).toBe(false);
  });

  it("PRODUCER_UNAVAILABLE com um só produtor usa o nome dele", () => {
    useCart.getState().add(couve, 1);
    const items = useCart.getState().items;
    const v = describeSendError(
      { message: "PRODUCER_UNAVAILABLE" },
      { items, orders: buildOrders(groupByProducer(items), choices), userId: null, producerNames: { [HORTA]: "Horta do Sr. Manuel" } },
    );
    expect(v.producerId).toBe(HORTA);
    expect(v.message).toBe("Horta do Sr. Manuel deixou de estar disponível.");
    expect(v.revalidate).toBe(true);
  });

  it("PRODUCER_UNAVAILABLE com vários produtores fica junto do botão", () => {
    const v = describeSendError({ message: "PRODUCER_UNAVAILABLE" }, ctx());
    expect(v.producerId).toBeNull();
    expect(v.message).toBe("Um produto deixou de estar disponível.");
  });

  it("OWN_PRODUCT aponta para o produtor que é o próprio comprador", () => {
    const v = describeSendError({ message: "OWN_PRODUCT" }, ctx({ userId: HORTA }));
    expect(v.producerId).toBe(HORTA);
    expect(v.message).toBe("Não pode comprar os seus próprios produtos.");
  });

  it("PROFILE_INCOMPLETE pede o perfil e não revalida", () => {
    const v = describeSendError({ message: "PROFILE_INCOMPLETE" }, ctx());
    expect(v.message).toBe("Complete o nome e o telemóvel para enviar o pedido.");
    expect(v.profileLink).toBe(true);
    expect(v.revalidate).toBe(false);
    expect(v.producerId).toBeNull();
  });

  it("NOT_AUTHENTICATED manda entrar", () => {
    expect(describeSendError({ message: "NOT_AUTHENTICATED" }, ctx()).signIn).toBe(true);
  });

  it("um produto que já não está na cesta não rebenta", () => {
    const v = describeSendError({ message: "OUT_OF_STOCK", details: "99999999-9999-4999-8999-999999999999" }, ctx());
    expect(v.productId).toBeNull();
    expect(v.message).toBe("Já não há um dos produtos nessa quantidade.");
  });

  it("falha de rede dá a mensagem genérica", () => {
    const v = describeSendError({ message: "TypeError: Failed to fetch" }, ctx());
    expect(v.code).toBeNull();
    expect(v.message).toBe("Não foi possível concluir. Verifique a ligação e tente outra vez.");
  });

  it("todos os códigos da secção 5 que o create_orders pode devolver têm mensagem própria", () => {
    const generic = describeSendError({ message: "???" }, ctx()).message;
    const codes = [
      "PRICE_CHANGED", "OUT_OF_STOCK", "PRODUCT_UNAVAILABLE", "PRODUCER_UNAVAILABLE", "PRODUCT_NOT_DELIVERABLE",
      "DELIVERY_UNAVAILABLE", "PICKUP_UNAVAILABLE", "ADDRESS_REQUIRED", "ADDRESS_OUT_OF_ZONE", "PROFILE_INCOMPLETE", "OWN_PRODUCT",
    ];
    for (const code of codes) {
      expect(ERROR_CODES).toContain(code);
      useCart.getState().clear();
      const v = describeSendError({ message: code, details: TOMATE }, ctx());
      expect(v.code).toBe(code);
      expect(v.message).not.toBe(generic);
    }
  });
});
