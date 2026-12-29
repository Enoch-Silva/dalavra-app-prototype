import { ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar, IconLink, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatKz, formatQty, UNIT_LABEL } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { BuyBox } from "./BuyBox";
import { DEFAULT_FILTERS, filtersHref } from "./filters";
import { FulfillmentCard } from "./FulfillmentCard";
import { Gallery } from "./Gallery";
import { ProductGrid } from "./ProductCard";
import { getProducerProducts } from "./queries";
import { ProductGridSkeleton } from "./Skeletons";
import { feeText, ofProducer, placeText } from "./text";
import { catalogProductOf, type ProductDetail } from "./types";

const crumb = "inline-flex min-h-11 items-center font-semibold text-link no-underline";

/** «Mais da <produtor>» (w02) com «Ver todos» → página do produtor. Chega em separado (streaming). */
async function MoreFromProducer({ product }: { product: ProductDetail }) {
  const others = await getProducerProducts(product.producer.id, product.id, 4);
  if (others.length === 0) return null;
  return (
    <section aria-labelledby="mais-produtor" className="flex flex-col gap-3 px-5 pt-7 lg:gap-4 lg:px-0 lg:pt-9">
      <div className="flex items-center justify-between gap-3">
        <h2 id="mais-produtor" className="m-0 text-[18px] leading-[1.22] font-semibold lg:text-[24px] lg:tracking-[-0.01em]">
          Mais {ofProducer(product.producer.name)}
        </h2>
        <Link
          href={`/produtor/${product.producer.id}`}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 text-[14px] font-semibold text-link no-underline"
        >
          Ver todos
          <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
      <ProductGrid products={others} size="wide" />
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <li className="flex min-h-[68px] min-w-0 flex-col justify-center gap-px rounded-[18px] bg-surface px-3 py-2.5 lg:min-h-[72px] lg:gap-0 lg:rounded-[20px] lg:px-4">
      <span className="text-[15px] font-semibold whitespace-nowrap lg:text-[17px]">{value}</span>
      <span className="text-[12px] text-ink3"> {label}</span>
    </li>
  );
}

/** Detalhe do produto (02, w02). */
export function ProductDetailView({ product }: { product: ProductDetail }) {
  const { producer } = product;
  const card = catalogProductOf(product);
  const soldOut = product.stock <= 0;
  const delivers = producer.deliveryEnabled && product.deliveryAvailable;
  const place = placeText(producer.municipality, producer.province);
  const whatsapp = whatsappLink(producer.whatsappPhone, `Olá, vi o seu produto «${product.name}» no daLavra.`);

  return (
    <div className="flex flex-col">
      <nav aria-label="Caminho" className="hidden flex-wrap items-center gap-1.5 pb-3 text-[13px] text-ink3 lg:flex">
        <Link href="/" className={crumb}>
          Produtos
        </Link>
        {product.category && (
          <>
            <ChevronRight size={14} aria-hidden />
            <Link href={filtersHref({ ...DEFAULT_FILTERS, categoria: product.category.slug })} className={crumb}>
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="lg:flex lg:items-start lg:gap-10">
        <div className="relative min-w-0 lg:flex-[1_1_520px]">
          <Gallery images={product.images} name={product.name} />
          <IconLink href="/" label="Voltar ao catálogo" variant="surface" className="absolute top-4 left-4 lg:hidden">
            <ChevronLeft size={20} aria-hidden />
          </IconLink>
        </div>

        <div className="relative -mt-[30px] flex min-w-0 flex-col gap-4 rounded-t-[30px] bg-bg px-5 pt-6 lg:mt-0 lg:flex-[1_1_420px] lg:gap-[18px] lg:rounded-none lg:p-0">
          <div className={cn("gap-2", soldOut ? "flex" : "hidden lg:flex")}>
            {product.category && (
              <span className="hidden h-[30px] items-center rounded-[10px] bg-fill px-3 text-[12px] font-semibold lg:inline-flex">{product.category.name}</span>
            )}
            <span
              className={cn(
                "inline-flex h-[26px] items-center self-center rounded-lg px-2.5 text-[12px] font-semibold",
                soldOut ? "bg-fill text-ink2" : "bg-ok-bg text-ok-ink",
              )}
            >
              {soldOut ? "Esgotado" : "Disponível"}
            </span>
          </div>
          <div className="lg:-mt-1 lg:-mb-2">
            <h1 className="m-0 text-[29px] leading-[35px] font-semibold tracking-[-0.02em] lg:text-[clamp(32px,4vw,46px)] lg:leading-[1.15] lg:tracking-[-0.03em]">
              {product.name}
            </h1>
            <p className="m-0 mt-0.5 text-[13px] text-ink3 lg:hidden">
              {product.category ? `${product.category.name} ${ofProducer(producer.name)}` : producer.name}
            </p>
          </div>
          <p className="m-0 flex items-baseline gap-1.5 lg:gap-2">
            <span className="text-[34px] leading-10 font-bold tracking-[-0.02em] text-link lg:text-[40px] lg:leading-[1.5]">{formatKz(product.price)}</span>
            <span className="text-[14px] text-ink3 lg:text-[15px]">por {UNIT_LABEL[product.unit]}</span>
          </p>

          {(!soldOut || delivers || producer.pickupEnabled) && (
            <ul role="list" className="m-0 grid list-none auto-cols-fr grid-flow-col gap-2 p-0">
              {!soldOut && <Stat value={formatQty(product.stock, product.unit)} label={product.stock === 1 ? "disponível" : "disponíveis"} />}
              {delivers && <Stat value={feeText(producer.deliveryFee)} label="entrega" />}
              {producer.pickupEnabled && <Stat value="Grátis" label="levantar" />}
            </ul>
          )}

          {product.description && <p className="m-0 text-[14px] leading-[23px] whitespace-pre-line text-ink2 lg:text-[15px] lg:leading-[25px]">{product.description}</p>}

          <BuyBox product={card} />

          <section aria-labelledby="produtor-nome" className="flex items-center gap-3 border-y border-line py-3.5 lg:flex-wrap lg:py-4">
            <Avatar name={producer.name} size={46} />
            <div className="min-w-0 flex-1 lg:flex-[1_1_160px]">
              <span className="hidden text-[12px] text-ink3 lg:block">Vendido por</span>
              <h2 id="produtor-nome" className="m-0 text-[14px] font-semibold lg:text-[15px]">
                <Link href={`/produtor/${producer.id}`} className="text-ink no-underline hover:text-link">
                  {producer.name}
                </Link>
              </h2>
              {place && <span className="block text-[12px] text-ink3">{place}</span>}
            </div>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-fill px-3.5 text-[13px] font-semibold text-ink no-underline hover:brightness-95 lg:min-h-[46px] lg:gap-2 lg:rounded-[15px] lg:px-4"
            >
              <MessageCircle size={18} aria-hidden />
              <span>
                <span className="sr-only lg:hidden">Falar no </span>
                <span className="hidden lg:inline">Dúvidas? </span>WhatsApp
              </span>
            </a>
          </section>

          <FulfillmentCard producer={producer} productDeliverable={product.deliveryAvailable} />
        </div>
      </div>

      <Suspense
        fallback={
          <div className="px-5 pt-7 lg:px-0 lg:pt-9">
            <Skeleton className="mb-4 h-7 w-64" />
            <ProductGridSkeleton count={4} size="wide" />
          </div>
        }
      >
        <MoreFromProducer product={product} />
      </Suspense>

      {/* Espaço para a barra fixa do telemóvel. */}
      <div aria-hidden="true" className="h-[calc(110px+env(safe-area-inset-bottom))] shrink-0 lg:hidden" />
    </div>
  );
}
