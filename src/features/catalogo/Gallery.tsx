"use client";

import { useState, type UIEvent } from "react";
import { cn } from "@/lib/cn";
import { productImageUrl } from "@/lib/env";
import { smallVariant } from "@/lib/images";
import { ProductPhoto } from "./ProductPhoto";

type Props = { images: string[]; name: string };

/**
 * Galeria do detalhe. Telemóvel (02): fotos de 1200 px a toda a largura, a deslizar.
 * Web (w02): a foto escolhida em grande e as miniaturas (400 px) por baixo.
 * As mesmas <img> servem os dois tamanhos (nenhuma foto é descarregada duas vezes).
 */
export function Gallery({ images, name }: Props) {
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(0);
  const alt = (i: number) => (i === 0 ? name : `${name}, foto ${i + 1}`);

  function onScroll(e: UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    if (el.clientWidth > 0) setVisible(Math.round(el.scrollLeft / el.clientWidth));
  }

  if (images.length === 0) {
    return <ProductPhoto src={null} alt={name} width={1200} height={900} className="h-[420px] lg:h-[520px] lg:rounded-[32px]" />;
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="relative">
        <div
          onScroll={onScroll}
          className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto lg:block lg:overflow-visible"
          tabIndex={images.length > 1 ? 0 : undefined}
          role={images.length > 1 ? "region" : undefined}
          aria-label={images.length > 1 ? `Fotos de ${name}` : undefined}
        >
          {images.map((path, i) => (
            <div key={path} className={cn("w-full shrink-0 snap-center", i !== selected && "lg:hidden")}>
              <ProductPhoto
                src={productImageUrl(path)}
                alt={alt(i)}
                width={1200}
                height={900}
                priority={i === 0}
                className="h-[420px] lg:h-[520px] lg:rounded-[32px]"
              />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-11 flex justify-center gap-1.5 lg:hidden">
            {images.map((path, i) => (
              <span key={path} className={cn("size-2 rounded-full bg-bar/60", i === visible && "w-4 bg-sprout")} />
            ))}
          </div>
        )}
      </div>

      {images.length > 1 && (
        <div className="hidden gap-2.5 lg:flex">
          {images.map((path, i) => (
            <button
              key={path}
              type="button"
              aria-label={`Foto ${i + 1}`}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
              className={cn("size-[84px] overflow-hidden rounded-[20px] p-0", i === selected && "ring-3 ring-primary")}
            >
              <ProductPhoto src={productImageUrl(smallVariant(path))} alt="" width={84} height={84} className="h-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
