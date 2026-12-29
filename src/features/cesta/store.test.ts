import { beforeEach, describe, expect, it } from "vitest";
import { groupByProducer, useCart } from "./store";

const tomate = { productId: "t", producerId: "q", producerName: "Quinta", name: "Tomate", unit: "kg" as const, price: 1500, imagePath: null, deliveryAvailable: true, stock: 10 };
const couve = { productId: "c", producerId: "h", producerName: "Horta", name: "Couve", unit: "molho" as const, price: 400, imagePath: null, deliveryAvailable: false, stock: 3 };

describe("cesta", () => {
  beforeEach(() => useCart.getState().clear());

  it("soma quantidades e respeita o stock", () => {
    useCart.getState().add(couve, 2);
    useCart.getState().add(couve, 5);
    expect(useCart.getState().items.c.quantity).toBe(3);
  });

  it("o checkoutId repete-se nas tentativas e muda quando a cesta muda", () => {
    useCart.getState().add(tomate);
    const a = useCart.getState().ensureCheckoutId();
    expect(useCart.getState().ensureCheckoutId()).toBe(a);
    useCart.getState().setQuantity("t", 2);
    expect(useCart.getState().checkoutId).toBeNull();
    expect(useCart.getState().ensureCheckoutId()).not.toBe(a);
  });

  it("depois do envio tira só os produtores enviados", () => {
    useCart.getState().add(tomate);
    useCart.getState().add(couve);
    useCart.getState().ensureCheckoutId();
    useCart.getState().completeCheckout(["q"]);
    expect(Object.keys(useCart.getState().items)).toEqual(["c"]);
    expect(useCart.getState().checkoutId).toBeNull();
  });

  it("agrupa por produtor", () => {
    useCart.getState().add(tomate, 2);
    useCart.getState().add(couve, 1);
    const g = groupByProducer(useCart.getState().items);
    expect(g.map((x) => [x.producerId, x.itemsTotal])).toEqual([["q", 3000], ["h", 400]]);
  });
});
