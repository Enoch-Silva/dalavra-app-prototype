"use client";

import { ImageIcon, ImageOff } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { useChatImageUrl } from "./chat-images";
import type { ChatMessage } from "./messages";

/** Fonte da imagem: o ficheiro local (ainda na fila) ou a URL assinada do Storage. */
export function useMessageImage(message: ChatMessage | null) {
  const localUrl = message?.local?.imageUrl ?? null;
  const signed = useChatImageUrl(!localUrl && message?.kind === "image" ? message.image_path : null);
  return { src: localUrl ?? signed.url, error: signed.error };
}

/** A limpeza dos 30 dias (Fase 11) põe image_path a null. */
export const isDeletedImage = (m: ChatMessage) => m.kind === "image" && !m.image_path && !m.local?.imageUrl;

type ThumbProps = {
  message: ChatMessage;
  own: boolean;
  onOpen: () => void;
};

/** Imagem dentro do balão: 150 × 132 se for minha, 170 × 126 (190 × 130 no web) se for da outra parte (14, 16, w04, w08). */
export function ChatImageThumb({ message, own, onOpen }: ThumbProps) {
  const { src, error } = useMessageImage(message);
  const proof = message.is_payment_proof;
  const box = cn(
    "relative flex shrink-0 flex-col items-center justify-center gap-2.5 overflow-hidden rounded-2xl text-ink3",
    own ? "h-[132px] w-[150px] bg-surface" : "h-[126px] w-[170px] bg-bg lg:h-[130px] lg:w-[190px]",
  );

  if (isDeletedImage(message)) {
    return (
      <div className={box}>
        <ImageOff size={30} strokeWidth={1.6} aria-hidden />
        <span className="text-[11px]">Imagem apagada</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={proof ? "Ampliar comprovativo de pagamento" : "Ampliar imagem"}
      className={cn(box, "cursor-zoom-in")}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada, sem otimização de imagens
        <img src={src} alt="" decoding="async" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <ImageIcon size={30} strokeWidth={1.6} aria-hidden className={cn(!error && "animate-pulse")} />
          <span className="text-[11px]">{error ? "Não foi possível abrir" : "A carregar…"}</span>
        </>
      )}
    </button>
  );
}

/** Ampliar imagem (secção 9: ecrã por desenhar). Diálogo com a imagem inteira e a legenda. */
export function ImageViewer({ message, onClose }: { message: ChatMessage | null; onClose: () => void }) {
  const { src, error } = useMessageImage(message);
  const proof = message?.is_payment_proof;
  return (
    <BottomSheet open={!!message} onClose={onClose} title={proof ? "Comprovativo de pagamento" : "Imagem"} size="lg">
      {message && (
        <figure className="m-0 flex flex-col gap-2">
          <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-[18px] bg-fill">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada, sem otimização de imagens
              <img
                src={src}
                alt={proof ? "Comprovativo de pagamento" : message.body || "Imagem enviada no chat"}
                decoding="async"
                className="max-h-[70dvh] w-full object-contain"
              />
            ) : (
              <span className="text-[13px] text-ink3">{error ? "Não foi possível abrir a imagem." : "A carregar…"}</span>
            )}
          </div>
          <figcaption className="flex justify-between gap-3 text-[12px] text-ink3">
            <span>{message.body}</span>
            <span>{formatTime(message.created_at)}</span>
          </figcaption>
        </figure>
      )}
    </BottomSheet>
  );
}
