"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useCartCount } from "@/features/cesta/store";
import { BasketIcon, BoxIcon, GridIcon, HomeIcon, ReceiptIcon, UserIcon } from "@/components/ui/icons";

type Item = { href: string; label: string; icon: ReactNode; match: (p: string) => boolean; badge?: "cart" };

const BUYER: Item[] = [
  { href: "/", label: "Início", icon: <HomeIcon size={21} />, match: (p) => p === "/" },
  { href: "/cesta", label: "Cesta", icon: <BasketIcon size={21} />, match: (p) => p === "/cesta", badge: "cart" },
  { href: "/pedidos", label: "Pedidos", icon: <ReceiptIcon size={21} />, match: (p) => p === "/pedidos" },
  { href: "/perfil", label: "Perfil", icon: <UserIcon size={21} />, match: (p) => p === "/perfil" },
];

const PRODUCER: Item[] = [
  { href: "/painel", label: "Painel", icon: <GridIcon size={21} />, match: (p) => p === "/painel" },
  { href: "/painel/produtos", label: "Produtos", icon: <BoxIcon size={21} />, match: (p) => p === "/painel/produtos" },
  { href: "/painel/pedidos", label: "Pedidos", icon: <ReceiptIcon size={21} />, match: (p) => p === "/painel/pedidos" },
  { href: "/perfil", label: "Perfil", icon: <UserIcon size={21} />, match: (p) => p === "/perfil" },
];

/** Ecrãs de topo com navegação inferior no telemóvel. Os de detalhe não a mostram. */
const SHOWN = new Set(["/", "/cesta", "/pedidos", "/perfil", "/painel", "/painel/produtos", "/painel/pedidos"]);

/**
 * Com Cache Components, usePathname suspende nas rotas com parâmetros por conhecer
 * (/produto/[id], /pedidos/[ref]…). Nessas rotas a barra não aparece, por isso o fallback é vazio.
 */
export function BottomNav(props: { mode: "buyer" | "producer" }) {
  return (
    <Suspense fallback={null}>
      <BottomNavInner {...props} />
    </Suspense>
  );
}

function BottomNavInner({ mode }: { mode: "buyer" | "producer" }) {
  const pathname = usePathname();
  const count = useCartCount();
  if (!SHOWN.has(pathname)) return null;
  const items = mode === "producer" ? PRODUCER : BUYER;
  return (
    <>
      {/* Reserva o espaço da barra para o conteúdo não ficar por baixo. */}
      <div aria-hidden="true" className="h-[calc(100px+env(safe-area-inset-bottom))] shrink-0 lg:hidden" />
      <nav
        aria-label={mode === "producer" ? "Navegação do produtor" : "Navegação principal"}
        className="on-dark fixed inset-x-3.5 bottom-[max(14px,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-[600px] grid-cols-4 gap-1 rounded-[26px] bg-bar p-[7px] lg:hidden"
      >
        {items.map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] no-underline transition-colors",
                active ? "bg-sprout font-semibold text-on-sprout" : "font-medium text-bar-ink hover:text-bar-text",
              )}
            >
              {item.icon}
              {item.label}
              {item.badge === "cart" && count > 0 && (
                <span
                  className={cn(
                    "absolute top-[5px] right-[18px] flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] font-bold",
                    active ? "bg-on-sprout text-sprout" : "bg-sprout text-on-sprout",
                  )}
                >
                  {count}
                  <span className="sr-only"> {count === 1 ? "artigo" : "artigos"}</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
