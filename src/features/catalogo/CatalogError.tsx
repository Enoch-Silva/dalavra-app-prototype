"use client";

import { RotateCw } from "lucide-react";
import { catchError, type ErrorInfo } from "next/error";
import { useEffect } from "react";
import { Button, EmptyState } from "@/components/ui";
import { cn } from "@/lib/cn";

type PanelProps = { title: string; error: unknown; retry: () => void; className?: string };

/** Erro ao carregar (por desenhar): EmptyState com «Tentar outra vez». Também usado nos error.tsx. */
export function ErrorPanel({ title, error, retry, className }: PanelProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className={cn("px-5 pt-6 lg:px-0", className)}>
      <EmptyState
        icon={<RotateCw size={26} />}
        title={title}
        action={
          <Button onClick={() => retry()} icon={<RotateCw size={18} aria-hidden />}>
            Tentar outra vez
          </Button>
        }
      >
        Verifique a ligação e tente outra vez.
      </EmptyState>
    </div>
  );
}

function CatalogErrorFallback(_props: object, { error, retry }: ErrorInfo) {
  return <ErrorPanel title="Não foi possível carregar os produtos" error={error} retry={retry} />;
}

/**
 * Fronteira de erro do catálogo. O início não tem segmento próprio: um error.tsx em (comprador)/
 * apanharia também as páginas da cesta, dos pedidos e do perfil.
 */
export const CatalogErrorBoundary = catchError(CatalogErrorFallback);
