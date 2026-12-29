import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";

const router = { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

type Call = { table: string; op: string; args: unknown[] };
const calls: Call[] = [];

/** Construtor de consultas falso: regista as chamadas e responde sem erro. */
function chain(table: string, op: string, args: unknown[]) {
  const call: Call = { table, op, args };
  calls.push(call);
  const self = {
    eq: (...a: unknown[]) => {
      call.args.push(["eq", ...a]);
      return self;
    },
    not: (...a: unknown[]) => {
      call.args.push(["not", ...a]);
      return self;
    },
    then: (resolve: (v: { error: null }) => void) => resolve({ error: null }),
  };
  return self;
}

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: (table: string) => ({
      upsert: (...args: unknown[]) => chain(table, "upsert", args),
      delete: () => chain(table, "delete", []),
    }),
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  }),
}));

import { ProducerForm } from "./ProducerForm";
import { producerDefaults } from "./schemas";

const provinces = [
  { id: 1, name: "Luanda" },
  { id: 2, name: "Icolo e Bengo" },
];
const municipalities = [
  { id: 101, province_id: 1, name: "Viana" },
  { id: 102, province_id: 1, name: "Cacuaco" },
  { id: 103, province_id: 1, name: "Belas" },
  { id: 201, province_id: 2, name: "Catete" },
];

function renderForm() {
  const qc = new QueryClient();
  const invalidate = vi.spyOn(qc, "invalidateQueries");
  const defaults = producerDefaults({ producer: null, mcxPhone: null, zones: [], profilePhone: "+244900000303", municipalities });
  render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <ProducerForm userId="u1" isProducer={false} defaults={defaults} provinces={provinces} municipalities={municipalities} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { invalidate };
}

beforeEach(() => {
  calls.length = 0;
  router.push.mockClear();
});
afterEach(cleanup);

describe("ProducerForm (/vender)", () => {
  it("pré-preenche o WhatsApp com o telemóvel da conta e valida como as CHECK da base", async () => {
    const user = userEvent.setup();
    renderForm();
    expect(screen.getByLabelText("WhatsApp para clientes")).toHaveProperty("value", "900 000 303");

    await user.click(screen.getByRole("switch", { name: "Levantamento no local" }));
    await user.click(screen.getByRole("button", { name: "Ativar perfil de produtor" }));

    expect(await screen.findByText("Escreva o nome (2 a 80 caracteres).")).toBeTruthy();
    expect(screen.getByText("Escreva um telemóvel válido: 9XX XXX XXX.")).toBeTruthy();
    expect(screen.getByText("Ligue o levantamento no local, a entrega ao domicílio ou os dois.")).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("província → município e morada de levantamento obrigatória", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.selectOptions(screen.getByLabelText("Província"), "2");
    expect(screen.getByLabelText("Município")).toHaveProperty("value", "201");
    expect(screen.getAllByRole("option", { name: "Catete" })).toHaveLength(1);

    await user.type(screen.getByLabelText("Nome da quinta ou negócio"), "Granja Sol Nascente");
    await user.type(screen.getByLabelText("Número Multicaixa Express"), "923456789");
    await user.click(screen.getByRole("button", { name: "Ativar perfil de produtor" }));
    expect(await screen.findByText("Escreva a morada de levantamento.")).toBeTruthy();
  });

  it("ativa o perfil: grava producers, producer_payment e as zonas, e vai para o painel", async () => {
    const user = userEvent.setup();
    const { invalidate } = renderForm();
    await user.type(screen.getByLabelText("Nome da quinta ou negócio"), "Quinta Nova Esperança");
    await user.type(screen.getByLabelText("Número Multicaixa Express"), "923 456 789");
    await user.type(screen.getByLabelText("Morada de levantamento"), "Kikuxi, junto à escola primária");
    await user.click(screen.getByRole("switch", { name: "Entrega ao domicílio" }));
    await user.click(screen.getByRole("button", { name: "Viana" }));
    await user.click(screen.getByRole("button", { name: "Belas" }));
    await user.clear(screen.getByLabelText("Taxa de entrega"));
    await user.type(screen.getByLabelText("Taxa de entrega"), "1000");
    await user.click(screen.getByRole("button", { name: "Ativar perfil de produtor" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/painel"));
    const producer = calls.find((c) => c.table === "producers")!;
    expect(producer.args[0]).toMatchObject({
      id: "u1",
      name: "Quinta Nova Esperança",
      municipality_id: 101,
      whatsapp_phone: "+244900000303",
      pickup_enabled: true,
      pickup_address: "Kikuxi, junto à escola primária",
      delivery_enabled: true,
      delivery_fee: 1000,
    });
    expect(calls.find((c) => c.table === "producer_payment")!.args[0]).toEqual({ producer_id: "u1", mcx_phone: "+244923456789" });
    // Zonas: apaga as que saíram e insere as novas.
    const del = calls.find((c) => c.table === "producer_delivery_zones" && c.op === "delete")!;
    expect(del.args).toContainEqual(["not", "municipality_id", "in", "(101,103)"]);
    const ins = calls.find((c) => c.table === "producer_delivery_zones" && c.op === "upsert")!;
    expect(ins.args[0]).toEqual([
      { producer_id: "u1", municipality_id: 101 },
      { producer_id: "u1", municipality_id: 103 },
    ]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["session"] });
  });
});
