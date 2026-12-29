import { describe, expect, it } from "vitest";
import { ORDER_FILTERS, orderStatusKey } from "@/lib/order-status";
import type { Enums } from "@/lib/supabase/database.types";
import { filterConditions, matchesConditions } from "./filters";
import { missingMessage, planRepeat, type RepeatProduct } from "./repeat";
import { orderLine, sentBannerText, sentSummary } from "./sent";

describe("filtros da lista de pedidos", () => {
  const statuses: Enums<"order_status">[] = ["pending", "confirmed", "delivered", "cancelled"];
  const payments: Enums<"payment_status">[] = ["unpaid", "paid"];
  const all = statuses.flatMap((status) => payments.map((payment_status) => ({ status, payment_status })));

  it("tem os seis filtros da secção 9", () => {
    expect(ORDER_FILTERS.map((f) => f.label)).toEqual(["Todos", "Pendente", "Pago", "Combinado", "Entregue", "Cancelado"]);
  });

  it.each(ORDER_FILTERS.map((f) => [f.key]))("%s na base de dados dá o mesmo que a etiqueta", (key) => {
    const c = filterConditions(key);
    for (const o of all) {
      expect(matchesConditions(o, c), JSON.stringify(o)).toBe(key === "all" || orderStatusKey(o) === key);
    }
  });
});

describe("repetir pedido", () => {
  const tomate: RepeatProduct = { id: "t", producerId: "q", producerName: "Quinta", name: "Tomate maduro", price: 1700, stock: 1, unit: "kg", deliveryAvailable: true, imagePath: "q/t/a.webp" };
  const ovos: RepeatProduct = { id: "o", producerId: "g", producerName: "Granja", name: "Ovos", price: 3000, stock: 0, unit: "dz", deliveryAvailable: false, imagePath: null };

  it("usa os preços atuais, limita ao stock e diz o que já não existe", () => {
    const plan = planRepeat(
      [
        { product_id: "t", name: "Tomate maduro", quantity: 2 },
        { product_id: "o", name: "Ovos", quantity: 1 },
        { product_id: null, name: "Couve", quantity: 3 },
        { product_id: "x", name: "Banana", quantity: 1 },
      ],
      [tomate, ovos],
    );
    expect(plan.add).toEqual([
      {
        item: { productId: "t", producerId: "q", producerName: "Quinta", name: "Tomate maduro", unit: "kg", price: 1700, imagePath: "q/t/a.webp", deliveryAvailable: true, stock: 1 },
        quantity: 1,
      },
    ]);
    expect(plan.missing).toEqual(["Ovos", "Couve", "Banana"]);
    expect(missingMessage(plan.missing)).toBe("Ovos, Couve e Banana deixaram de estar disponíveis.");
    expect(missingMessage(["Couve"])).toBe("Couve deixou de estar disponível.");
    expect(missingMessage([])).toBeNull();
  });
});

describe("pedidos enviados", () => {
  const a = { ref: "TD-1042", payment_timing: "prepaid" as const, fulfillment: "delivery" as const, producer_name: "Quinta Nova Esperança" };
  const b = { ref: "TD-1043", payment_timing: "on_delivery" as const, fulfillment: "pickup" as const, producer_name: "Horta do Sr. Manuel" };
  const c = { ref: "TD-1044", payment_timing: "on_delivery" as const, fulfillment: "pickup" as const, producer_name: "Granja" };

  it("frase do 04", () => {
    expect(sentSummary([a, b])).toBe("Pague o TD-1042 agora pelo Multicaixa Express. O TD-1043 paga-se no levantamento, ao preço combinado.");
    expect(sentSummary([b, c])).toBe("O TD-1043 e o TD-1044 pagam-se no levantamento, ao preço combinado.");
    expect(sentSummary([{ ...b, fulfillment: "delivery" }])).toBe("O TD-1043 paga-se na entrega, ao preço combinado.");
  });

  it("faixa verde do w04", () => {
    expect(sentBannerText([a, { ...a, ref: "TD-1045" }])).toEqual({
      title: "2 pedidos enviados.",
      body: "Pague a cada produtor por Multicaixa Express e envie o comprovativo no chat de cada pedido.",
    });
    expect(sentBannerText([a, b]).body).toBe(sentSummary([a, b]));
  });

  it("linha do pedido", () => {
    expect(orderLine({ ...a, items: [{ name: "Tomate", quantity: 2, unit: "kg" }, { name: "Cenoura", quantity: 1, unit: "kg" }] })).toBe(
      "Tomate 2 kg, cenoura 1 kg, entrega ao domicílio",
    );
    expect(orderLine({ ...b, items: [{ name: "Couve", quantity: 2, unit: "molho" }] })).toBe("Couve 2 molho, levantar na horta");
  });
});
