import { describe, expect, it } from "vitest";
import {
  addressLine,
  deliveryBlockedMessage,
  deliveryRule,
  groupTotals,
  resolveChoice,
  validateGroup,
  type AddressOption,
} from "./rules";
import type { CartSnapshot, ProducerSnapshot } from "./snapshot";
import type { CartGroup, CartItem } from "./store";
import { deliveryZonesText, listNames, paymentOptions, pickupPlace } from "./texts";

const quinta: ProducerSnapshot = {
  id: "q",
  name: "Quinta Nova Esperança",
  isActive: true,
  municipality: "Viana",
  province: "Luanda",
  pickupEnabled: true,
  pickupAddress: "Kikuxi",
  pickupHours: "Seg–Sáb, 7h–15h",
  deliveryEnabled: true,
  deliveryFee: 1000,
  zones: [
    { id: 1, name: "Viana" },
    { id: 2, name: "Belas" },
  ],
};

const item = (over: Partial<CartItem>): CartItem => ({
  productId: "t",
  producerId: "q",
  producerName: "Quinta Nova Esperança",
  name: "Tomate maduro",
  unit: "kg",
  price: 1500,
  imagePath: null,
  deliveryAvailable: true,
  stock: 10,
  quantity: 2,
  ...over,
});

const casa: AddressOption = { id: "casa", label: "Casa", street: "Rua 12, Casa 34, Kikuxi", reference: null, municipalityId: 1, municipality: "Viana", isDefault: true };
const trabalho: AddressOption = { id: "trab", label: "Trabalho", street: "Rua 5", reference: null, municipalityId: 9, municipality: "Talatona", isDefault: false };
const belas: AddressOption = { id: "belas", label: "Mãe", street: "Rua 1", reference: null, municipalityId: 2, municipality: "Belas", isDefault: false };

describe("regra da entrega por produtor", () => {
  it("é possível se o produtor entrega e todos os produtos o permitem", () => {
    expect(deliveryRule(quinta, [item({}), item({ name: "Cenoura" })])).toEqual({ ok: true });
  });

  it("não é possível se o produtor não entrega", () => {
    const rule = deliveryRule({ deliveryEnabled: false }, [item({})]);
    expect(rule).toEqual({ ok: false, reason: "producer" });
    expect(deliveryBlockedMessage(rule)).toBe("Este produtor não faz entregas ao domicílio.");
  });

  it("diz qual é o produto que impede a entrega", () => {
    const rule = deliveryRule(quinta, [item({}), item({ name: "Cenoura fresca", deliveryAvailable: false })]);
    expect(rule).toEqual({ ok: false, reason: "products", productNames: ["Cenoura fresca"] });
    expect(deliveryBlockedMessage(rule)).toBe("Cenoura fresca só pode ser levantado no local.");
  });

  it("com vários produtos, diz todos", () => {
    const rule = deliveryRule(quinta, [
      item({ name: "Tomate maduro", deliveryAvailable: false }),
      item({ name: "Cenoura fresca", deliveryAvailable: false }),
      item({ name: "Couve", deliveryAvailable: false }),
    ]);
    expect(deliveryBlockedMessage(rule)).toBe("Tomate maduro, Cenoura fresca e Couve só podem ser levantados no local.");
  });
});

describe("resolveChoice", () => {
  it("sem escolha: levantamento (grátis) e pagar no levantamento", () => {
    const c = resolveChoice(undefined, quinta, [item({})], [casa]);
    expect(c.fulfillment).toBe("pickup");
    expect(c.paymentTiming).toBe("on_delivery");
    expect(c.address).toBeNull();
  });

  it("entrega: pagar agora por omissão e a morada padrão se estiver na zona", () => {
    const c = resolveChoice({ fulfillment: "delivery" }, quinta, [item({})], [trabalho, casa]);
    expect(c.fulfillment).toBe("delivery");
    expect(c.paymentTiming).toBe("prepaid");
    expect(c.address?.id).toBe("casa");
    expect(c.addressInZone).toBe(true);
  });

  it("sem morada padrão na zona, usa a primeira na zona", () => {
    const c = resolveChoice({ fulfillment: "delivery" }, quinta, [item({})], [{ ...trabalho, isDefault: true }, belas]);
    expect(c.address?.id).toBe("belas");
  });

  it("a morada escolhida fora da zona fica escolhida mas marcada", () => {
    const c = resolveChoice({ fulfillment: "delivery", addressId: "trab" }, quinta, [item({})], [casa, trabalho]);
    expect(c.address?.id).toBe("trab");
    expect(c.addressInZone).toBe(false);
  });

  it("se a entrega deixou de ser possível, volta ao levantamento", () => {
    const c = resolveChoice({ fulfillment: "delivery", paymentTiming: "prepaid" }, quinta, [item({ deliveryAvailable: false })], [casa]);
    expect(c.fulfillment).toBe("pickup");
    expect(c.paymentTiming).toBe("prepaid");
  });

  it("sem levantamento e sem entrega possível: nenhuma opção", () => {
    const c = resolveChoice(undefined, { ...quinta, pickupEnabled: false }, [item({ deliveryAvailable: false })], []);
    expect(c.fulfillment).toBeNull();
  });

  it("só entrega: escolhe a entrega", () => {
    const c = resolveChoice(undefined, { ...quinta, pickupEnabled: false }, [item({})], [casa]);
    expect(c.fulfillment).toBe("delivery");
  });
});

describe("totais e verificação", () => {
  const group: CartGroup = { producerId: "q", producerName: "Quinta", items: [item({}), item({ productId: "c", name: "Cenoura fresca", price: 1200, quantity: 1 })], itemsTotal: 4200 };
  const snap: CartSnapshot = {
    producers: { q: quinta },
    products: {
      t: { id: "t", producerId: "q", name: "Tomate maduro", price: 1500, stock: 10, unit: "kg", isActive: true, deliveryAvailable: true },
      c: { id: "c", producerId: "q", name: "Cenoura fresca", price: 1200, stock: 10, unit: "kg", isActive: true, deliveryAvailable: true },
    },
  };

  it("a taxa só conta com entrega", () => {
    expect(groupTotals(group, "delivery", quinta)).toEqual({ items: 4200, fee: 1000, total: 5200 });
    expect(groupTotals(group, "pickup", quinta)).toEqual({ items: 4200, fee: 0, total: 4200 });
  });

  it("sem problemas, não há avisos", () => {
    expect(validateGroup(group, snap, resolveChoice({ fulfillment: "delivery" }, quinta, group.items, [casa]))).toEqual([]);
  });

  it("entrega sem morada na zona", () => {
    const issues = validateGroup(group, snap, resolveChoice({ fulfillment: "delivery" }, quinta, group.items, [trabalho]));
    expect(issues).toEqual([{ producerId: "q", productId: null, message: "Escolha uma morada dentro da zona de entrega." }]);
  });

  it("produto indisponível ou esgotado aparece no produto", () => {
    const s2: CartSnapshot = { ...snap, products: { c: { ...snap.products.c, stock: 0 } } };
    const issues = validateGroup(group, s2, resolveChoice(undefined, quinta, group.items, []));
    expect(issues).toEqual([
      { producerId: "q", productId: "t", message: "Tomate maduro deixou de estar disponível." },
      { producerId: "q", productId: "c", message: "Já não há Cenoura fresca nessa quantidade." },
    ]);
  });

  it("nenhuma forma de receber possível diz qual produto impede", () => {
    const p = { ...quinta, pickupEnabled: false };
    const items = [item({ deliveryAvailable: false })];
    const g = { ...group, items };
    const issues = validateGroup(g, { ...snap, producers: { q: p } }, resolveChoice(undefined, p, items, []));
    expect(issues).toEqual([{ producerId: "q", productId: null, message: "Tomate maduro só pode ser levantado no local." }]);
  });

  it("sem revalidação (sem rede) não bloqueia", () => {
    expect(validateGroup(group, undefined, undefined)).toEqual([]);
  });
});

describe("textos", () => {
  it("lugar do levantamento a partir do nome do produtor", () => {
    expect(pickupPlace("Quinta Nova Esperança")).toBe("na quinta");
    expect(pickupPlace("Horta do Sr. Manuel")).toBe("na horta");
    expect(pickupPlace("Sítio das Mangueiras")).toBe("no sítio");
    expect(pickupPlace("Granja Sol Nascente")).toBe("na granja");
    expect(pickupPlace("Ana Domingos")).toBe("no local");
  });

  it("lista de nomes e zonas", () => {
    expect(listNames(["Viana"])).toBe("Viana");
    expect(listNames(["Viana", "Belas", "Cacuaco"])).toBe("Viana, Belas e Cacuaco");
    expect(deliveryZonesText(["Viana", "Belas", "Cacuaco"])).toBe("Entrega em Viana, Belas e Cacuaco");
    expect(deliveryZonesText([])).toBeNull();
  });

  it("opções de pagamento seguem o design", () => {
    expect(paymentOptions("delivery", "na quinta").map((o) => o.title)).toEqual(["Pagar agora", "Pagar na entrega"]);
    expect(paymentOptions("pickup", "na horta")).toEqual([
      { value: "on_delivery", title: "Pagar no levantamento", description: "Em dinheiro ou Multicaixa Express, na horta." },
      { value: "prepaid", title: "Pagar agora", description: "Por Multicaixa Express, antes de levantar." },
    ]);
  });

  it("linha da morada", () => {
    expect(addressLine(casa)).toBe("Rua 12, Casa 34, Kikuxi — Viana");
  });
});
