import { describe, expect, it, vi } from "vitest";
import { revalidateCart } from "./revalidate";

const snapshot = { products: {}, producers: {} };

describe("revalidateCart", () => {
  it("com um envio pendente que o servidor já gravou, recupera-o em vez de revalidar", async () => {
    const fetchSnapshot = vi.fn().mockResolvedValue(snapshot);
    const r = await revalidateCart({ checkoutId: "c1", userId: "u", findCheckout: async () => ["q", "h"], fetchSnapshot });
    expect(r).toEqual({ kind: "recovered", checkoutId: "c1", producerIds: ["q", "h"] });
    // não revalida: mudar a cesta trocaria o checkout_id e o reenvio duplicaria os pedidos
    expect(fetchSnapshot).not.toHaveBeenCalled();
  });

  it("com um envio pendente que não chegou ao servidor, revalida", async () => {
    const r = await revalidateCart({ checkoutId: "c1", userId: "u", findCheckout: async () => [], fetchSnapshot: async () => snapshot });
    expect(r).toEqual({ kind: "snapshot", snapshot });
  });

  it("sem envio pendente (ou sem sessão) não procura pedidos", async () => {
    const findCheckout = vi.fn();
    await revalidateCart({ checkoutId: null, userId: "u", findCheckout, fetchSnapshot: async () => snapshot });
    await revalidateCart({ checkoutId: "c1", userId: null, findCheckout, fetchSnapshot: async () => snapshot });
    expect(findCheckout).not.toHaveBeenCalled();
  });

  it("sem rede, falha sem mexer na cesta", async () => {
    const fetchSnapshot = vi.fn();
    await expect(
      revalidateCart({ checkoutId: "c1", userId: "u", findCheckout: () => Promise.reject(new TypeError("Failed to fetch")), fetchSnapshot }),
    ).rejects.toThrow();
    expect(fetchSnapshot).not.toHaveBeenCalled();
  });
});
