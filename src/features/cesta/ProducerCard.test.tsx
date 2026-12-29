import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProducerCard } from "./ProducerCard";
import { resolveChoice } from "./rules";
import type { CartSnapshot, ProducerSnapshot } from "./snapshot";
import type { CartGroup, CartItem } from "./store";

vi.mock("@/lib/env", () => ({ productImageUrl: (p: string | null) => p }));

const producer: ProducerSnapshot = {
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
  zones: [{ id: 1, name: "Viana" }],
};

const item = (over: Partial<CartItem>): CartItem => ({
  productId: "t",
  producerId: "q",
  producerName: producer.name,
  name: "Tomate maduro",
  unit: "kg",
  price: 1500,
  imagePath: null,
  deliveryAvailable: true,
  stock: 10,
  quantity: 2,
  ...over,
});

function setup(items: CartItem[], p: ProducerSnapshot = producer) {
  const group: CartGroup = { producerId: "q", producerName: p.name, items, itemsTotal: items.reduce((s, i) => s + i.price * i.quantity, 0) };
  const snapshot: CartSnapshot = {
    producers: { q: p },
    products: Object.fromEntries(items.map((i) => [i.productId, { id: i.productId, producerId: "q", name: i.name, price: i.price, stock: i.stock, unit: i.unit, isActive: true, deliveryAvailable: i.deliveryAvailable }])),
  };
  render(
    <ProducerCard
      group={group}
      producer={p}
      snapshot={snapshot}
      loading={false}
      choice={resolveChoice(undefined, p, items, [])}
      addressesLoading={false}
      notices={{}}
      onChoice={() => {}}
      onQuantity={() => {}}
      onRemove={() => {}}
    />,
  );
}

describe("ProducerCard", () => {
  afterEach(cleanup);

  it("desativa a entrega e diz qual é o produto que a impede", () => {
    setup([item({}), item({ productId: "c", name: "Cenoura fresca", deliveryAvailable: false })]);
    const delivery = screen.getByRole<HTMLInputElement>("radio", { name: /Entrega ao domicílio/ });
    expect(delivery.disabled).toBe(true);
    expect(screen.getByText("Cenoura fresca só pode ser levantado no local.")).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /Levantar na quinta/ }).checked).toBe(true);
    // levantamento: «Pagar no levantamento» vem primeiro e escolhido
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /Pagar no levantamento/ }).checked).toBe(true);
  });

  it("produtor sem entregas: só o levantamento e o aviso do design", () => {
    setup([item({})], { ...producer, deliveryEnabled: false });
    expect(screen.queryByRole("radio", { name: /Entrega ao domicílio/ })).toBeNull();
    expect(screen.getAllByText("Este produtor não faz entregas ao domicílio.").length).toBeGreaterThan(0);
  });

  it("mostra o total do pedido e o stepper limitado ao stock", () => {
    setup([item({ stock: 2 })]);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Aumentar" }).disabled).toBe(true);
    expect(screen.getAllByText("3.000 Kz").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Remover Tomate maduro" })).toBeTruthy();
  });
});
