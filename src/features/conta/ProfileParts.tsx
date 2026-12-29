import { ChevronRight, CircleHelp, Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/Avatar";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";
import { PinIcon } from "@/components/ui/icons";

/** «Comprador» ou «Produtor» por baixo do e-mail (08, w06). */
export function RoleTag({ isProducer, className }: { isProducer: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center self-start rounded-[7px] bg-fill px-[9px] text-[11px] font-semibold", className)}>
      {isProducer ? "Produtor" : "Comprador"}
    </span>
  );
}

/** Topo do 08: quem é (no web está na coluna esquerda, ProfileWebNav). */
export function AccountHeader({ name, email, isProducer, className }: { name: string; email: string | null; isProducer: boolean; className?: string }) {
  return (
    <header className={cn("flex items-center gap-3.5 px-5 pt-6", className)}>
      <Avatar name={name || email} tone="own" size={64} />
      <div className="flex min-w-0 flex-col">
        <h1 className="m-0 text-[22px] leading-7 font-semibold break-words">{name || "Perfil"}</h1>
        {email && <span className="text-[13px] [overflow-wrap:anywhere] text-ink3">{email}</span>}
        <RoleTag isProducer={isProducer} className="mt-1.5" />
      </div>
    </header>
  );
}

/** Aparência: Claro, Escuro ou Auto (08, w06). */
export function AppearanceSection() {
  return (
    <section aria-labelledby="aparencia" className="flex flex-col gap-2.5 px-5 pt-[26px] lg:gap-3 lg:rounded-[26px] lg:bg-surface lg:p-6">
      <h2 id="aparencia" className="m-0 text-[15px] font-semibold lg:text-[20px] lg:leading-[1.22] lg:tracking-[-0.01em]">
        Aparência
      </h2>
      <ThemeSwitcher className="lg:max-w-[420px]" />
      <p className="m-0 text-[12px] text-ink3 lg:text-[13px] lg:leading-[1.55]">
        <span className="lg:hidden">Auto segue o modo do seu telemóvel.</span>
        <span className="hidden lg:inline">Auto segue o modo do seu dispositivo.</span>
      </p>
    </section>
  );
}

/**
 * Faixa verde-escura do 08. Sem perfil de produtor: «Vender no daLavra» → /vender.
 * Com perfil: «Painel do produtor» → /painel (com o nome da quinta por baixo).
 */
export function SellerLink({ producerName, className }: { producerName: string | null; className?: string }) {
  const isProducer = producerName !== null;
  return (
    <Link
      href={isProducer ? "/painel" : "/vender"}
      className={cn(
        "on-dark mx-4 mt-[26px] flex items-center gap-3 rounded-3xl bg-ticket p-5 text-ticket-ink no-underline transition hover:text-ticket-ink hover:brightness-110",
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{isProducer ? "Painel do produtor" : "Vender no daLavra"}</span>
        <span className="block text-[12px] leading-[18px] text-ticket-ink2">
          {isProducer ? producerName : "Ative o perfil de produtor e publique os seus produtos."}
        </span>
      </span>
      <ChevronRight size={22} aria-hidden className="shrink-0" />
    </Link>
  );
}

function Row({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-[58px] items-center gap-3.5 border-b border-line px-1 text-[14px] font-medium text-ink no-underline last:border-0 hover:text-link"
    >
      {icon}
      <span className="flex-1">{children}</span>
      <ChevronRight size={18} aria-hidden className="shrink-0" />
    </Link>
  );
}

/** Lista de ligações do 08: moradas, ajuda, termos. */
export function ProfileLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Mais opções da conta" className={cn("flex flex-col px-5 pt-3.5", className)}>
      <Row href="/perfil/moradas" icon={<PinIcon size={21} />}>
        As minhas moradas
      </Row>
      <Row href="/ajuda" icon={<CircleHelp size={21} strokeWidth={1.8} aria-hidden />}>
        Ajuda
      </Row>
      <Row href="/termos" icon={<Lock size={21} strokeWidth={1.8} aria-hidden />}>
        Termos e privacidade
      </Row>
    </nav>
  );
}
