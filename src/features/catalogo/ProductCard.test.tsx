import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { useCart } from "@/features/cesta/store";
import { ProductCard } from "./ProductCard";
import type { CatalogProduct } from "./types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/env", () => ({ productImageUrl: (p: string | null) => (p ? `https://cdn.test/${p}` : null) }));

const product: CatalogProduct = {
  id: "0b5a6d3e-1f2a-4c3b-9d4e-5f6a7b8c9d0e",
  name: "Tomate maduro",
  price: 1500,
  unit: "kg",
  stock: 40,
  deliveryAvailable: true,
  producerDelivers: true,
  producerId: "p1",
  producerName: "Quinta Nova Esperança",
  municipality: "Viana",
  imagePath: "p1/t1/foto.webp",
  createdAt: "2026-12-24T10:00:00+00:00",
};

const renderCard = (p: CatalogProduct, variant?: "grid" | "compact") =>
  render(
    <ToastProvider>
      <ProductCard product={p} variant={variant} />
    </ToastProvider>,
  );

beforeEach(() => {
  useCart.getState().clear();
  push.mockReset();
});
afterEach(cleanup);

describe("ProductCard", () => {
  it("mostra produtor, nome, município, preço, unidade e a etiqueta Entrega", () => {
    renderCard(product);
    expect(screen.getByText("Quinta Nova Esperança")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tomate maduro" }).getAttribute("href")).toBe(`/produto/${product.id}`);
    expect(screen.getByText("Viana")).toBeTruthy();
    expect(screen.getByText("1.500 Kz")).toBeTruthy();
    expect(screen.getByText("/kg")).toBeTruthy();
    expect(screen.getByText("Entrega")).toBeTruthy();
    // Grelha: foto pequena (400 px), lazy e com dimensões fixas.
    const img = document.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://cdn.test/p1/t1/foto-400.webp");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("400");
  });

  it("sem entrega do produtor não mostra a etiqueta", () => {
    renderCard({ ...product, producerDelivers: false });
    expect(screen.queryByText("Entrega")).toBeNull();
  });

  it("o + junta à cesta e mostra «Adicionado à cesta» com «Ver cesta»", () => {
    renderCard(product);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Tomate maduro à cesta" }));
    expect(useCart.getState().items[product.id]).toMatchObject({ quantity: 1, price: 1500, producerId: "p1", imagePath: "p1/t1/foto.webp" });
    expect(screen.getByText("Adicionado à cesta")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver cesta" }));
    expect(push).toHaveBeenCalledWith("/cesta");
  });

  it("esgotado: etiqueta «Esgotado» e botão desativado", () => {
    renderCard({ ...product, stock: 0 });
    expect(screen.getByText("Esgotado")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Tomate maduro esgotado" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("quando a foto não carrega mostra «Foto não guardada»", () => {
    renderCard(product, "compact");
    act(() => {
      fireEvent.error(document.querySelector("img")!);
    });
    expect(screen.getByText("Foto não guardada")).toBeTruthy();
    // A foto do cartão está numa ligação aria-hidden (o nome já é a ligação acessível).
    expect(screen.getByRole("img", { name: "Tomate maduro", hidden: true })).toBeTruthy();
  });
});
