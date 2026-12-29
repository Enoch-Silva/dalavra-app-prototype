"use client";

import { ErrorPanel } from "@/features/catalogo/CatalogError";

export default function ProducerError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="Não foi possível carregar o produtor" error={error} retry={retry} className="pt-10 lg:pt-4" />;
}
