import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { PhotoPicker, type PhotoItem } from "./PhotoPicker";
import { movePhoto, removePhoto } from "./photos";

const start: PhotoItem[] = ["a", "b", "c"].map((k) => ({
  key: k,
  kind: "existing",
  path: `u/p/${k}.webp`,
  preview: `https://x/${k}.webp`,
}));

function Harness() {
  const [items, setItems] = useState(start);
  return (
    <PhotoPicker
      items={items}
      productName="Tomate maduro"
      onFiles={() => {}}
      onRemove={(i) => setItems((cur) => removePhoto(cur, i))}
      onMove={(i, d) => setItems((cur) => movePhoto(cur, i, d))}
    />
  );
}

const order = () => screen.getAllByRole("img").map((img) => img.getAttribute("src")?.match(/\/(\w)\.webp/)?.[1]);

describe("PhotoPicker", () => {
  afterEach(cleanup);

  it("move fotos com os botões e a primeira é a principal", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(order()).toEqual(["a", "b", "c"]);
    expect(screen.getByAltText("Foto principal: Tomate maduro")).toHaveProperty("src", "https://x/a.webp");

    await user.click(screen.getByRole("button", { name: "Mover foto 2 para a esquerda" }));
    expect(order()).toEqual(["b", "a", "c"]);
    expect(screen.getByAltText("Foto principal: Tomate maduro")).toHaveProperty("src", "https://x/b.webp");
    expect(screen.getByText(/posição 1 de 3\. É a foto principal/)).toBeTruthy();
  });

  it("funciona por teclado e o foco acompanha a foto movida", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const right = screen.getByRole("button", { name: "Mover foto 1 para a direita" });
    right.focus();
    await user.keyboard("{Enter}");
    expect(order()).toEqual(["b", "a", "c"]);
    // A foto «a» está agora na posição 2: o foco continua no seu botão «para a direita».
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Mover foto 2 para a direita" }));
    await user.keyboard(" ");
    expect(order()).toEqual(["b", "c", "a"]);
    // Chegou ao fim: o foco passa para «para a esquerda», que continua ativo.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Mover foto 3 para a esquerda" }));
  });

  it("nos extremos os botões ficam inativos", () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Mover foto 1 para a esquerda" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Mover foto 3 para a direita" })).toHaveProperty("disabled", true);
  });

  it("remover a principal promove a seguinte", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Remover foto 1" }));
    expect(order()).toEqual(["b", "c"]);
    expect(screen.getByAltText("Foto principal: Tomate maduro")).toHaveProperty("src", "https://x/b.webp");
  });

  it("esconde os botões de adicionar com 4 fotos", () => {
    const four = [...start, { key: "d", kind: "existing" as const, path: "u/p/d.webp", preview: "https://x/d.webp" }];
    render(<PhotoPicker items={four} productName="" onFiles={() => {}} onRemove={() => {}} onMove={() => {}} />);
    expect(screen.queryByRole("button", { name: /Tirar foto/ })).toBeNull();
  });
});
