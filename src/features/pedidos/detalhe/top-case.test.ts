import { describe, expect, it } from "vitest";
import { buyerTopCase, canCancel, canReportNoShow, canSendProof, producerTopCase } from "./top-case";

type O = Parameters<typeof buyerTopCase>[0];
const base: O = { status: "pending", payment_timing: "prepaid", payment_status: "unpaid", proof_sent_at: null };
const at = "2026-12-24T09:41:00Z";

const cases: { name: string; o: O; buyer: ReturnType<typeof buyerTopCase>; producer: ReturnType<typeof producerTopCase> }[] = [
  { name: "pagar agora, por pagar", o: base, buyer: "prepaid-unpaid", producer: "prepaid-unpaid" },
  { name: "… com comprovativo", o: { ...base, proof_sent_at: at }, buyer: "prepaid-proof-sent", producer: "prepaid-unpaid" },
  { name: "pago, sem proposta aceite", o: { ...base, payment_status: "paid", proof_sent_at: at }, buyer: "paid-unscheduled", producer: "propose" },
  { name: "pago e combinado", o: { ...base, status: "confirmed", payment_status: "paid" }, buyer: "paid-scheduled", producer: "paid-scheduled" },
  { name: "ao receber, pendente", o: { ...base, payment_timing: "on_delivery" }, buyer: "on-delivery-pending", producer: "propose" },
  {
    name: "ao receber, combinado",
    o: { ...base, payment_timing: "on_delivery", status: "confirmed" },
    buyer: "on-delivery-scheduled",
    producer: "on-delivery-scheduled",
  },
  { name: "entregue e por pagar (decisão 6)", o: { ...base, payment_timing: "on_delivery", status: "delivered" }, buyer: "delivered", producer: "delivered-unpaid" },
  { name: "entregue", o: { ...base, status: "delivered", payment_status: "paid" }, buyer: "delivered", producer: "delivered" },
  { name: "cancelado", o: { ...base, status: "cancelled", proof_sent_at: at }, buyer: "cancelled", producer: "cancelled" },
];

describe("topo do pedido por estado (secção 6)", () => {
  for (const c of cases) {
    it(c.name, () => {
      expect(buyerTopCase(c.o)).toBe(c.buyer);
      expect(producerTopCase(c.o)).toBe(c.producer);
    });
  }
});

describe("quem pode cancelar", () => {
  it("pendente ou combinado, sem pagamento registado", () => {
    expect(canCancel(base, "buyer")).toBe(true);
    expect(canCancel(base, "producer")).toBe(true);
    expect(canCancel({ ...base, payment_timing: "on_delivery", status: "confirmed" }, "buyer")).toBe(true);
    expect(canCancel({ ...base, payment_status: "paid" }, "producer")).toBe(false); // decisão 4
    expect(canCancel({ ...base, status: "delivered" }, "producer")).toBe(false);
    expect(canCancel({ ...base, status: "cancelled" }, "buyer")).toBe(false);
  });

  it("o comprador não cancela depois do comprovativo; o produtor ainda pode", () => {
    const proof = { ...base, proof_sent_at: at };
    expect(canCancel(proof, "buyer")).toBe(false); // decisão 5
    expect(canCancel(proof, "producer")).toBe(true);
  });
});

describe("«O cliente não apareceu»", () => {
  const agreed = { ...base, payment_timing: "on_delivery" as const, status: "confirmed" as const, scheduled_date: "2026-12-24" };
  it("só a partir do dia combinado", () => {
    expect(canReportNoShow(agreed, "2026-12-23")).toBe(false);
    expect(canReportNoShow(agreed, "2026-12-24")).toBe(true);
    expect(canReportNoShow(agreed, "2026-12-26")).toBe(true);
  });
  it("só ao receber e com o dia combinado", () => {
    expect(canReportNoShow({ ...agreed, payment_timing: "prepaid", payment_status: "paid" }, "2026-12-26")).toBe(false);
    expect(canReportNoShow({ ...agreed, status: "pending", scheduled_date: null }, "2026-12-26")).toBe(false);
    expect(canReportNoShow({ ...agreed, status: "delivered" }, "2026-12-26")).toBe(false);
  });
});

describe("comprovativo", () => {
  it("só o comprador, a pagar agora e por pagar", () => {
    expect(canSendProof(base, "buyer")).toBe(true);
    expect(canSendProof({ ...base, proof_sent_at: at }, "buyer")).toBe(true);
    expect(canSendProof(base, "producer")).toBe(false);
    expect(canSendProof({ ...base, payment_timing: "on_delivery" }, "buyer")).toBe(false);
    expect(canSendProof({ ...base, payment_status: "paid" }, "buyer")).toBe(false);
    expect(canSendProof({ ...base, status: "cancelled" }, "buyer")).toBe(false);
  });
});
