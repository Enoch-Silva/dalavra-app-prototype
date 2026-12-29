import { ButtonLink, Logo, buttonClass } from "@/components/ui";
import { Furrows, PinIcon } from "@/components/ui/icons";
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

// 1×1 transparente: no telemóvel o <picture> não descarrega a foto do hero (só existe no web).
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Topo do web (w01): título grande e a fotografia, sem cartão. */
export function WebHero() {
  return (
    <section className="hidden gap-9 lg:flex">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col items-start justify-center gap-[18px] py-3">
        <span className="inline-flex items-center gap-[7px] text-[14px] font-medium text-ink2">
          <PinIcon size={18} />
          Produtores de Luanda e arredores
        </span>
        <h1 className="m-0 text-[clamp(36px,5vw,58px)] leading-[1.1] font-semibold tracking-[-0.035em]">Produtos frescos, direto de quem produz</h1>
        <p className="m-0 max-w-[440px] text-[16px] leading-[26px] text-ink2">
          Compre a hortas e quintas de Viana, Cacuaco e Icolo e Bengo. Paga por Multicaixa Express diretamente ao produtor.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <a href="#catalogo" className={buttonClass("primary", "lg", false, "px-7")}>
            Ver produtos
          </a>
          <ButtonLink href="/vender" variant="soft" size="lg" className="px-7">
            Quero vender
          </ButtonLink>
        </div>
      </div>
      <picture className="block min-w-0 flex-[1_1_520px]">
        <source media="(min-width: 1024px)" srcSet="/campo-hero.jpg" />
        <img
          src={BLANK}
          alt="Horta com couves e brócolos ao fim da tarde"
          width={636}
          height={440}
          fetchPriority="high"
          decoding="async"
          className="block h-[440px] w-full rounded-[32px] object-cover"
        />
      </picture>
    </section>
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
