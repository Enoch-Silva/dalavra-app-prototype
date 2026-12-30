"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/client";
import { useSession } from "@/features/conta/use-session";
import { ButtonLink } from "@/components/ui/Button";
import { BasketIcon, BoxIcon, GridIcon, ReceiptIcon, UserIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeSwitcher";
import { BarDivider, WebBar, barAction, barButton } from "./WebBar";

export const dashboardKey = ["producer-dashboard"] as const;

/** Indicadores do produtor (view producer_dashboard). Partilhado com o painel. */
export function useProducerDashboard() {
  return useQuery({
    queryKey: dashboardKey,
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase.from("producer_dashboard").select("*").maybeSingle();
      if (error) throw error;
      return {
        to_confirm: Number(data?.to_confirm ?? 0),
        receivable: Number(data?.receivable ?? 0),
        paid_7d: Number(data?.paid_7d ?? 0),
      };
    },
  });
}

/** Pedidos em curso (plano, secção 9): o número ao lado de «Pedidos» no menu. */
function useOrdersInProgress() {
  const { userId } = useSession();
  return useQuery({
    // Debaixo de dashboardKey: invalida-se sempre que os indicadores mudam.
    queryKey: [...dashboardKey, "in-progress"],
    enabled: !!userId,
    queryFn: async () => {
      const { count, error } = await createClient()
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("producer_id", userId!)
        .in("status", ["pending", "confirmed"])
        .eq("payment_status", "unpaid");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function ProducerHeader() {
  const { producer, profile } = useSession();
  const name = producer?.name ?? profile?.full_name ?? "";
  return (
    <WebBar>
      <Logo href="/painel" label="daLavra, painel do produtor" />
      <span className="ml-1 inline-flex h-7 items-center rounded-[9px] bg-fill px-2.5 text-[12px] font-semibold">Produtor</span>
      <div className="flex-1" />
      <ThemeToggle className={barButton} />
      <Link href="/" className={barAction}>
        <BasketIcon size={21} />
        Modo comprador
      </Link>
      <BarDivider />
      <Link href="/vender" aria-label={`Perfil de ${name || "produtor"}`} className="shrink-0 rounded-full no-underline">
        <Avatar name={name} tone="own" size={44} />
      </Link>
    </WebBar>
  );
}

const ITEMS = [
  { href: "/painel", label: "Painel", icon: GridIcon, match: (p: string) => p === "/painel" },
  { href: "/painel/pedidos", label: "Pedidos", icon: ReceiptIcon, match: (p: string) => p.startsWith("/painel/pedidos"), badge: true },
  { href: "/painel/produtos", label: "Produtos", icon: BoxIcon, match: (p: string) => p.startsWith("/painel/produtos") },
  { href: "/vender", label: "Perfil", icon: UserIcon, match: (p: string) => p.startsWith("/vender") },
];

/** Menu lateral do produtor no web (w07). */
export function ProducerSidebar() {
  return (
    <Suspense fallback={<Sidebar pathname={null} />}>
      <SidebarWithPath />
    </Suspense>
  );
}

function SidebarWithPath() {
  return <Sidebar pathname={usePathname()} />;
}

function Sidebar({ pathname }: { pathname: string | null }) {
  const { data: inProgress = 0 } = useOrdersInProgress();
  return (
    <aside className="hidden w-[210px] shrink-0 flex-col gap-2.5 lg:flex">
      <nav aria-label="Produtor" className="on-dark flex flex-col gap-1 rounded-[24px] bg-bar p-2">
        {ITEMS.map(({ href, label, icon: Icon, match, badge }) => {
          const active = pathname ? match(pathname) : false;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center gap-2.5 rounded-2xl px-3.5 text-[14px] no-underline transition-colors",
                active ? "bg-sprout font-semibold text-on-sprout" : "font-medium text-bar-ink hover:text-bar-text",
              )}
            >
              <Icon size={20} />
              {label}
              {badge && inProgress > 0 && (
                <span
                  className={cn(
                    "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold",
                    active ? "bg-on-sprout text-sprout" : "bg-sprout text-on-sprout",
                  )}
                >
                  {inProgress}
                  <span className="sr-only"> em curso</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <ButtonLink href="/painel/produtos/novo" icon={<Plus size={18} aria-hidden />} className="min-h-[52px]">
        Publicar produto
      </ButtonLink>
    </aside>
  );
}
