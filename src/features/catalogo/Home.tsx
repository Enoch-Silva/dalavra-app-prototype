import { ButtonLink, Logo } from "@/components/ui";
import { Furrows } from "@/components/ui/icons";
import { CartButton } from "@/components/shell/CartButton";
import { cn } from "@/lib/cn";

// Partes estáticas do início (01, w01).

/** Cabeçalho do telemóvel (01): logótipo e cesta. */
export function MobileHomeHeader() {
  return (
    <header className="flex items-center justify-between px-5 pt-[18px] lg:hidden">
      <Logo />
      <CartButton />
    </header>
  );
}

/** «Tem uma horta ou fazenda?» no telemóvel (01): uma célula da grelha, ou a toda a largura se ficar sozinha. */
export function SellCard({ className }: { className?: string }) {
  return (
    <section className={cn("on-dark relative flex h-full min-w-0 flex-col items-start gap-2.5 overflow-hidden rounded-[20px] bg-ticket px-3.5 pt-[18px] pb-[54px] text-ticket-ink", className)}>
      <Furrows />
      <h2 className="relative m-0 text-[18px] leading-[23px] font-semibold">Tem uma horta ou fazenda?</h2>
      <p className="relative m-0 text-[12px] leading-[18px] text-ticket-ink2">Publique os seus produtos e receba pedidos de quem está perto.</p>
      <ButtonLink href="/vender" variant="sprout" size="sm" block className="relative mt-auto rounded-[14px] px-2.5">
        Quero vender
      </ButtonLink>
    </section>
  );
}

/** A mesma faixa no web (w01), a toda a largura. */
export function SellBanner() {
  return (
    <section className="on-dark relative mt-11 hidden flex-wrap items-center justify-between gap-5 overflow-hidden rounded-[32px] bg-ticket px-9 pt-10 pb-[72px] text-ticket-ink lg:flex">
      <Furrows wide />
      <div className="relative">
        <h2 className="m-0 text-[30px] leading-[1.22] font-semibold tracking-[-0.025em]">Tem uma horta ou fazenda?</h2>
        <p className="m-0 mt-2 text-[15px] text-ticket-ink2">Publique os seus produtos e receba pedidos de quem está perto.</p>
      </div>
      <ButtonLink href="/vender" variant="sprout" size="lg" className="relative px-7">
        Quero vender
      </ButtonLink>
    </section>
  );
}
