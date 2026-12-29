"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import type { Tables } from "@/lib/supabase/database.types";
import { MessageBubble } from "./MessageBubble";
import { withDaySeparators, type ChatMessage, type DeliveryMark } from "./messages";
import { ProposalMessage, type ProposalActions } from "./ProposalMessage";
import { ProofLine, SystemMessage } from "./SystemMessage";

type Props = {
  messages: ChatMessage[];
  marks: Record<string, DeliveryMark>;
  userId: string;
  viewer: "buyer" | "producer";
  order: Tables<"orders">;
  proposalActions: ProposalActions;
  proposals: Tables<"delivery_proposals">[];
  /** Avisos no fim da conversa (por exemplo «A aguardar que o produtor confirme»). */
  footer?: ReactNode;
  onOpenImage: (m: ChatMessage) => void;
  onRetry: (id: string) => void;
  className?: string;
};

/** Histórico do chat com separadores de dia, sempre encostado ao fim. */
export function ChatLog({ messages, marks, userId, viewer, order, proposalActions, proposals, footer, onOpenImage, onRetry, className }: Props) {
  const entries = useMemo(() => withDaySeparators(messages), [messages]);
  const byProposal = useMemo(() => new Map(proposals.map((p) => [p.id, p])), [proposals]);
  const { fulfillment } = order;
  // Pagamento já registado: o comprovativo passa a uma linha (designs 19 e w12).
  const paid = order.payment_status === "paid";
  const lastQueued = useMemo(() => messages.findLast((m) => m.local?.state === "queued")?.id ?? null, [messages]);

  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  /** Está no fim da conversa: as mensagens novas puxam a vista para baixo. */
  const stick = useRef(true);
  const last = messages[messages.length - 1];
  const lastIsMineLocal = !!last?.local && last.sender_id === userId;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && (stick.current || lastIsMineLocal)) el.scrollTop = el.scrollHeight;
  }, [last?.id, messages.length, lastIsMineLocal, footer]);

  // Imagens a carregar, teclado a abrir, separador a aparecer: mantém o fim à vista.
  useEffect(() => {
    const el = scroller.current;
    const inner = content.current;
    if (!el || !inner || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={scroller}
      role="log"
      aria-label="Mensagens do pedido"
      tabIndex={0}
      onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
      className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-bg px-4 pt-2.5 pb-1 lg:py-4", className)}
    >
      <div ref={content} className="mt-auto flex flex-col gap-2.5">
        {entries.map((e) => {
          if (e.type === "day") {
            return (
              <div key={e.key} className="self-center text-[12px] font-semibold text-ink3">
                {e.label}
              </div>
            );
          }
          const m = e.message;
          const own = m.sender_id === userId;
          if (m.kind === "system") return <SystemMessage key={e.key} message={m} viewer={viewer} fulfillment={fulfillment} />;
          if (m.kind === "proposal") {
            return (
              <ProposalMessage
                key={e.key}
                message={m}
                proposal={m.proposal_id ? byProposal.get(m.proposal_id) : undefined}
                own={own}
                viewer={viewer}
                order={order}
                actions={proposalActions}
              />
            );
          }
          if (m.kind === "image" && m.is_payment_proof && paid && !m.local) {
            return (
              <ProofLine key={e.key} own={own} time={formatTime(m.created_at)} onOpen={m.image_path ? () => onOpenImage(m) : undefined} />
            );
          }
          return (
            <MessageBubble
              key={e.key}
              message={m}
              own={own}
              mark={marks[m.id]}
              queuedHint={m.id === lastQueued}
              onOpenImage={onOpenImage}
              onRetry={onRetry}
            />
          );
        })}
        {footer}
      </div>
    </div>
  );
}
