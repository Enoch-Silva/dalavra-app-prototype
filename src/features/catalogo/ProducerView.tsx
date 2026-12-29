import { ChevronLeft, ChevronRight, Store } from "lucide-react";
import Link from "next/link";
import { Avatar, EmptyState, IconLink } from "@/components/ui";
import { PinIcon } from "@/components/ui/icons";
import { plural } from "@/lib/format";
import { FulfillmentCard } from "./FulfillmentCard";
import { ProductGrid } from "./ProductCard";
import { placeText } from "./text";
import type { CatalogProduct, ProducerInfo } from "./types";

/**
 * Página do produtor (por desenhar; destino de «Ver todos» no w02). Feita com as peças do 02/w02:
 * cartão com Avatar, nome, lugar e descrição, «Entrega e pagamento» e a grelha dos produtos ativos.
 */
export function ProducerView({ producer, products }: { producer: ProducerInfo; products: CatalogProduct[] }) {
  const place = placeText(producer.neighborhood, producer.municipality, producer.province);

  return (
    <div className="flex flex-col gap-5 ">
      <div className="px-4 pt-3.5 lg:hidden">
        <IconLink href="/" label="Voltar ao catálogo" variant="soft">
          <ChevronLeft size={20} aria-hidden />
        </IconLink>
      </div>

      <nav aria-label="Caminho" className="hidden flex-wrap items-center gap-1 text-[13px] text-ink3 lg:flex">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-link no-underline">
          Produtos
        </Link>
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page">{producer.name}</span>
      </nav>

      <div className="flex flex-col gap-4 px-5 lg:flex-row lg:flex-wrap lg:items-start lg:gap-6 lg:px-0">
        <section aria-labelledby="produtor-titulo" className="flex min-w-0 flex-col gap-3.5 rounded-[24px] bg-surface p-5 lg:flex-[1_1_420px] lg:rounded-[26px]">
          <div className="flex items-center gap-3.5">
            <Avatar name={producer.name} size={64} />
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="m-0 text-[22px] leading-7 font-semibold tracking-[-0.01em] lg:text-[26px] lg:leading-8">{producer.name}</h1>
              {place && (
                <span className="flex items-center gap-1 text-[13px] text-ink3">
                  <PinIcon size={14} className="shrink-0" />
                  {place}
                </span>
              )}
            </div>
          </div>
          {producer.description && <p className="m-0 text-[14px] leading-[22px] whitespace-pre-line text-ink2 lg:text-[15px] lg:leading-6">{producer.description}</p>}
        </section>

        <FulfillmentCard producer={producer} showTitle className="min-w-0 rounded-[24px] bg-surface p-5 lg:flex-[1_1_380px] lg:rounded-[26px]" />
      </div>

      <section aria-labelledby="produtor-produtos" className="flex flex-col gap-3.5 px-5 pb-6 lg:px-0 lg:pb-0">
        <div className="flex items-baseline gap-2.5">
          <h2 id="produtor-produtos" className="m-0 text-[18px] font-semibold lg:text-[22px]">
            Produtos frescos
          </h2>
          <span className="text-[13px] text-ink3">{plural(products.length, "produto", "produtos")}</span>
        </div>
        {products.length > 0 ? (
          <ProductGrid products={products} priorityCount={2} />
        ) : (
          <EmptyState icon={<Store size={26} />} title="Ainda não há produtos à venda" />
        )}
      </section>
    </div>
  );
}
