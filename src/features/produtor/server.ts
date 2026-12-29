import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";
import type { EditableProduct, ProductFormProducer } from "./ProductForm";

/** O que o formulário de produto precisa do perfil: categorias, zonas e o texto do levantamento. */
export async function loadProductFormData(supabase: ServerClient, producer: Tables<"producers">) {
  const [categories, zones, municipality] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort"),
    supabase
      .from("producer_delivery_zones")
      .select("municipality_id, municipalities(name)")
      .eq("producer_id", producer.id)
      .order("municipality_id"),
    supabase.from("municipalities").select("name").eq("id", producer.municipality_id).maybeSingle(),
  ]);
  if (categories.error) throw categories.error;

  const municipalityName = municipality.data?.name ?? "";
  const formProducer: ProductFormProducer = {
    id: producer.id,
    name: producer.name,
    pickup_enabled: producer.pickup_enabled,
    delivery_enabled: producer.delivery_enabled,
    delivery_fee: producer.delivery_fee,
    pickupPlace: [producer.neighborhood || producer.pickup_address, municipalityName].filter(Boolean).join(", "),
    municipality: municipalityName,
    zones: (zones.data ?? []).map((z) => z.municipalities?.name ?? "").filter(Boolean),
  };
  return { categories: categories.data ?? [], producer: formProducer };
}

/** Produto do próprio produtor, com as fotos pela ordem; null se não existir ou não for dele. */
export async function loadEditableProduct(
  supabase: ServerClient,
  producerId: string,
  id: string,
): Promise<(EditableProduct & { updated_at: string }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, category_id, name, description, price, unit, stock, delivery_available, is_active, updated_at, product_images(path, position)",
    )
    .eq("id", id)
    .eq("producer_id", producerId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { product_images, ...product } = data;
  return { ...product, images: [...(product_images ?? [])].sort((a, b) => a.position - b.position).map((i) => i.path) };
}
