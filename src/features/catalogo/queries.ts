import "server-only";
import { cacheLife } from "next/cache";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/server";
import type { Enums } from "@/lib/supabase/database.types";
import { cursorFilter, decodeCursor, isUuid, orderColumns, paginate } from "./cursor";
import { municipalityScope, type CatalogFilters } from "./filters";
import { searchPatterns } from "./search";
import type { CatalogPage, CatalogProduct, ProducerInfo, ProductDetail, ReferenceData } from "./types";

// Catálogo público: cliente anónimo (sem cookies). A RLS só mostra produtos ativos de produtores ativos.
//
// `municipalities` tem duas ligações a `producers`: a direta (producers.municipality_id) e a da zona de
// entrega (producer_delivery_zones). Por isso o embed indica a chave: municipalities!producers_municipality_id_fkey.

export const PAGE_SIZE = 12;

const CARD_SELECT =
  "id, name, price, unit, stock, delivery_available, created_at, producer_id, " +
  "producers!inner(name, delivery_enabled, municipalities!producers_municipality_id_fkey(name)), " +
  "product_images(path, position)";

const PRODUCER_SELECT =
  "id, name, description, neighborhood, whatsapp_phone, pickup_enabled, pickup_address, pickup_hours, " +
  "delivery_enabled, delivery_fee, " +
  "municipalities!producers_municipality_id_fkey(name, provinces(name)), " +
  "producer_delivery_zones(municipalities(name))";

type Img = { path: string; position: number };

type CardRow = {
  id: string;
  name: string;
  price: number;
  unit: Enums<"product_unit">;
  stock: number;
  delivery_available: boolean;
  created_at: string;
  producer_id: string;
  producers: { name: string; delivery_enabled: boolean; municipalities: { name: string } | null } | null;
  product_images: Img[] | null;
};

type ProducerRow = {
  id: string;
  name: string;
  description: string | null;
  neighborhood: string | null;
  whatsapp_phone: string;
  pickup_enabled: boolean;
  pickup_address: string | null;
  pickup_hours: string | null;
  delivery_enabled: boolean;
  delivery_fee: number;
  municipalities: { name: string; provinces: { name: string } | null } | null;
  producer_delivery_zones: { municipalities: { name: string } | null }[] | null;
};

type DetailRow = Omit<CardRow, "producers"> & {
  description: string | null;
  categories: { slug: string; name: string } | null;
  producers: ProducerRow | null;
};

const byPosition = (images: Img[] | null) => [...(images ?? [])].sort((a, b) => a.position - b.position).map((i) => i.path);

function toCatalogProduct(row: CardRow): CatalogProduct {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    unit: row.unit,
    stock: row.stock,
    deliveryAvailable: row.delivery_available,
    producerDelivers: row.producers?.delivery_enabled ?? false,
    producerId: row.producer_id,
    producerName: row.producers?.name ?? "",
    municipality: row.producers?.municipalities?.name ?? null,
    imagePath: byPosition(row.product_images)[0] ?? null,
    createdAt: row.created_at,
  };
}

function toProducerInfo(row: ProducerRow): ProducerInfo {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    neighborhood: row.neighborhood,
    whatsappPhone: row.whatsapp_phone,
    municipality: row.municipalities?.name ?? null,
    province: row.municipalities?.provinces?.name ?? null,
    pickupEnabled: row.pickup_enabled,
    pickupAddress: row.pickup_address,
    pickupHours: row.pickup_hours,
    deliveryEnabled: row.delivery_enabled,
    deliveryFee: row.delivery_fee,
    zones: (row.producer_delivery_zones ?? [])
      .map((z) => z.municipalities?.name)
      .filter((n): n is string => !!n)
      .sort((a, b) => a.localeCompare(b, "pt")),
  };
}

/** Categorias, províncias e municípios (vêm do seed e quase não mudam): em cache durante uma hora. */
export async function getReferenceData(): Promise<ReferenceData> {
  "use cache";
  cacheLife("hours");
  const supabase = createPublicClient();
  const [categories, provinces, municipalities] = await Promise.all([
    supabase.from("categories").select("id, slug, name, image_path, sort").order("sort").order("id"),
    supabase.from("provinces").select("id, name").order("id"),
    supabase.from("municipalities").select("id, province_id, name").order("id"),
  ]);
  const error = categories.error ?? provinces.error ?? municipalities.error;
  if (error) throw new Error(`catalogo/referencia: ${error.message}`);
  return { categories: categories.data ?? [], provinces: provinces.data ?? [], municipalities: municipalities.data ?? [] };
}

/**
 * Uma página do catálogo com os filtros (já resolvidos com resolveFilters).
 * `cursor` = null para a primeira página; `withCount` pede o total («N produtos»).
 */
export async function fetchCatalogPage(
  filters: CatalogFilters,
  ref: ReferenceData,
  cursorToken: string | null,
  withCount: boolean,
): Promise<CatalogPage> {
  const cursor = cursorToken ? decodeCursor(filters.ordem, cursorToken) : null;
  if (cursorToken && !cursor) return { items: [], nextCursor: null, total: null };

  const supabase = createPublicClient();
  let query = supabase
    .from("products")
    .select(CARD_SELECT, withCount ? { count: "exact" } : undefined)
    .eq("is_active", true);

  for (const pattern of searchPatterns(filters.q)) query = query.ilike("search_text", pattern);

  const category = filters.categoria ? ref.categories.find((c) => c.slug === filters.categoria) : null;
  if (category) query = query.eq("category_id", category.id);

  const municipalities = municipalityScope(filters, ref.municipalities);
  if (municipalities) query = query.in("producers.municipality_id", municipalities);

  if (filters.min != null) query = query.gte("price", filters.min);
  if (filters.max != null) query = query.lte("price", filters.max);
  if (filters.entrega) query = query.eq("delivery_available", true).eq("producers.delivery_enabled", true);
  if (filters.disponivel) query = query.gt("stock", 0);
  if (cursor) query = query.or(cursorFilter(filters.ordem, cursor));

  for (const o of orderColumns(filters.ordem)) query = query.order(o.column, { ascending: o.ascending });

  const { data, error, count } = await query
    .order("position", { referencedTable: "product_images" })
    .limit(1, { referencedTable: "product_images" })
    .limit(PAGE_SIZE + 1);
  if (error) throw new Error(`catalogo/lista: ${error.message}`);

  const rows = (data ?? []) as unknown as CardRow[];
  const page = paginate(rows, PAGE_SIZE, filters.ordem);
  return { items: page.rows.map(toCatalogProduct), nextCursor: page.nextCursor, total: withCount ? (count ?? rows.length) : null };
}

/** Detalhe de um produto ativo. Partilhado (React cache) entre generateMetadata e a página. */
export const getProductDetail = cache(async (id: string): Promise<ProductDetail | null> => {
  if (!isUuid(id)) return null;
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, description, price, unit, stock, delivery_available, created_at, producer_id, " +
        "categories(slug, name), product_images(path, position), " +
        `producers!inner(${PRODUCER_SELECT})`,
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`catalogo/produto: ${error.message}`);
  const row = data as unknown as DetailRow | null;
  if (!row?.producers) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: row.price,
    unit: row.unit,
    stock: row.stock,
    deliveryAvailable: row.delivery_available,
    createdAt: row.created_at,
    category: row.categories,
    images: byPosition(row.product_images),
    producer: toProducerInfo(row.producers),
  };
});

/** Perfil público de um produtor ativo. */
export const getProducerDetail = cache(async (id: string): Promise<ProducerInfo | null> => {
  if (!isUuid(id)) return null;
  const supabase = createPublicClient();
  const { data, error } = await supabase.from("producers").select(PRODUCER_SELECT).eq("id", id).eq("is_active", true).maybeSingle();
  if (error) throw new Error(`catalogo/produtor: ${error.message}`);
  const row = data as unknown as ProducerRow | null;
  return row ? toProducerInfo(row) : null;
});

/** Produtos ativos de um produtor, dos mais recentes para os mais antigos. */
export const getProducerProducts = cache(
  async (producerId: string, excludeId: string | null = null, limit = 60): Promise<CatalogProduct[]> => {
    if (!isUuid(producerId)) return [];
    const supabase = createPublicClient();
    let query = supabase.from("products").select(CARD_SELECT).eq("producer_id", producerId).eq("is_active", true);
    if (excludeId) query = query.neq("id", excludeId);
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .order("position", { referencedTable: "product_images" })
      .limit(1, { referencedTable: "product_images" })
      .limit(limit);
    if (error) throw new Error(`catalogo/produtos-do-produtor: ${error.message}`);
    return ((data ?? []) as unknown as CardRow[]).map(toCatalogProduct);
  },
);
