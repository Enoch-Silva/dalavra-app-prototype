"use client";

import { ImageIcon, Plus } from "lucide-react";
import { useId } from "react";
import { PriceTag } from "@/components/ui";
import { cn } from "@/lib/cn";
import { type ProductUnit } from "@/lib/format";

type Props = {
  image: string | null;
  name: string;
  price: number;
  unit: ProductUnit;
  producerName: string;
  municipality: string;
};

/** «Pré-visualização no catálogo» do w10 (só no web). */
export function ProductPreview({ image, name, price, unit, producerName, municipality }: Props) {
  const title = name.trim();
  const headingId = useId();
  return (
    <aside aria-labelledby={headingId} className="hidden min-w-0 flex-[1_1_320px] flex-col gap-3.5 lg:flex">
      <h2 id={headingId} className="m-0 text-[15px] leading-[1.22] font-semibold">
        Pré-visualização no catálogo
      </h2>
      <article className="flex w-full max-w-80 flex-col gap-2.5">
        <div className="relative">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:) ou já comprimida
            <img src={image} alt={title || "Foto principal"} className="block h-[260px] w-full rounded-[22px] object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-[260px] w-full items-center justify-center rounded-[22px] bg-fill text-ink3">
              <ImageIcon size={32} />
            </span>
          )}
          <span className="absolute bottom-3 left-0">
            <PriceTag value={Number.isFinite(price) ? price : 0} unit={unit} />
          </span>
        </div>
        <div className="flex items-start gap-2 px-0.5">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className={cn("text-[15px] leading-[21px] font-semibold", !title && "text-ink3")}>{title || "Nome do produto"}</span>
            <span className="truncate text-[12px] leading-[18px] text-ink2">{producerName}</span>
            <span className="truncate text-[12px] leading-[18px] text-ink3">{municipality}</span>
          </div>
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-[14px] bg-primary text-on-primary">
            <Plus size={20} />
          </span>
        </div>
      </article>
      <p className="m-0 text-[12px] leading-[1.55] text-ink3">
        Fotos com luz natural e fundo simples vendem melhor. O comprador vê o seu nome e município em cada produto.
      </p>
    </aside>
  );
}
