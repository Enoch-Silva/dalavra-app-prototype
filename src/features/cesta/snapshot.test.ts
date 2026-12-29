import { describe, expect, it } from "vitest";
import { diffCart, itemProblem, type CartSnapshot } from "./snapshot";
import type { CartItem } from "./store";

const base: CartItem = {
  productId: "t",
  producerId: "q",
  producerName: "Quinta",
  name: "Tomate maduro",
  unit: "kg",
  price: 1500,
  imagePath: null,
  deliveryAvailable: true,
  stock: 10,
  quantity: 4,
};

const snap = (over: Partial<CartSnapshot["products"][string]> = {}, producer: Partial<CartSnapshot["producers"][string]> = {}): CartSnapshot => ({
  products: { t: { id: "t", producerId: "q", name: "Tomate maduro", price: 1500, stock: 10, unit: "kg", isActive: true, deliveryAvailable: true, ...over } },
  producers: {
    q: {
      id: "q", name: "Quinta", isActive: true, municipality: "Viana", province: "Luanda", pickupEnabled: true, pickupAddress: "Kikuxi",
      pickupHours: null, deliveryEnabled: false, deliveryFee: 0, zones: [], ...producer,
    },
  },
});

describe("diffCart", () => {
  it("sem mudanças não há nada a aplicar", () => {
    expect(diffCart({ t: base }, snap())).toEqual({ patches: [], clamps: [], notices: {} });
  });

  it("preço novo: atualiza e avisa com o preço antigo", () => {
    const d = diffCart({ t: base }, snap({ price: 1700 }));
    expect(d.patches).toEqual([{ productId: "t", patch: { price: 1700 } }]);
    expect(d.notices.t).toEqual([{ kind: "price", from: 1500, to: 1700 }]);
  });

  it("stock menor do que a quantidade: baixa a quantidade e avisa", () => {
    const d = diffCart({ t: base }, snap({ stock: 3 }));
    expect(d.patches).toEqual([{ productId: "t", patch: { stock: 3 } }]);
    expect(d.clamps).toEqual([{ productId: "t", quantity: 3 }]);
    expect(d.notices.t).toEqual([{ kind: "stock", stock: 3 }]);
  });

  it("preço e stock mudaram: os dois avisos", () => {
    const d = diffCart({ t: base }, snap({ stock: 2, price: 1600 }));
    expect(d.notices.t.map((n) => n.kind)).toEqual(["price", "stock"]);
  });

  it("entrega, nome e produtor também se atualizam", () => {
    const d = diffCart({ t: base }, snap({ deliveryAvailable: false, name: "Tomate" }, { name: "Quinta Nova" }));
    expect(d.patches[0].patch).toEqual({ deliveryAvailable: false, name: "Tomate", producerName: "Quinta Nova" });
    expect(d.notices).toEqual({});
  });

  it("indisponível: fica na cesta, sem patch", () => {
    const d = diffCart({ t: base }, { products: {}, producers: snap().producers });
    expect(d).toEqual({ patches: [], clamps: [], notices: {} });
    expect(itemProblem(base, { products: {}, producers: snap().producers })).toBe("unavailable");
  });

  it("produtor inativo ou escondido: indisponível", () => {
    expect(itemProblem(base, { ...snap(), producers: {} })).toBe("unavailable");
    expect(itemProblem(base, snap({}, { isActive: false }))).toBe("unavailable");
    expect(itemProblem(base, snap({ isActive: false }))).toBe("unavailable");
  });

  it("esgotado: não baixa para zero (o artigo não desaparece em silêncio)", () => {
    const d = diffCart({ t: base }, snap({ stock: 0 }));
    expect(d.clamps).toEqual([]);
    expect(itemProblem(base, snap({ stock: 0 }))).toBe("soldout");
  });

  it("sem revalidação não há problema conhecido", () => {
    expect(itemProblem(base, undefined)).toBeNull();
  });
});
