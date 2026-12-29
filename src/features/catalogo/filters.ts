// Filtros do catálogo na URL: ?q=&categoria=&provincia=&municipio=&min=&max=&entrega=1&disponivel=0&ordem=
//
// A forma canónica (serializeFilters) tem sempre as chaves pela mesma ordem e omite os valores por
// omissão. Assim, uma ligação partilhada abre igual e o início sem filtros é só "/".
// «Só produtos disponíveis» vem ligado por omissão (w01): só aparece na URL quando é desligado
// (disponivel=0). Qualquer outro valor, ou a ausência, conta como ligado.

export type Sort = "recentes" | "preco-asc" | "preco-desc";

export const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: "recentes", label: "Mais recentes" },
  { value: "preco-asc", label: "Preço mais baixo" },
  { value: "preco-desc", label: "Preço mais alto" },
];

export type CatalogFilters = {
  /** Texto pesquisado ("" = sem pesquisa). */
  q: string;
  /** Slug da categoria. */
  categoria: string | null;
  /** id da província. */
  provincia: number | null;
  /** ids dos municípios, ordenados e sem repetidos. */
  municipios: number[];
  /** Preço mínimo e máximo, em kwanzas. */
  min: number | null;
  max: number | null;
  /** Com entrega ao domicílio. */
  entrega: boolean;
  /** Só produtos com stock (ligado por omissão). */
  disponivel: boolean;
  ordem: Sort;
};

export const DEFAULT_FILTERS: CatalogFilters = {
  q: "",
  categoria: null,
  provincia: null,
  municipios: [],
  min: null,
  max: null,
  entrega: false,
  disponivel: true,
  ordem: "recentes",
};

const MAX_Q = 80;
const MAX_PRICE = 100_000_000;
const MAX_MUNICIPIOS = 30;
const SORTS = new Set<string>(SORT_OPTIONS.map((o) => o.value));

export type ParamsInput = URLSearchParams | string | Record<string, string | string[] | undefined>;

function toSearchParams(input: ParamsInput): URLSearchParams {
  if (input instanceof URLSearchParams) return input;
  if (typeof input === "string") return new URLSearchParams(input.startsWith("?") ? input.slice(1) : input);
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) p.append(key, v);
  }
  return p;
}

function first(p: URLSearchParams, key: string): string | null {
  return p.getAll(key).find((v) => v.trim() !== "") ?? null;
}

/** "10.000", "10 000" e "10000" → 10000. Kwanzas são inteiros. */
function money(value: string | null): number | null {
  if (value == null) return null;
  const digits = value.replace(/[\s.]/g, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  return Math.min(Number(digits), MAX_PRICE);
}

function positiveId(value: string | null | undefined): number | null {
  if (value == null || !/^\d{1,9}$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return n > 0 ? n : null;
}

/** Aplica as regras da forma canónica: texto aparado, municípios ordenados, mínimo ≤ máximo… */
export function normalizeFilters(f: CatalogFilters): CatalogFilters {
  const q = f.q.replace(/\s+/g, " ").trim().slice(0, MAX_Q).trim();
  const categoria = f.categoria && /^[a-z0-9-]{1,40}$/.test(f.categoria) ? f.categoria : null;
  const provincia = f.provincia && Number.isInteger(f.provincia) && f.provincia > 0 ? f.provincia : null;
  const municipios = [...new Set(f.municipios.filter((m) => Number.isInteger(m) && m > 0))]
    .sort((a, b) => a - b)
    .slice(0, MAX_MUNICIPIOS);
  const clamp = (n: number | null) => (n == null || !Number.isFinite(n) || n < 0 ? null : Math.min(Math.trunc(n), MAX_PRICE));
  let min = clamp(f.min);
  let max = clamp(f.max);
  if (min === 0) min = null;
  if (min != null && max != null && min > max) [min, max] = [max, min];
  const ordem = SORTS.has(f.ordem) ? f.ordem : "recentes";
  return { q, categoria, provincia, municipios, min, max, entrega: !!f.entrega, disponivel: f.disponivel !== false, ordem };
}

/** Lê os filtros de searchParams (objeto do Next, URLSearchParams ou "?a=b"). Ignora o que for inválido. */
export function parseFilters(input: ParamsInput): CatalogFilters {
  const p = toSearchParams(input);
  const municipios = p
    .getAll("municipio")
    .flatMap((v) => v.split(","))
    .map(positiveId)
    .filter((n): n is number => n != null);
  const ordem = first(p, "ordem");
  return normalizeFilters({
    q: first(p, "q") ?? "",
    categoria: first(p, "categoria")?.trim().toLowerCase() ?? null,
    provincia: positiveId(first(p, "provincia")),
    municipios,
    min: money(first(p, "min")),
    max: money(first(p, "max")),
    entrega: first(p, "entrega") === "1",
    disponivel: first(p, "disponivel") !== "0",
    ordem: ordem && SORTS.has(ordem) ? (ordem as Sort) : "recentes",
  });
}

/** Forma canónica, sem "?". Os filtros por omissão dão "". */
export function serializeFilters(filters: CatalogFilters): string {
  const f = normalizeFilters(filters);
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.provincia) p.set("provincia", String(f.provincia));
  for (const m of f.municipios) p.append("municipio", String(m));
  if (f.min != null) p.set("min", String(f.min));
  if (f.max != null) p.set("max", String(f.max));
  if (f.entrega) p.set("entrega", "1");
  if (!f.disponivel) p.set("disponivel", "0");
  if (f.ordem !== "recentes") p.set("ordem", f.ordem);
  return p.toString();
}

/** Ligação para o início com estes filtros: "/" ou "/?…". */
export function filtersHref(filters: CatalogFilters): string {
  const qs = serializeFilters(filters);
  return qs ? `/?${qs}` : "/";
}

/** Quantos filtros da folha/coluna «Filtros» estão ativos (para o número no botão do telemóvel). */
export function activeFilterCount(f: CatalogFilters): number {
  return (
    (f.provincia ? 1 : 0) +
    (f.municipios.length ? 1 : 0) +
    (f.min != null || f.max != null ? 1 : 0) +
    (f.entrega ? 1 : 0) +
    (f.disponivel ? 0 : 1)
  );
}

/** «Limpar» na coluna/folha de filtros: mantém a pesquisa, a categoria e a ordenação. */
export function clearPanelFilters(f: CatalogFilters): CatalogFilters {
  return { ...DEFAULT_FILTERS, q: f.q, categoria: f.categoria, ordem: f.ordem };
}

export function hasAnyFilter(f: CatalogFilters): boolean {
  return serializeFilters({ ...f, ordem: "recentes" }) !== "";
}

type Ref = {
  categories: { id: number; slug: string }[];
  provinces: { id: number }[];
  municipalities: { id: number; province_id: number }[];
};

/**
 * Tira o que não existe na base de dados (categoria apagada, município de outra província)
 * para a página mostrar exatamente o que está a filtrar.
 */
export function resolveFilters(f: CatalogFilters, ref: Ref): CatalogFilters {
  const categoria = f.categoria && ref.categories.some((c) => c.slug === f.categoria) ? f.categoria : null;
  const provincia = f.provincia && ref.provinces.some((p) => p.id === f.provincia) ? f.provincia : null;
  const municipios = f.municipios.filter((id) =>
    ref.municipalities.some((m) => m.id === id && (provincia == null || m.province_id === provincia)),
  );
  return { ...f, categoria, provincia, municipios };
}

/**
 * Municípios a filtrar (pelo município do produtor): os escolhidos, ou todos os da província,
 * ou null quando não há filtro de lugar. Uma província sem municípios dá [] (nenhum resultado).
 */
export function municipalityScope(f: CatalogFilters, municipalities: { id: number; province_id: number }[]): number[] | null {
  if (f.municipios.length) return f.municipios;
  if (f.provincia) return municipalities.filter((m) => m.province_id === f.provincia).map((m) => m.id);
  return null;
}
