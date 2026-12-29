import "server-only";
import { cacheLife } from "next/cache";
import { createPublicClient } from "@/lib/supabase/server";
import type { Geo } from "./addresses";

/**
 * Províncias e municípios. São iguais para todos e mudam raramente: ficam em cache
 * (sem cookies, cliente anónimo) e não contam para o pedido de cada página.
 */
export async function getGeo(): Promise<Geo> {
  "use cache";
  cacheLife("days");
  const supabase = createPublicClient();
  const [provinces, municipalities] = await Promise.all([
    supabase.from("provinces").select("id, name").order("id"),
    supabase.from("municipalities").select("id, province_id, name").order("name"),
  ]);
  if (provinces.error) throw new Error(`Não foi possível ler as províncias: ${provinces.error.message}`);
  if (municipalities.error) throw new Error(`Não foi possível ler os municípios: ${municipalities.error.message}`);
  return { provinces: provinces.data, municipalities: municipalities.data };
}
