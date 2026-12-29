import { describe, expect, it } from "vitest";
import { orderStatusKey, type StatusKey } from "@/lib/order-status";
import { countWord, foldText, formatStock, joinNames } from "./format";
import {
  STATUS_QUERY,
  cardHighlight,
  filterFromSlug,
  fulfillmentLine,
  isInProgress,
  isToConfirm,
  matchesStatusQuery,
  orderAction,
  orderHeading,
  paidWhen,
  proofCell,
  scheduleText,
  sortInProgress,
  type ProducerOrder,
} from "./orders";
import { productCounts } from "./queries";

// 24 dez 2026, 12:00 em Luanda (UTC+1)
const NOW = new Date("2026-12-24T11:00:00Z");

function order(over: Partial<ProducerOrder> = {}): ProducerOrder {
  return {
    id: "o1",
    ref: "TD-1042",
    status: "pending",
    payment_status: "unpaid",
    payment_timing: "prepaid",
    fulfillment: "delivery",
    buyer_name: "Ana Domingos",
    total: 5200,
    created_at: "2026-12-24T09:32:00Z",
    proof_sent_at: null,
    paid_at: null,
    scheduled_date: null,
    scheduled_window: null,
    order_items: [
      { name: "Tomate", quantity: 2, unit: "kg" },
      { name: "Cenoura", quantity: 1, unit: "kg" },
    ],
    ...over,
  };
}

describe("filtros da lista", () => {
  const statuses = ["pending", "confirmed", "delivered", "cancelled"] as const;
  const payments = ["unpaid", "paid"] as const;

  it("cada filtro da base devolve exatamente os pedidos com essa etiqueta", () => {
    for (const status of statuses)
      for (const payment_status of payments) {
        const o = { status, payment_status };
        for (const key of Object.keys(STATUS_QUERY) as StatusKey[]) {
          expect(matchesStatusQuery(o, STATUS_QUERY[key]), `${status}/${payment_status} em ${key}`).toBe(orderStatusKey(o) === key);
        }
      }
  });

  it("lê o filtro da URL", () => {
    expect(filterFromSlug("pago")).toBe("paid");
    expect(filterFromSlug(["combinado"])).toBe("confirmed");
    expect(filterFromSlug("x")).toBe("all");
    expect(filterFromSlug(undefined)).toBe("all");
  });
});

describe("pedidos em curso", () => {
  it("to_confirm: pagar agora, por pagar, com comprovativo", () => {
    expect(isToConfirm(order({ proof_sent_at: "2026-12-24T09:41:00Z" }))).toBe(true);
    expect(isToConfirm(order())).toBe(false);
    expect(isToConfirm(order({ proof_sent_at: "x", payment_status: "paid" }))).toBe(false);
    expect(isToConfirm(order({ proof_sent_at: "x", status: "cancelled" }))).toBe(false);
  });

  it("em curso são Pendente e Combinado", () => {
    expect(isInProgress(order())).toBe(true);
    expect(isInProgress(order({ status: "confirmed", payment_timing: "on_delivery" }))).toBe(true);
    expect(isInProgress(order({ payment_status: "paid" }))).toBe(false);
    expect(isInProgress(order({ status: "cancelled" }))).toBe(false);
    expect(isInProgress(order({ status: "delivered" }))).toBe(false);
  });

  it("os que esperam confirmação vêm primeiro", () => {
    const a = order({ id: "a", created_at: "2026-12-24T10:00:00Z" });
    const b = order({ id: "b", created_at: "2026-12-23T10:00:00Z", proof_sent_at: "2026-12-24T09:00:00Z" });
    const c = order({ id: "c", created_at: "2026-12-24T11:00:00Z" });
    expect(sortInProgress([a, b, c]).map((o) => o.id)).toEqual(["b", "c", "a"]);
  });
});

describe("textos das linhas", () => {
  it("cabeçalho e pago a", () => {
    expect(orderHeading(order(), NOW)).toBe("TD-1042, hoje às 10:32");
    expect(paidWhen("2026-12-24T09:00:00Z", NOW)).toBe("Pago hoje, 10:00");
    expect(paidWhen("2026-11-08T09:00:00Z", NOW)).toBe("Pago a 8 nov");
  });

  it("comprovativo recebido", () => {
    const o = order({ proof_sent_at: "2026-12-24T09:41:00Z" });
    expect(cardHighlight(o, NOW)).toEqual({ tone: "proof", text: "Comprovativo recebido às 10:41" });
    expect(proofCell(o)).toEqual({ tone: "new", text: "Recebido 10:41" });
    expect(orderAction(o)).toBe("confirm");
  });

  it("levantamento combinado, paga no local", () => {
    const o = order({
      status: "confirmed",
      payment_timing: "on_delivery",
      fulfillment: "pickup",
      scheduled_date: "2026-12-24",
      scheduled_window: "14h–16h",
    });
    expect(cardHighlight(o, NOW)).toEqual({ tone: "info", text: "Levantamento hoje, 14h–16h. Paga no local" });
    expect(fulfillmentLine(o, NOW)).toBe("Levantamento hoje, 14h–16h");
    expect(proofCell(o)).toEqual({ tone: "info", text: "Paga no local" });
    expect(orderAction(o)).toBe("chat");
  });

  it("dias sem nome relativo e pedidos fechados", () => {
    expect(scheduleText(order({ scheduled_date: "2026-12-26", scheduled_window: "8h–10h" }), NOW)).toBe("Entrega sábado, 26 dez, 8h–10h");
    expect(fulfillmentLine(order(), NOW)).toBe("Entrega ao domicílio");
    const done = order({ status: "delivered", payment_status: "paid", proof_sent_at: "x" });
    expect(fulfillmentLine(done, NOW)).toBeNull();
    expect(cardHighlight(done, NOW)).toBeNull();
    expect(proofCell(done)).toEqual({ tone: "seen", text: "Recebido" });
    expect(proofCell(order({ status: "cancelled" }))).toEqual({ tone: "none", text: "—" });
    expect(orderAction(done)).toBe("view");
  });
});

describe("formatos do produtor", () => {
  it("stock no plural da unidade", () => {
    expect(formatStock(40, "kg")).toBe("40 kg");
    expect(formatStock(6, "caixa")).toBe("6 caixas");
    expect(formatStock(0, "caixa")).toBe("0 caixas");
    expect(formatStock(1, "caixa")).toBe("1 caixa");
    expect(formatStock(8, "un")).toBe("8 un");
    expect(formatStock(1200, "molho")).toBe("1.200 molhos");
  });

  it("nomes, contagens e pesquisa sem acentos", () => {
    expect(joinNames(["Viana", "Belas", "Cacuaco"])).toBe("Viana, Belas e Cacuaco");
    expect(joinNames(["Viana"])).toBe("Viana");
    expect(joinNames([])).toBe("");
    expect(countWord(1, "esgotado", "esgotados")).toBe("1 esgotado");
    expect(countWord(5, "disponível", "disponíveis")).toBe("5 disponíveis");
    expect(foldText(" Brócolos ")).toBe("brocolos");
  });

  it("contagem de ativos e esgotados", () => {
    expect(
      productCounts([
        { is_active: true, stock: 40 },
        { is_active: true, stock: 0 },
        { is_active: false, stock: 0 },
        { is_active: false, stock: 3 },
      ]),
    ).toEqual({ active: 2, soldOut: 2 });
  });
});
