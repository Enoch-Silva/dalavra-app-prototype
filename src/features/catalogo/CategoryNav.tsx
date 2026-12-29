import { Wheat } from "lucide-react";
import { GridIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { productImageUrl } from "@/lib/env";
import { FilterLink } from "./CatalogNav";
import { filtersHref, type CatalogFilters } from "./filters";
import type { ReferenceData } from "./types";

type Props = { filters: CatalogFilters; categories: ReferenceData["categories"] };

/** Categorias com fotografia: fila a deslizar no telemóvel (01) e grelha no web (w01). */
export function CategoryNav({ filters, categories }: Props) {
  const list = [
    { slug: null, name: "Todos", image: null },
    ...categories.map((c) => ({ slug: c.slug, name: c.name, image: productImageUrl(c.image_path) })),
  ];
  const frame = "size-[68px] rounded-[22px] lg:h-[120px] lg:w-full lg:rounded-[24px]";
  return (
    <section aria-labelledby="cat-titulo" className="pt-5 lg:pt-11">
      <h2 id="cat-titulo" className="sr-only lg:not-sr-only lg:mb-3.5 lg:text-[22px] lg:leading-[1.22] lg:font-semibold lg:tracking-[-0.01em]">
        Explorar por categoria
      </h2>
      <ul
        role="list"
        className="scrollbar-none m-0 flex list-none gap-3 overflow-x-auto px-5 py-0 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] lg:overflow-visible lg:p-0"
      >
        {list.map((item) => {
          const current = filters.categoria === item.slug;
          return (
            <li key={item.slug ?? "todos"} className="w-[68px] shrink-0 lg:w-auto">
              <FilterLink
                href={filtersHref({ ...filters, categoria: item.slug })}
                current={current}
                className={cn(
                  "flex flex-col items-center gap-[7px] rounded-[22px] text-center text-[12px] leading-[15px] no-underline lg:items-stretch lg:gap-2 lg:rounded-[24px] lg:text-left lg:text-[13px] lg:leading-5",
                  current ? "font-semibold text-ink" : "font-medium text-ink3 hover:text-ink lg:text-ink2",
                )}
              >
                {item.image ? (
                  // Com fotografia, a escolhida leva contorno: só o nome a negrito não chegava para se perceber.
                  // eslint-disable-next-line @next/next/no-img-element -- fotos pequenas em /public/categorias
                  <img src={item.image} alt="" width={160} height={120} decoding="async" className={cn(frame, "object-cover", current && "outline-3 -outline-offset-3 outline-primary")} />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn("flex items-center justify-center", frame, item.slug === null && current ? "bg-bar text-sprout" : "bg-fill text-link", item.slug !== null && current && "outline-3 -outline-offset-3 outline-primary")}
                  >
                    {item.slug === null ? <GridIcon size={26} className="lg:size-[34px]" /> : <Wheat size={26} className="lg:size-[34px]" />}
                  </span>
                )}
                <span className="lg:pl-1">{item.name}</span>
              </FilterLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
