import { describe, expect, it } from "vitest";
import { normalizeSearch, searchPatterns } from "./search";

// search_text na base de dados = lower(unaccent(name)). Imita-se aqui para os testes.
const searchText = (name: string) => normalizeSearch(name);
const ilike = (text: string, pattern: string) =>
  new RegExp(`^${pattern.split("%").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`).test(text);
const matches = (name: string, q: string) => searchPatterns(q).every((p) => ilike(searchText(name), p));

describe("normalizeSearch", () => {
  it("retira os acentos e passa a minúsculas", () => {
    expect(normalizeSearch("Brócolos")).toBe("brocolos");
    expect(normalizeSearch("FEIJÃO-MACUNDE")).toBe("feijao-macunde");
    expect(normalizeSearch("Maçã, Pêra e Limão")).toBe("maca, pera e limao");
    expect(normalizeSearch("  muitos   espaços ")).toBe("muitos espacos");
  });
});

describe("searchPatterns", () => {
  it("«brocolos» encontra «Brócolos» e vice-versa", () => {
    expect(searchPatterns("brocolos")).toEqual(["%brocolos%"]);
    expect(searchPatterns("Brócolos")).toEqual(["%brocolos%"]);
    expect(matches("Brócolos", "brocolos")).toBe(true);
    expect(matches("Brocolos", "BRÓCOLOS")).toBe(true);
  });

  it("uma palavra por padrão, em qualquer ordem", () => {
    expect(searchPatterns("Tomate maduro")).toEqual(["%tomate%", "%maduro%"]);
    expect(matches("Tomate maduro", "maduro tomate")).toBe(true);
    expect(matches("Tomate (caixa)", "tomate caixa")).toBe(true);
    expect(matches("Tomate maduro", "tomate cereja")).toBe(false);
  });

  it("os curingas do LIKE e os reservados do PostgREST nunca chegam ao filtro", () => {
    expect(searchPatterns("50%_off")).toEqual(["%50%", "%off%"]);
    expect(searchPatterns("tomate, ovos")).toEqual(["%tomate%", "%ovos%"]);
    expect(searchPatterns('a\\b"c(d).e:f')).toEqual(["%a%", "%b%", "%c%", "%d%", "%e%", "%f%"]);
    for (const p of searchPatterns("%_,()\\\".: x")) expect(p).toMatch(/^%[\p{L}\p{N}]+%$/u);
  });

  it("sem palavras não filtra", () => {
    expect(searchPatterns("")).toEqual([]);
    expect(searchPatterns("  ,,, %% __ ")).toEqual([]);
  });

  it("tira palavras repetidas e limita a 6", () => {
    expect(searchPatterns("couve couve")).toEqual(["%couve%"]);
    expect(searchPatterns("a b c d e f g h")).toHaveLength(6);
  });
});
