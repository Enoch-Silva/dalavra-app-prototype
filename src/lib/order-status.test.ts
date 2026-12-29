import { describe, expect, it } from "vitest";
import { orderStatus } from "./order-status";

describe("etiqueta do estado (secção 6)", () => {
  it("segue a ordem: cancelado, entregue, pago, combinado, pendente", () => {
    expect(orderStatus({ status: "cancelled", payment_status: "paid" }).label).toBe("Cancelado");
    expect(orderStatus({ status: "delivered", payment_status: "unpaid" }).label).toBe("Entregue");
    expect(orderStatus({ status: "confirmed", payment_status: "paid" }).label).toBe("Pago");
    expect(orderStatus({ status: "pending", payment_status: "paid" }).label).toBe("Pago");
    expect(orderStatus({ status: "confirmed", payment_status: "unpaid" }).label).toBe("Combinado");
    expect(orderStatus({ status: "pending", payment_status: "unpaid" }).label).toBe("Pendente");
  });
  it("cores", () => {
    expect(orderStatus({ status: "pending", payment_status: "unpaid" }).tone).toBe("warn");
    expect(orderStatus({ status: "delivered", payment_status: "paid" }).tone).toBe("done");
  });
});
