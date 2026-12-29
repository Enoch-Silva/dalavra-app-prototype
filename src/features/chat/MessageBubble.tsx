"use client";

import { AlertCircle, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { ChatImageThumb } from "./ChatImage";
import type { ChatMessage, DeliveryMark } from "./messages";

type Props = {
  message: ChatMessage;
  own: boolean;
  mark?: DeliveryMark;
  /** Mostrar «A enviar quando houver rede» por baixo (só na última da fila). */
  queuedHint?: boolean;
  onOpenImage: (m: ChatMessage) => void;
  onRetry: (id: string) => void;
};

/** Hora e estado no canto do balão: «10:41, visto», «10:41, enviada», «10:52, na fila» (designs 14, 16, 27). */
function Meta({ message, own, mark }: Pick<Props, "message" | "own" | "mark">) {
  const time = formatTime(message.created_at);
  const state = message.local?.state;
  if (state === "queued" || state === "sending") {
    return (
      <span className="inline-flex items-center gap-1">
        <Clock size={13} aria-hidden />
        {time}
        {state === "queued" ? ", na fila" : <span className="sr-only">, a enviar</span>}
      </span>
    );
  }
  const seen = own && mark && (mark === "seen" ? "visto" : "enviada");
  return <span>{seen ? `${time}, ${seen}` : time}</span>;
}

/** Balão de texto ou imagem (raio 22 px, com um canto de 6 px do lado de quem fala). */
export function MessageBubble({ message, own, mark, queuedHint, onOpenImage, onRetry }: Props) {
  const state = message.local?.state;
  const queued = state === "queued";
  const failed = state === "failed";
  const box = cn(
    "rounded-[22px]",
    queued ? "border-2 border-dashed border-ink3 text-ink" : own ? "bg-primary text-on-primary" : "bg-surface text-ink",
    failed && "opacity-70",
  );
  const quiet = cn("text-[11px]", queued ? "text-ink3" : "opacity-85");
  const meta = (
    <span className={cn("shrink-0", quiet)}>
      <Meta message={message} own={own} mark={mark} />
    </span>
  );

  let bubble: ReactNode;
  if (message.kind === "image") {
    const proof = message.is_payment_proof;
    // Comprovativo recebido: «Toque para ampliar» ao lado do nome; a hora desce para a linha de baixo (16, w08).
    const zoomHint = proof && !own;
    bubble = (
      <figure className={cn("m-0 w-fit p-1.5 pb-2", box)}>
        <ChatImageThumb message={message} own={own && !queued} onOpen={() => onOpenImage(message)} />
        <figcaption className="contents">
          {proof && (
            <span className="flex justify-between gap-4 px-1.5 pt-1.5 text-[11px]">
              <span className="font-semibold">Comprovativo</span>
              {zoomHint ? (
                <>
                  <span className="lg:hidden">Toque para ampliar</span>
                  <span className="hidden lg:inline">Clique para ampliar</span>
                </>
              ) : (
                !message.body && meta
              )}
            </span>
          )}
          {(message.body || !proof || zoomHint) && (
            <span className={cn("flex max-w-[190px] items-end gap-4 px-1.5 pt-1 text-[12px]", message.body ? "justify-between" : "justify-end")}>
              {message.body && <span className="min-w-0 break-words">{message.body}</span>}
              {meta}
            </span>
          )}
        </figcaption>
      </figure>
    );
  } else {
    bubble = (
      <div className={cn("px-[15px] pt-3 pb-2", box, own ? "rounded-br-[6px]" : "rounded-bl-[6px]")}>
        <p className="m-0 text-[14px] leading-[21px] break-words whitespace-pre-wrap">{message.body}</p>
        <div className="flex justify-end">{meta}</div>
      </div>
    );
  }

  return (
    <div className={cn("flex max-w-[290px] flex-col gap-1.5", own ? "items-end self-end" : "items-start self-start")}>
      {bubble}
      {queued && queuedHint && <span className="text-[11px] text-ink3">A enviar quando houver rede</span>}
      {failed && (
        <button
          type="button"
          onClick={() => onRetry(message.id)}
          className="inline-flex min-h-11 items-center gap-1 rounded-[14px] px-2 text-[11px] font-medium text-bad-ink hover:bg-bad-bg"
        >
          <AlertCircle size={13} aria-hidden />
          {message.local?.error ? `${message.local.error} ` : "Não foi enviada. "}Tocar para repetir
        </button>
      )}
    </div>
  );
}
