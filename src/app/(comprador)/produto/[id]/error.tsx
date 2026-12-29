"use client";

import { ErrorPanel } from "@/features/catalogo/CatalogError";

export default function ProductError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="Não foi possível carregar o produto" error={error} retry={retry} className="pt-10 lg:pt-4" />;
}
