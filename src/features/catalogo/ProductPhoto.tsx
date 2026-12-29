"use client";

import { ImageIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

type Props = {
  /** URL já resolvida (productImageUrl). null = produto sem foto. */
  src: string | null;
  alt: string;
  width: number;
  height: number;
  /** Primeira dobra: carrega já e com prioridade. As outras esperam (lazy). */
  priority?: boolean;
  className?: string;
};

/**
 * Foto de produto com dimensões fixas. Se não carregar (sem rede e fora da cache),
 * mostra «Foto não guardada» (ecrã 26) em vez do ícone de imagem partida.
 */
export function ProductPhoto({ src, alt, width, height, priority, className }: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={cn("flex flex-col items-center justify-center gap-2 bg-fill text-[12px] text-ink3", className)}
      >
        <ImageIcon size={28} strokeWidth={1.6} aria-hidden />
        {src && <span aria-hidden="true">Foto não guardada</span>}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- imagens já comprimidas no telemóvel (400/1200 px), sem otimizador
    <img
      // Se a imagem falhou antes da hidratação, o onError já passou: confirma ao montar.
      // currentSrc vazio = imagem lazy que ainda nem foi pedida (não é erro).
      ref={(img) => {
        if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) setFailed(true);
      }}
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("block w-full object-cover", className)}
    />
  );
}
