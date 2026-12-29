import type { Sort } from "./filters";

// «Ver mais» por cursor (keyset): a página seguinte começa depois da última linha vista,
// pela mesma ordem da lista. Desempate sempre pelo id.
//   Mais recentes    → (created_at desc, id asc)   — a ordem do índice products_catalog
//   Preço mais baixo → (price asc, id asc)
//   Preço mais alto  → (price desc, id desc)

export type CursorRow = { id: string; created_at: string; price: number };
export type Cursor = { v: string | number; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Como o PostgREST devolve um timestamptz: 2026-12-24T10:00:00.123456+00:00
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

function toBase64Url(text: string): string {
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): string {
  const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
}

/** Cursor opaco a partir da última linha da página. */
export function encodeCursor(ordem: Sort, row: CursorRow): string {
  const v = ordem === "recentes" ? row.created_at : row.price;
  return toBase64Url(JSON.stringify([ordem, v, row.id]));
}

/**
 * Lê e valida o cursor. Devolve null se for inválido ou de outra ordenação.
 * A validação é estrita porque o valor entra num filtro `or` do PostgREST.
 */
export function decodeCursor(ordem: Sort, token: string | null | undefined): Cursor | null {
  if (!token || token.length > 300 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const parsed: unknown = JSON.parse(fromBase64Url(token));
    if (!Array.isArray(parsed) || parsed.length !== 3) return null;
    const [o, v, id] = parsed as [unknown, unknown, unknown];
    if (o !== ordem || !isUuid(id)) return null;
    if (ordem === "recentes") {
      return typeof v === "string" && TIMESTAMP.test(v) ? { v, id } : null;
    }
    return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? { v, id } : null;
  } catch {
    return null;
  }
}

/** Expressão para `.or()` do supabase-js: linhas depois do cursor. */
export function cursorFilter(ordem: Sort, c: Cursor): string {
  switch (ordem) {
    case "recentes":
      // O valor vai entre aspas: tem ":" e "." (reservados nos filtros lógicos do PostgREST).
      return `created_at.lt."${c.v}",and(created_at.eq."${c.v}",id.gt.${c.id})`;
    case "preco-asc":
      return `price.gt.${c.v},and(price.eq.${c.v},id.gt.${c.id})`;
    case "preco-desc":
      return `price.lt.${c.v},and(price.eq.${c.v},id.lt.${c.id})`;
  }
}

/** Colunas de ordenação, pela ordem em que se aplicam. */
export function orderColumns(ordem: Sort): { column: "created_at" | "price" | "id"; ascending: boolean }[] {
  switch (ordem) {
    case "recentes":
      return [
        { column: "created_at", ascending: false },
        { column: "id", ascending: true },
      ];
    case "preco-asc":
      return [
        { column: "price", ascending: true },
        { column: "id", ascending: true },
      ];
    case "preco-desc":
      return [
        { column: "price", ascending: false },
        { column: "id", ascending: false },
      ];
  }
}

/**
 * Corta a página: pede-se limit + 1 linhas; se vier a linha extra, há mais e o cursor
 * aponta para a última linha mostrada.
 */
export function paginate<T extends CursorRow>(rows: T[], limit: number, ordem: Sort): { rows: T[]; nextCursor: string | null } {
  if (rows.length <= limit) return { rows, nextCursor: null };
  const page = rows.slice(0, limit);
  return { rows: page, nextCursor: encodeCursor(ordem, page[page.length - 1]) };
}
