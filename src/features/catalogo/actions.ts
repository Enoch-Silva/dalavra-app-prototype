"use server";

import { parseFilters, resolveFilters } from "./filters";
import { fetchCatalogPage, getReferenceData } from "./queries";
import type { CatalogPage } from "./types";

/**
 * «Ver mais produtos»: a página seguinte com os mesmos filtros da URL.
 * É um endpoint público: os filtros e o cursor são validados antes de chegarem ao PostgREST.
 */
export async function loadMoreProducts(search: string, cursor: string): Promise<CatalogPage> {
  if (typeof search !== "string" || typeof cursor !== "string" || search.length > 2000 || cursor.length > 300) {
    return { items: [], nextCursor: null, total: null };
  }
  const ref = await getReferenceData();
  const filters = resolveFilters(parseFilters(search), ref);
  return fetchCatalogPage(filters, ref, cursor, false);
}
