"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { useSession } from "@/features/conta/use-session";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { ThemeToggle } from "@/components/ui/ThemeSwitcher";
import { UserIcon } from "@/components/ui/icons";
import { CartAction } from "./CartButton";
import { BarDivider, WebBar, barButton } from "./WebBar";

const NAV = [
  { href: "/", label: "Produtos", match: (p: string) => p === "/" || p.startsWith("/produto") },
  { href: "/pedidos", label: "Pedidos", match: (p: string) => p.startsWith("/pedidos") },
  { href: "/vender", label: "Vender", match: (p: string) => p.startsWith("/vender") },
];

/** Cabeçalho do comprador no web (≥ 1024 px): logótipo, navegação, cesta e perfil. A pesquisa está no catálogo. */
export function WebHeader() {
  return (
    <WebBar>
      <Logo />
      {/* usePathname suspende nas rotas com parâmetros (Cache Components). */}
      <Suspense fallback={<HeaderNav pathname={null} />}>
        <HeaderNavWithPath />
      </Suspense>
      <div className="flex-1" />
      <ThemeToggle className={barButton} />
      <CartAction />
      <BarDivider />
      <Suspense fallback={<HeaderAccount pathname={null} />}>
        <HeaderAccountWithPath />
      </Suspense>
    </WebBar>
  );
}

function HeaderNavWithPath() {
  return <HeaderNav pathname={usePathname()} />;
}

function HeaderAccountWithPath() {
  return <HeaderAccount pathname={usePathname()} />;
}

function HeaderNav({ pathname }: { pathname: string | null }) {
  const { producer } = useSession();
  const nav = NAV.map((n) => (n.href === "/vender" && producer ? { ...n, href: "/painel", label: "Painel" } : n));
  return (
    <nav aria-label="Principal" className="mx-2 flex shrink-0 self-stretch xl:mx-5 xl:gap-2">
      {nav.map((n) => {
        const active = pathname ? n.match(pathname) : false;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex h-full items-center px-4 text-[14px] no-underline transition-colors",
              active
                ? "font-semibold text-ink after:absolute after:inset-x-4 after:-bottom-px after:h-[3px] after:rounded-t-full after:bg-link"
                : "font-medium text-ink2 hover:text-ink",
            )}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function HeaderAccount({ pathname }: { pathname: string | null }) {
  const { userId, profile, loading } = useSession();
  if (loading) return <span aria-hidden="true" className="size-11 shrink-0 rounded-full bg-fill" />;
  if (userId) {
    return (
      <Link href="/perfil" aria-label={`Perfil de ${profile?.full_name || "utilizador"}`} className="shrink-0 rounded-full no-underline">
        <Avatar name={profile?.full_name} tone="own" size={44} />
      </Link>
    );
  }
  return (
    <Link
      href={pathname ? `/entrar?next=${encodeURIComponent(pathname)}` : "/entrar"}
      className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary pr-5 pl-4 text-[14px] font-semibold text-on-primary no-underline transition hover:brightness-110"
    >
      <UserIcon size={18} strokeWidth={2.2} />
      Entrar
    </Link>
  );
}
