import Link from "next/link";
import type { ReactNode } from "react";
import { PriceTag } from "@/components/ui/PriceTag";
import { TruckIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { productImageUrl } from "@/lib/env";
import { smallVariant } from "@/lib/images";
import { AddToCartButton } from "./AddToCartButton";
import { ProductPhoto } from "./ProductPhoto";
import { canDeliver, cartItemOf, type CatalogProduct } from "./types";

type Props = {
  product: CatalogProduct;
  /** Primeira dobra: a foto carrega já, com prioridade. */
  priority?: boolean;
  /**
   * grid: catálogo (01, w01) e «Mais de …» (w02). compact: «Vistos recentemente» (26).
   * featured: o primeiro produto no telemóvel (01), com a fotografia a toda a largura.
   */
  variant?: "grid" | "compact" | "featured";
  /** Altura da foto no web: 200 px no catálogo, 230 px na página do produto. */
  tall?: boolean;
  className?: string;
};

const soldOutTag = "absolute top-2 left-2 inline-flex h-[30px] items-center rounded-[10px] bg-bar px-2.5 text-[11px] font-semibold text-bar-text lg:top-2.5 lg:left-2.5";

/**
 * Cartão de produto (01, w01, w02, 26): fotografia com a etiqueta de preço e o texto por baixo.
 * Componente partilhado: serve em páginas de servidor e dentro de client components.
 * Só o botão + e a foto correm no cliente.
 */
export function ProductCard({ product, priority = false, variant = "grid", tall, className }: Props) {
  const href = `/produto/${product.id}`;
  const soldOut = product.stock <= 0;
  const delivers = !soldOut && canDeliver(product);
  const src = product.imagePath ? productImageUrl(smallVariant(product.imagePath)) : null;

  if (variant === "featured") {
    return (
      <article className={cn("flex flex-col gap-2.5", className)}>
        <div className="relative">
          <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
            <ProductPhoto src={src} alt={product.name} width={400} height={300} priority={priority} className="h-[232px] rounded-[26px]" />
          </Link>
          {soldOut && <span className={cn(soldOutTag, "top-3 left-3")}>Esgotado</span>}
          {delivers && (
            <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-[5px] rounded-[9px] bg-bar px-2.5 text-[11px] font-semibold text-bar-text">
              <TruckIcon size={14} />
              Entrega
            </span>
          )}
          <PriceTag value={product.price} unit={product.unit} size="lg" className="absolute bottom-3.5 left-0" />
        </div>
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div className="min-w-0">
            <h3 className="m-0 text-[18px] leading-[27px] font-semibold">
              <Link href={href} className="text-ink no-underline">
                {product.name}
              </Link>
            </h3>
            <p className="m-0 truncate text-[13px] text-ink3">{[product.producerName, product.municipality].filter(Boolean).join(", ")}</p>
          </div>
          <AddToCartButton item={cartItemOf(product)} className="size-12" />
        </div>
      </article>
    );
  }

  const compact = variant === "compact";
  return (
    <article className={cn("relative flex min-w-0 flex-col gap-2 lg:gap-2.5", className)}>
      <div className="relative">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
          <ProductPhoto
            src={src}
            alt={product.name}
            width={400}
            height={300}
            priority={priority}
            className={cn("rounded-[20px] lg:rounded-[22px]", compact ? "h-[164px]" : "h-[186px]", tall ? "lg:h-[230px]" : "lg:h-[200px]")}
          />
        </Link>
        {soldOut && <span className={soldOutTag}>Esgotado</span>}
        {delivers && !compact && (
          <span
            role="img"
            aria-label="Faz entrega"
            className="absolute top-2 left-2 inline-flex size-8 items-center justify-center rounded-[10px] bg-bar text-[11px] font-semibold text-bar-text lg:top-2.5 lg:left-2.5 lg:h-[30px] lg:w-auto lg:gap-[5px] lg:px-2.5"
          >
            <TruckIcon size={16} className="lg:size-3.5" />
            <span className="hidden lg:inline">Entrega</span>
          </span>
        )}
        <PriceTag value={product.price} unit={product.unit} className="absolute bottom-2.5 left-0 lg:bottom-3" />
      </div>
      <div className="flex min-w-0 items-start gap-2 px-0.5">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="m-0 text-[14px] leading-5 font-semibold lg:text-[15px] lg:leading-[21px]">
            <Link href={href} className="text-ink no-underline hover:text-link">
              {product.name}
            </Link>
          </h3>
          <span className={cn("truncate text-[12px] leading-[17px] lg:leading-[18px]", compact ? "text-ink3" : "text-ink2")}>{product.producerName}</span>
          {!compact && product.municipality && <span className="truncate text-[12px] leading-[17px] text-ink3 lg:leading-[18px]">{product.municipality}</span>}
        </div>
        {/* No telemóvel o + fica sobre a fotografia; no web, ao lado do nome. */}
        <AddToCartButton item={cartItemOf(product)} className="absolute top-2 right-2 lg:static" />
      </div>
    </article>
  );
}

/** Grelha do catálogo: 2 colunas no telemóvel; no web, colunas de 190 px no mínimo. */
export const gridClass = "m-0 grid list-none grid-cols-2 gap-x-3 gap-y-[18px] p-0 lg:gap-x-3.5 lg:gap-y-6";
const columns = { catalog: "lg:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]", wide: "lg:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]" };

type GridProps = {
  products: CatalogProduct[];
  priorityCount?: number;
  /** O primeiro já aparece em destaque no telemóvel: aqui só se mostra no web. */
  skipFirstOnMobile?: boolean;
  /** wide: colunas de 240 px e fotos de 230 px (w02). */
  size?: keyof typeof columns;
  /** Última célula (faixa «Quero vender» no telemóvel). */
  children?: ReactNode;
  className?: string;
};

/** Lista de cartões. As primeiras `priorityCount` fotos carregam com prioridade (primeira dobra). */
export function ProductGrid({ products, priorityCount = 0, skipFirstOnMobile, size = "catalog", children, className }: GridProps) {
  return (
    <ul role="list" className={cn(gridClass, columns[size], className)}>
      {products.map((p, i) => (
        <li key={p.id} className={cn("min-w-0", i === 0 && skipFirstOnMobile && "hidden lg:block")}>
          <ProductCard product={p} priority={i < priorityCount} tall={size === "wide"} />
        </li>
      ))}
      {children}
    </ul>
  );
}
