import { preconnect } from "react-dom";

/**
 * <link rel="preconnect"> para o Storage do Supabase, de onde vêm as fotos dos produtos.
 * Vai na parte pré-renderizada: a ligação abre enquanto o catálogo ainda está a chegar.
 */
export function ImageHints() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (url) {
    try {
      preconnect(new URL(url).origin);
    } catch {
      // URL inválida: o arranque já avisa (lib/env.ts).
    }
  }
  return null;
}
