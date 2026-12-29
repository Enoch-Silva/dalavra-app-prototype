"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CircleHelp, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { PinIcon, ReceiptIcon, StoreIcon, UserIcon } from "@/components/ui/icons";
import { RoleTag } from "./ProfileParts";
import { useSession } from "./use-session";
import { signOut } from "./sign-out";

const ITEMS = [
  { href: "/perfil", label: "Os meus dados", icon: UserIcon, match: (p: string) => p === "/perfil" },
  { href: "/pedidos", label: "Os meus pedidos", icon: ReceiptIcon, match: (p: string) => p.startsWith("/pedidos") },
  { href: "/perfil/moradas", label: "As minhas moradas", icon: PinIcon, match: (p: string) => p.startsWith("/perfil/moradas") },
  { href: "/vender", label: "Vender no daLavra", icon: StoreIcon, match: (p: string) => p.startsWith("/vender") },
];

const ITEM = "flex min-h-[46px] items-center gap-3 rounded-[14px] px-3.5 text-[13px] no-underline";

/** Coluna esquerda do w06 (só no web): cartão da conta e menu. */
export function ProfileWebNav() {
  return (
    <Suspense fallback={<Nav pathname={null} />}>
      <NavWithPath />
    </Suspense>
  );
}

function NavWithPath() {
  return <Nav pathname={usePathname()} />;
}

function Nav({ pathname }: { pathname: string | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { profile, email, producer } = useSession();
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    try {
      await signOut(qc);
    } finally {
      // A rota fica escondida (<Activity>) em vez de desmontada: repor o estado.
      setLeaving(false);
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <aside className="hidden w-[280px] shrink-0 flex-col gap-3 lg:flex">
      <section aria-label="Conta" className="flex items-center gap-3 rounded-[26px] bg-surface p-4">
        <Avatar name={profile?.full_name} tone="own" size={52} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[16px] font-semibold">{profile?.full_name || " "}</span>
          <span className="text-[12px] [overflow-wrap:anywhere] text-ink3">{email}</span>
          <RoleTag isProducer={!!producer} className="mt-1 h-[22px] px-2" />
        </div>
      </section>
      <nav aria-label="Conta" className="flex flex-col gap-0.5 rounded-3xl bg-surface p-2">
        {ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = pathname ? match(pathname) : false;
          return (
            <Link
              key={href}
              href={href === "/vender" && producer ? "/painel" : href}
              aria-current={active ? "page" : undefined}
              className={cn(ITEM, active ? "bg-sprout font-semibold text-on-sprout hover:text-on-sprout" : "font-medium text-ink hover:bg-fill hover:text-ink")}
            >
              <Icon size={19} />
              {href === "/vender" && producer ? "Painel do produtor" : label}
            </Link>
          );
        })}
        <Link href="/ajuda" className={cn(ITEM, "font-medium text-ink hover:bg-fill hover:text-ink")}>
          <CircleHelp size={19} aria-hidden />
          Ajuda
        </Link>
        <button type="button" onClick={leave} disabled={leaving} className={cn(ITEM, "text-left font-medium text-bad-ink hover:bg-bad-bg disabled:opacity-60")}>
          <LogOut size={19} aria-hidden />
          Terminar sessão
        </button>
      </nav>
    </aside>
  );
}
