import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILTERS,
  activeFilterCount,
  clearPanelFilters,
  filtersHref,
  hasAnyFilter,
  municipalityScope,
  parseFilters,
  resolveFilters,
  serializeFilters,
  type CatalogFilters,
} from "./filters";

const ref = {
  categories: [
    { id: 1, slug: "legumes" },
    { id: 2, slug: "frutas" },
  ],
  provinces: [{ id: 1 }, { id: 2 }],
  municipalities: [
    { id: 101, province_id: 1 },
    { id: 102, province_id: 1 },
    { id: 103, province_id: 1 },
    { id: 201, province_id: 2 },
  ],
};

describe("parseFilters", () => {
  it("sem parâmetros dá os filtros por omissão (só disponíveis ligado)", () => {
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
    expect(parseFilters("")).toEqual(DEFAULT_FILTERS);
    expect(DEFAULT_FILTERS.disponivel).toBe(true);
  });

  it("lê todos os filtros do objeto searchParams do Next", () => {
    const f = parseFilters({
      q: "  tomate   maduro ",
      categoria: "Legumes",
      provincia: "1",
      municipio: ["103", "101", "101"],
      min: "500",
      max: "10.000",
      entrega: "1",
      disponivel: "0",
      ordem: "preco-asc",
    });
    expect(f).toEqual<CatalogFilters>({
      q: "tomate maduro",
      categoria: "legumes",
      provincia: 1,
      municipios: [101, 103],
      min: 500,
      max: 10000,
      entrega: true,
      disponivel: false,
      ordem: "preco-asc",
    });
  });

  it("aceita municípios separados por vírgulas e ignora valores inválidos", () => {
    expect(parseFilters("?municipio=102,abc,-3&municipio=0&municipio=101").municipios).toEqual([101, 102]);
  });

  it("ignora o que não é válido em vez de falhar", () => {
    const f = parseFilters("ordem=barato&entrega=sim&min=-5&max=dez&categoria=a%20b&provincia=x");
    expect(f).toEqual(DEFAULT_FILTERS);
  });

  it("troca mínimo e máximo quando vêm ao contrário e trata 0 como sem mínimo", () => {
    expect(parseFilters("min=5000&max=1000")).toMatchObject({ min: 1000, max: 5000 });
    expect(parseFilters("min=0&max=1000")).toMatchObject({ min: null, max: 1000 });
  });

  it("«Só produtos disponíveis» só se desliga com disponivel=0", () => {
    expect(parseFilters("disponivel=0").disponivel).toBe(false);
    expect(parseFilters("disponivel=1").disponivel).toBe(true);
    expect(parseFilters("disponivel=").disponivel).toBe(true);
  });

  it("corta pesquisas muito longas", () => {
    expect(parseFilters({ q: "a".repeat(200) }).q).toHaveLength(80);
  });
});

describe("serializeFilters", () => {
  it("os filtros por omissão dão o início sem parâmetros", () => {
    expect(serializeFilters(DEFAULT_FILTERS)).toBe("");
    expect(filtersHref(DEFAULT_FILTERS)).toBe("/");
  });

  it("escreve as chaves sempre pela mesma ordem e sem os valores por omissão", () => {
    const f: CatalogFilters = {
      ordem: "preco-desc",
      disponivel: false,
      entrega: true,
      max: 9000,
      min: 100,
      municipios: [102, 101],
      provincia: 1,
      categoria: "frutas",
      q: "banana",
    };
    expect(serializeFilters(f)).toBe(
      "q=banana&categoria=frutas&provincia=1&municipio=101&municipio=102&min=100&max=9000&entrega=1&disponivel=0&ordem=preco-desc",
    );
  });

  it("codifica a pesquisa", () => {
    expect(filtersHref({ ...DEFAULT_FILTERS, q: "brócolos & couve" })).toBe("/?q=br%C3%B3colos+%26+couve");
  });

  it("um filtro partilhado por ligação abre igual (ida e volta)", () => {
    const urls = [
      "q=br%C3%B3colos&categoria=legumes&municipio=101&municipio=103&min=200&entrega=1&ordem=preco-asc",
      "provincia=2&disponivel=0",
      "max=1500&ordem=preco-desc",
    ];
    for (const url of urls) {
      const f = parseFilters(url);
      expect(serializeFilters(f)).toBe(url);
      expect(parseFilters(serializeFilters(f))).toEqual(f);
    }
  });

  it("chega à mesma forma canónica qualquer que seja a ordem na URL", () => {
    const a = parseFilters("ordem=preco-asc&municipio=103&q=couve&municipio=101");
    const b = parseFilters("q=couve&municipio=101,103&ordem=preco-asc");
    expect(serializeFilters(a)).toBe(serializeFilters(b));
  });
});

describe("ajudas da folha de filtros", () => {
  it("conta os filtros ativos da coluna/folha (sem pesquisa nem categoria)", () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount(parseFilters("q=x&categoria=frutas&ordem=preco-asc"))).toBe(0);
    expect(activeFilterCount(parseFilters("provincia=1&municipio=101&municipio=102&max=10&entrega=1&disponivel=0"))).toBe(5);
  });

  it("«Limpar» mantém pesquisa, categoria e ordenação", () => {
    const f = parseFilters("q=couve&categoria=verduras&provincia=1&min=5&entrega=1&disponivel=0&ordem=preco-desc");
    expect(clearPanelFilters(f)).toEqual({ ...DEFAULT_FILTERS, q: "couve", categoria: "verduras", ordem: "preco-desc" });
  });

  it("sabe se há algum filtro (a ordenação não conta)", () => {
    expect(hasAnyFilter(parseFilters("ordem=preco-asc"))).toBe(false);
    expect(hasAnyFilter(parseFilters("disponivel=0"))).toBe(true);
  });
});

describe("resolveFilters e municipalityScope", () => {
  it("tira categorias, províncias e municípios que não existem", () => {
    const f = resolveFilters(parseFilters("categoria=cogumelos&provincia=9&municipio=101&municipio=999"), ref);
    expect(f).toMatchObject({ categoria: null, provincia: null, municipios: [101] });
  });

  it("tira municípios de outra província", () => {
    const f = resolveFilters(parseFilters("provincia=1&municipio=101&municipio=201"), ref);
    expect(f.municipios).toEqual([101]);
  });

  it("filtra pelos municípios escolhidos ou por todos os da província", () => {
    expect(municipalityScope(parseFilters("municipio=102"), ref.municipalities)).toEqual([102]);
    expect(municipalityScope(parseFilters("provincia=1"), ref.municipalities)).toEqual([101, 102, 103]);
    expect(municipalityScope(parseFilters("provincia=3"), ref.municipalities)).toEqual([]);
    expect(municipalityScope(DEFAULT_FILTERS, ref.municipalities)).toBeNull();
  });
});
