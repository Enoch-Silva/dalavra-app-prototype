import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProducerOrder } from "./orders";

vi.mock("@/components/shell/ProducerNav", () => ({ useProducerDashboard: () => ({ data: undefined }) }));
vi.mock("@/lib/supabase/client", () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { createClient: () => ({ channel: () => channel, removeChannel: async () => {} }) };
});

import { Dashboard } from "./Dashboard";

function order(over: Partial<ProducerOrder>): ProducerOrder {
  return {
    id: "o",
    ref: "TD-1",
    status: "pending",
    payment_status: "unpaid",
    payment_timing: "prepaid",
    fulfillment: "delivery",
    buyer_name: "Ana Domingos",
    total: 5200,
    created_at: new Date().toISOString(),
    proof_sent_at: null,
    paid_at: null,
    scheduled_date: null,
    scheduled_window: null,
    order_items: [{ name: "Tomate maduro", quantity: 2, unit: "kg" }],
    ...over,
  };
}

const proof = order({ id: "a", ref: "TD-1042", proof_sent_at: new Date().toISOString() });
const proof2 = order({ id: "b", ref: "TD-1043", proof_sent_at: new Date().toISOString(), buyer_name: "Rui" });
const combined = order({ id: "c", ref: "TD-1039", status: "confirmed", payment_timing: "on_delivery", fulfillment: "pickup", total: 3500 });
const paid = order({
  id: "d",
  ref: "TD-1029",
  payment_status: "paid",
  paid_at: "2026-11-08T10:00:00Z",
  total: 3000,
  buyer_name: "Marta Neto",
});

afterEach(cleanup);

describe("Dashboard (/painel)", () => {
  it("mostra os indicadores de producer_dashboard e a frase usa sempre to_confirm", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    render(
      <QueryClientProvider client={qc}>
        <Dashboard
          producer={{ id: "p1", name: "Quinta Nova Esperança" }}
          initial={{
            dashboard: { to_confirm: 2, receivable: 8700, paid_7d: 3000 },
            counts: { active: 5, soldOut: 1 },
            inProgress: [proof, proof2, combined],
            paid: [paid],
            recent: [proof, proof2, combined, paid],
          }}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText("Tem 2 pedidos à espera de confirmação de pagamento.")).toBeTruthy();
    // Uma vez no telemóvel (10) e outra no talão do web (w07).
    expect(screen.getAllByText("8.700 Kz")).toHaveLength(2);
    expect(screen.getAllByText("3.000 Kz").length).toBeGreaterThan(0);
    expect(screen.getByText("1 esgotado")).toBeTruthy();

    // Um «Ver e confirmar pagamento» (telemóvel) e um «Confirmar» (web) por cada pedido em to_confirm.
    expect(screen.getAllByRole("link", { name: /^Ver e confirmar pagamento/ })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: /^Confirmar\s*TD-/ })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: /^Abrir pedido\s*TD-1039/ })).toHaveLength(1);
    // Pago e ainda por entregar: falta combinar, por isso abre a conversa.
    expect(screen.getAllByRole("link", { name: /^Abrir chat\s*TD-1029/ })).toHaveLength(1);

    const table = screen.getByRole("table", { name: "Pedidos recentes" });
    expect(within(table).getByText("Paga no local")).toBeTruthy();
    expect(
      within(table)
        .getAllByRole("link")
        .every((a) => a.getAttribute("href")?.startsWith("/painel/pedidos/TD-")),
    ).toBe(true);

    expect(screen.getByRole("link", { name: "Ver todos" }).getAttribute("href")).toBe("/painel/pedidos?estado=pago");
    expect(screen.getByText(/TD-1029, pago a 8 nov/i)).toBeTruthy();
  });
});
