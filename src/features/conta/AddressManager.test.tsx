import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { useCart } from "@/features/cesta/store";
import type { Address, Geo } from "./addresses";
import { AddressManager } from "./AddressManager";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const geo: Geo = {
  provinces: [{ id: 1, name: "Luanda" }],
  municipalities: [
    { id: 101, province_id: 1, name: "Viana" },
    { id: 103, province_id: 1, name: "Belas" },
    { id: 104, province_id: 1, name: "Talatona" },
  ],
};

const address = (id: string, label: string, municipality_id: number, extra: Partial<Address> = {}): Address => ({
  id,
  user_id: "u1",
  label,
  street: "Rua 12, Casa 34",
  municipality_id,
  reference: null,
  is_default: false,
  created_at: "2026-12-24T10:00:00Z",
  ...extra,
});

afterEach(cleanup);

const PRODUCER = "6f1c2b9e-0000-4000-8000-000000000001";

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe("AddressManager a escolher morada para a cesta", () => {
  beforeEach(() => {
    push.mockReset();
    useCart.setState({ choices: {} });
  });

  const addresses = [
    address("trabalho", "Trabalho", 104, { is_default: true }),
    address("casa", "Casa", 101, { reference: "portão verde" }),
  ];

  function renderSelect(preferredId: string | null = null) {
    return wrap(
      <AddressManager
        variant="page"
        geo={geo}
        initialAddresses={addresses}
        select={{
          zone: { producerId: PRODUCER, producerName: "Quinta Nova Esperança", deliveryEnabled: true, municipalityIds: [101, 103] },
          zoneNames: ["Viana", "Belas"],
          next: "/cesta",
          preferredId,
        }}
      />,
    );
  }

  it("diz onde o produtor entrega e marca a morada fora da zona", () => {
    renderSelect();
    expect(screen.getAllByText("Quinta Nova Esperança entrega em Viana e Belas").length).toBeGreaterThan(0);
    const fora = screen.getByRole<HTMLInputElement>("radio", { name: /^Trabalho/ });
    expect(fora.disabled).toBe(true);
    const aviso = document.getElementById(fora.getAttribute("aria-describedby") ?? "");
    expect(aviso?.textContent).toBe("Fora da zona de entrega deste produtor");
    // A padrão está fora da zona: escolhe-se a primeira dentro.
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /^Casa/ }).checked).toBe(true);
  });

  it("volta à cesta com a morada e o produtor", async () => {
    renderSelect();
    await userEvent.click(screen.getByRole("button", { name: "Usar esta morada" }));
    expect(push).toHaveBeenCalledWith(`/cesta?morada=casa&produtor=${PRODUCER}`);
    expect(useCart.getState().choices[PRODUCER]?.addressId).toBe("casa");
  });

  it("sem morada dentro da zona não deixa continuar", () => {
    wrap(
      <AddressManager
        variant="page"
        geo={geo}
        initialAddresses={[addresses[0]]}
        select={{
          zone: { producerId: PRODUCER, producerName: "Quinta", deliveryEnabled: true, municipalityIds: [101] },
          zoneNames: ["Viana"],
          next: "/cesta",
          preferredId: null,
        }}
      />,
    );
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Usar esta morada" }).disabled).toBe(true);
  });
});

describe("AddressManager a gerir moradas", () => {
  it("mostra a padrão e oferece «Tornar padrão» só nas outras", () => {
    wrap(
      <AddressManager
        variant="page"
        geo={geo}
        initialAddresses={[address("casa", "Casa", 101, { is_default: true, reference: "portão verde" }), address("tia", "Tia", 103)]}
      />,
    );
    expect(screen.getByText("Padrão")).toBeTruthy();
    expect(screen.getByText("Rua 12, Casa 34 — Viana")).toBeTruthy();
    expect(screen.getByText("Ref.: portão verde")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Tornar padrão/ })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Tornar padrão a morada Tia" })).toBeTruthy();
  });
});
