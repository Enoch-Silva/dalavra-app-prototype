import { describe, expect, it } from "vitest";
import { excerpt, feeText, joinList, placeText, stockText } from "./text";

describe("textos do catálogo", () => {
  it("junta listas em português", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["Viana"])).toBe("Viana");
    expect(joinList(["Viana", "Belas"])).toBe("Viana e Belas");
    expect(joinList(["Viana", "Belas", "Cacuaco"])).toBe("Viana, Belas e Cacuaco");
  });

  it("stock, taxa e lugar", () => {
    expect(stockText(40, "kg")).toBe("40 kg disponíveis");
    expect(feeText(1000)).toBe("1.000 Kz");
    expect(feeText(0)).toBe("Grátis");
    expect(placeText("Viana", "Luanda")).toBe("Viana, Luanda");
    expect(placeText("Kikuxi", null, "Viana", " ")).toBe("Kikuxi, Viana");
  });

  it("corta descrições longas sem partir palavras", () => {
    expect(excerpt("Curto.")).toBe("Curto.");
    const long = "Tomate colhido esta semana em Viana, maduro e firme. ".repeat(6);
    const out = excerpt(long, 80);
    expect(out.length).toBeLessThanOrEqual(80);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});
