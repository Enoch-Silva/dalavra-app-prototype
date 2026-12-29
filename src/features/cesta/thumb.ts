import { productImageUrl } from "@/lib/env";
import { smallVariant } from "@/lib/images";

/** URL da versão de 400 px de uma foto de produto (aceita o caminho de 1200 px ou já o de 400 px). */
export function productThumbUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const small = /-400\.(webp|jpg)$/.test(path) ? path : smallVariant(path);
  return productImageUrl(small);
}
