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

/**
 * Hero do web: a fotografia enche o ecrã por baixo do cabeçalho (72 px) e o texto fica à esquerda, por cima.
 * Sai da largura do conteúdo com margens negativas; o BuyerShell corta o excesso (barra de deslocamento).
 * O véu usa `on-sprout`, igual nos dois temas, porque a fotografia também não muda.
 */
export function WebHero() {
  return (
    <section className="on-dark relative -mt-6 mx-[calc(50%-50vw)] hidden h-[calc(100svh-72px)] max-h-[860px] min-h-[520px] overflow-hidden bg-on-sprout text-ticket-ink lg:flex">
      <picture>
        <source media="(min-width: 1024px)" srcSet="/fotos/hero-1280.webp 1280w, /fotos/hero-1920.webp 1920w" sizes="100vw" />
        <img
          src={BLANK}
          alt="Campo de alfaces em filas, ao fim da tarde"
          width={1920}
          height={1190}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 size-full object-cover object-bottom"
        />
      </picture>
      <div aria-hidden className="absolute inset-0 bg-linear-to-r from-on-sprout/90 via-on-sprout/70 via-45% to-on-sprout/10 to-85%" />
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-col items-start justify-center gap-[18px] px-6 py-10">
        <span className="inline-flex items-center gap-[7px] text-[14px] font-medium text-ticket-ink2">
          <PinIcon size={18} />
          Produtores de Luanda e arredores
        </span>
        <h1 className="m-0 max-w-[560px] text-[clamp(36px,5vw,58px)] leading-[1.1] font-semibold tracking-[-0.035em]">Produtos frescos, direto de quem produz</h1>
        <p className="m-0 max-w-[440px] text-[16px] leading-[26px] text-ticket-ink2">
          Compre a hortas e quintas de Viana, Cacuaco e Icolo e Bengo. Paga por Multicaixa Express diretamente ao produtor.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <a href="#catalogo" className={buttonClass("sprout", "lg", false, "px-7")}>
            Ver produtos
          </a>
          <ButtonLink href="/vender" variant="soft" size="lg" className="px-7">
            Quero vender
          </ButtonLink>
        </div>
      </div>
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
