"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useMemo, useTransition, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { filtersHref, type CatalogFilters } from "./filters";

type Nav = {
  /** Vai para o início com estes filtros (sem saltar para o topo). */
  apply: (filters: CatalogFilters) => void;
  go: (href: string) => void;
  pending: boolean;
};

const CatalogNavContext = createContext<Nav | null>(null);

export function useCatalogNav(): Nav {
  const nav = use(CatalogNavContext);
  if (!nav) throw new Error("useCatalogNav fora do CatalogNav");
  return nav;
}

/** Mudanças de filtros numa transição: a lista atual fica (mais clara) até chegar a nova. */
export function CatalogNav({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = useCallback((href: string) => startTransition(() => router.push(href, { scroll: false })), [router]);
  const value = useMemo<Nav>(() => ({ go, apply: (f) => go(filtersHref(f)), pending }), [go, pending]);
  return <CatalogNavContext value={value}>{children}</CatalogNavContext>;
}

/** Zona dos resultados: fica translúcida e com aria-busy enquanto os novos chegam. */
export function ResultsRegion({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useCatalogNav();
  return (
    <div aria-busy={pending || undefined} className={cn("transition-opacity", pending && "opacity-60", className)}>
      {children}
    </div>
  );
}

/** Ligação de filtro (categorias): funciona sem JavaScript e, com ele, usa a transição do catálogo. */
export function FilterLink({ href, current, className, children, ...props }: { current: boolean } & Omit<ComponentProps<typeof Link>, "href" | "onClick"> & { href: string }) {
  const { go } = useCatalogNav();
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(href);
  }
  return (
    <Link href={href} scroll={false} prefetch={false} aria-current={current ? "true" : undefined} onClick={onClick} className={className} {...props}>
      {children}
    </Link>
  );
}
