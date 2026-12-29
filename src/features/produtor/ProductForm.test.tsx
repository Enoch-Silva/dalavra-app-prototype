import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";

// ─── Imitações: router, Supabase, compressão (o jsdom não tem canvas) e envio ───

const router = { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

vi.mock("@/lib/env", () => ({ productImageUrl: (p: string | null) => (p ? `https://cdn/${p}` : null) }));

const sizes = { small: 40 * 1024, large: 280 * 1024 };
vi.mock("@/lib/images", async (orig) => {
  const actual = await orig<typeof import("@/lib/images")>();
  const fake = (bytes: number, side: number) => ({
    blob: new Blob([new Uint8Array(bytes)], { type: "image/webp" }),
    type: "image/webp" as const,
    ext: "webp" as const,
    width: side,
    height: side,
  });
  // A versão grande de «b.jpg» tem mais 1 byte que a de «a.jpg», a de «c.jpg» mais 2: assim sabe-se qual é qual.
  const extra = (file: Blob) => ("name" in file ? (file as File).name.charCodeAt(0) - 97 : 0);
  return {
    ...actual,
    compressProductPhoto: vi.fn(async (file: Blob) => ({ small: fake(sizes.small, 400), large: fake(sizes.large + extra(file), 1200) })),
  };
});

const uploads: { path: string; size: number; type: string }[] = [];
vi.mock("./upload", () => ({
  MAX_PHOTO_BYTES: 300 * 1024,
  uploadFile: vi.fn(async (path: string, blob: Blob, type: string, onProgress?: (n: number) => void) => {
    uploads.push({ path, size: blob.size, type });
    onProgress?.(blob.size);
  }),
  removeFiles: vi.fn(async () => null),
}));

const db: { op: string; table: string; value: unknown }[] = [];
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: (table: string) => ({
      insert: async (value: unknown) => {
        db.push({ op: "insert", table, value });
        return { error: null };
      },
      update: (value: unknown) => ({
        eq: () => ({
          select: async () => {
            db.push({ op: "update", table, value });
            return { data: [{ id: "x" }], error: null };
          },
        }),
      }),
      delete: () => ({
        eq: async (_col: string, value: unknown) => {
          db.push({ op: "delete", table, value });
          return { error: null };
        },
      }),
    }),
  }),
}));

import { ProductForm, type ProductFormProducer } from "./ProductForm";

const producer: ProductFormProducer = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Quinta Nova Esperança",
  pickup_enabled: true,
  delivery_enabled: true,
  delivery_fee: 1000,
  pickupPlace: "Kikuxi, Viana",
  municipality: "Viana",
  zones: ["Viana", "Belas", "Cacuaco"],
};
const categories = [
  { id: 1, name: "Legumes" },
  { id: 3, name: "Verduras" },
];

function renderForm(p: ProductFormProducer = producer) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <ProductForm producer={p} categories={categories} product={null} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

function photo(name: string) {
  return new File([new Uint8Array(3 * 1024 * 1024)], name, { type: "image/jpeg" });
}

beforeEach(() => {
  uploads.length = 0;
  db.length = 0;
  router.push.mockClear();
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("ProductForm", () => {
  it("publica um produto com 3 fotos: cada uma ≤ 300 KB, o id nasce no cliente e as posições seguem a ordem", async () => {
    const user = userEvent.setup();
    const { container } = renderForm();

    const gallery = container.querySelector<HTMLInputElement>('input[type="file"][multiple]')!;
    fireEvent.change(gallery, { target: { files: [photo("a.jpg"), photo("b.jpg"), photo("c.jpg")] } });
    await waitFor(() => expect(screen.getAllByAltText(/^Foto (principal|\d+): /)).toHaveLength(3));

    // A terceira passa a principal.
    await user.click(screen.getByRole("button", { name: "Mover foto 3 para a esquerda" }));
    await user.click(screen.getByRole("button", { name: "Mover foto 2 para a esquerda" }));

    await user.type(screen.getByLabelText("Nome do produto"), "Tomate maduro");
    await user.type(screen.getByLabelText("Preço"), "1500");
    await user.type(screen.getByLabelText("Quantidade disponível"), "40");
    await user.click(screen.getAllByRole("button", { name: "Publicar produto" })[0]);

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/painel/produtos"));

    // 3 fotos × 2 versões, todas WebP e nenhuma acima de 300 KB.
    expect(uploads).toHaveLength(6);
    for (const u of uploads) {
      expect(u.size).toBeLessThanOrEqual(300 * 1024);
      expect(u.type).toBe("image/webp");
    }
    const large = uploads.filter((u) => !u.path.endsWith("-400.webp")).map((u) => u.path);
    const small = uploads.filter((u) => u.path.endsWith("-400.webp")).map((u) => u.path);
    expect(small).toEqual(large.map((p) => p.replace(/\.webp$/, "-400.webp")));

    const product = db.find((d) => d.op === "insert" && d.table === "products")!.value as { id: string; price: number; stock: number };
    expect(product).toMatchObject({ name: "Tomate maduro", price: 1500, stock: 40, unit: "kg", category_id: 1, is_active: true });
    for (const p of large) expect(p).toMatch(new RegExp(`^${producer.id}/${product.id}/[0-9a-f-]{36}\\.webp$`));

    const rows = db.find((d) => d.op === "insert" && d.table === "product_images")!.value as { path: string; position: number }[];
    expect(rows.map((r) => r.position)).toEqual([0, 1, 2]);
    // Gravadas pela ordem do ecrã depois de mover: c, a, b.
    const sizeOf = (path: string) => uploads.find((u) => u.path === path)!.size - sizes.large;
    expect(rows.map((r) => sizeOf(r.path))).toEqual([2, 0, 1]);
  });

  it("não publica sem fotos", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText("Nome do produto"), "Couve");
    await user.type(screen.getByLabelText("Preço"), "400");
    await user.type(screen.getByLabelText("Quantidade disponível"), "10");
    await user.click(screen.getAllByRole("button", { name: "Publicar produto" })[0]);
    expect(await screen.findByText("Adicione pelo menos uma foto.")).toBeTruthy();
    expect(db).toHaveLength(0);
  });

  it("recusa uma foto acima de 300 KB", async () => {
    const user = userEvent.setup();
    sizes.large = 400 * 1024;
    try {
      const { container } = renderForm();
      fireEvent.change(container.querySelector<HTMLInputElement>('input[type="file"][multiple]')!, { target: { files: [photo("a.jpg")] } });
      await user.type(screen.getByLabelText("Nome do produto"), "Couve");
      await user.type(screen.getByLabelText("Preço"), "400");
      await user.type(screen.getByLabelText("Quantidade disponível"), "10");
      await user.click(screen.getAllByRole("button", { name: "Publicar produto" })[0]);
      expect(await screen.findByText(/ficou grande demais/)).toBeTruthy();
      expect(uploads).toHaveLength(0);
    } finally {
      sizes.large = 280 * 1024;
    }
  });

  it("sem levantamento no perfil, não publica um produto sem entrega", async () => {
    const user = userEvent.setup();
    const { container } = renderForm({ ...producer, pickup_enabled: false });
    expect(screen.getByText("Desligado no seu perfil")).toBeTruthy();

    fireEvent.change(container.querySelector<HTMLInputElement>('input[type="file"][multiple]')!, { target: { files: [photo("a.jpg")] } });
    await user.type(screen.getByLabelText("Nome do produto"), "Banana");
    await user.type(screen.getByLabelText("Preço"), "900");
    await user.type(screen.getByLabelText("Quantidade disponível"), "60");
    await user.click(screen.getByRole("switch", { name: /Entrega ao domicílio/ }));
    expect(screen.getByText(/Ligue a entrega ao domicílio para publicar/)).toBeTruthy();

    await user.click(screen.getAllByRole("button", { name: "Publicar produto" })[0]);
    // Depois de tentar, o aviso passa a erro (role="alert") e nada é enviado.
    await waitFor(() => expect(screen.getByText(/Ligue a entrega ao domicílio para publicar/).closest('[role="alert"]')).not.toBeNull());
    expect(uploads).toHaveLength(0);
    expect(db).toHaveLength(0);

    // Escondido do catálogo, pode guardar-se.
    await user.click(screen.getByRole("switch", { name: /Mostrar no catálogo/ }));
    expect(screen.queryByText(/Ligue a entrega ao domicílio para publicar/)).toBeNull();
  });
});
