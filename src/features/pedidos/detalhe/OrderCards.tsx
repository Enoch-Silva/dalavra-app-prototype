"use client";

import { Check, Clock, ImageIcon, MessageCircle, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PinIcon, TruckIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatWhen } from "@/lib/dates";
import { formatKz, formatQty } from "@/lib/format";
import { fulfillmentWords } from "@/lib/order-status";
import type { Tables } from "@/lib/supabase/database.types";
import { useMessageImage } from "@/features/chat/ChatImage";
import type { ChatMessage } from "@/features/chat/messages";
import { atText, placeArea } from "./labels";
import type { OrderItem } from "./types";

type Order = Tables<"orders">;

const CARD = "flex flex-col gap-3 rounded-3xl bg-surface px-4 py-[18px] lg:rounded-[26px] lg:p-5";

function Thumb({ item, size }: { item: OrderItem; size: 46 | 48 }) {
  if (!item.thumb) {
    return <span aria-hidden="true" className="shrink-0 rounded-[14px] bg-fill" style={{ width: size, height: size }} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- imagens já comprimidas (400 px), sem otimização
    <img src={item.thumb} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 rounded-[14px] object-cover" style={{ width: size, height: size }} />
  );
}

/**
 * Produtos do pedido (preço fixo: tudo copiado no pedido).
 * full: design 11 · deliver: 22 · images: w08 · plain: w04.
 */
export function OrderItemsCard({ order, items, variant }: { order: Order; items: OrderItem[]; variant: "full" | "deliver" | "images" | "plain" }) {
  const fw = fulfillmentWords(order.fulfillment);
  const delivery = order.fulfillment === "delivery";

  if (variant === "deliver") {
    return (
      <section aria-labelledby={`itens-${order.id}`} className={CARD}>
        <h2 id={`itens-${order.id}`} className="m-0 text-[15px] font-semibold">
          Produtos a entregar
        </h2>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 text-[14px]">
              <Thumb item={i} size={48} />
              <span className="min-w-0 flex-1">
                {i.name}, {formatQty(i.quantity, i.unit)}
              </span>
              <span className="shrink-0 font-semibold">{formatKz(i.line_total)}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (variant === "full") {
    return (
      <section aria-labelledby={`itens-${order.id}`} className={CARD}>
        <h2 id={`itens-${order.id}`} className="m-0 text-[16px] font-semibold">
          Produtos
        </h2>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3">
              <Thumb item={i} size={48} />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">{i.name}</div>
                <div className="text-[12px] text-ink3">
                  {formatQty(i.quantity, i.unit)} × {formatKz(i.unit_price)}
                </div>
              </div>
              <span className="shrink-0 text-[14px] font-semibold">{formatKz(i.line_total)}</span>
            </li>
          ))}
          {delivery && (
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-fill">
                <TruckIcon size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">{fw.place}</div>
                <div className="text-[12px] text-ink3">{placeArea(order.place_text)}</div>
              </div>
              <span className="shrink-0 text-[14px] font-semibold">{formatKz(order.delivery_fee)}</span>
            </li>
          )}
        </ul>
        <div className="flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-[13px] text-ink3">Total</span>
          <span className="text-[26px] leading-[34px] font-bold text-link">{formatKz(order.total)}</span>
        </div>
      </section>
    );
  }

  const images = variant === "images";
  return (
    <section aria-labelledby={`itens-web-${order.id}`} className={cn(CARD, !images && "gap-2.5")}>
      <h2 id={`itens-web-${order.id}`} className="m-0 text-[16px] leading-[1.22] font-semibold">
        Produtos
      </h2>
      <ul className={cn("m-0 flex list-none flex-col p-0", images ? "gap-3" : "gap-2.5")}>
        {items.map((i) => (
          <li key={i.id} className={cn("flex items-center text-[13px]", images ? "gap-3" : "gap-2")}>
            {images && <Thumb item={i} size={46} />}
            <span className="min-w-0 flex-1">
              {i.name}, {formatQty(i.quantity, i.unit)}
            </span>
            <span className={cn("shrink-0", images && "font-bold")}>{formatKz(i.line_total)}</span>
          </li>
        ))}
        {delivery && (
          <li className="flex justify-between gap-2 text-[13px]">
            <span>{fw.place}</span>
            <span className="shrink-0">{formatKz(order.delivery_fee)}</span>
          </li>
        )}
      </ul>
      <div className="flex flex-col gap-2.5 border-t border-line pt-3">
        {images && (
          <div className="flex justify-between gap-2 text-[15px] font-bold">
            <span>Total</span>
            <span>{formatKz(order.total)}</span>
          </div>
        )}
        <p className="m-0 text-[12px] leading-[1.55] text-ink3">
          {images ? fw.place : fw.Noun}: {order.place_text}
        </p>
      </div>
    </section>
  );
}

/** Morada ou local de levantamento (design 11). */
export function PlaceCard({ order }: { order: Order }) {
  const fw = fulfillmentWords(order.fulfillment);
  const delivery = order.fulfillment === "delivery";
  return (
    <div className={cn(CARD, "flex-row")}>
      <PinIcon size={22} className="shrink-0" />
      <div className="min-w-0">
        <div className="text-[12px] text-ink3">{delivery ? `${fw.place}, morada do cliente` : fw.place}</div>
        <div className="text-[14px] leading-5 font-semibold">{order.place_text}</div>
        {order.place_reference && <div className="text-[12px] text-ink3">{delivery ? `Ref.: ${order.place_reference}` : order.place_reference}</div>}
      </div>
    </div>
  );
}

/** Cliente e «Abrir chat do pedido» (design 11; no web o chat está ao lado). */
export function ClientCard({ order, onOpenChat }: { order: Order; onOpenChat: () => void }) {
  return (
    <section aria-labelledby={`cliente-${order.id}`} className={CARD}>
      <div className="flex items-center gap-3">
        <Avatar name={order.buyer_name} size={46} />
        <div className="min-w-0">
          <div className="text-[12px] text-ink3">Cliente</div>
          <h2 id={`cliente-${order.id}`} className="m-0 truncate text-[16px] font-semibold">
            {order.buyer_name}
          </h2>
        </div>
      </div>
      <Button variant="soft" block onClick={onOpenChat} icon={<MessageCircle size={18} aria-hidden />}>
        Abrir chat do pedido
      </Button>
    </section>
  );
}

/** «Comprovativo do cliente · Enviado hoje às 10:41 · Ver» (design 11). */
export function ProofCard({ order, proof, onOpen }: { order: Order; proof: ChatMessage; onOpen: () => void }) {
  const { src } = useMessageImage(proof);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(CARD, "flex-row items-center text-left text-ink")}
    >
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-fill">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada
          <img src={src} alt="" width={48} height={48} className="size-full object-cover" />
        ) : (
          <ImageIcon size={22} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-ink3">Comprovativo do cliente</span>
        <span className="block text-[14px] font-semibold">{atText("Enviado", order.proof_sent_at ?? proof.created_at)}</span>
      </span>
      <span className="flex min-w-11 justify-center text-[13px] font-semibold text-link">Ver</span>
    </button>
  );
}

/** A última imagem marcada como comprovativo. */
export function latestProof(messages: ChatMessage[]): ChatMessage | null {
  return messages.findLast((m) => m.kind === "image" && m.is_payment_proof && !m.local) ?? null;
}

type Step = { title: string; at: string | null; hint?: string; wait?: string; danger?: boolean };

function buyerSteps(o: Order, proposal: "mine" | "theirs" | null): Step[] {
  const fw = fulfillmentWords(o.fulfillment);
  const steps: Step[] = [{ title: "Pedido enviado", at: o.created_at }];
  if (o.payment_timing === "prepaid") {
    // Só interessa até o pagamento ser confirmado (w04 e w11).
    if (!o.paid_at) {
      steps.push({ title: "Comprovativo enviado", at: o.proof_sent_at, hint: "Envie o comprovativo no chat" });
    }
    steps.push({ title: "Pagamento confirmado", at: o.paid_at, wait: "A aguardar o produtor" });
  }
  steps.push({
    title: fw.agreed,
    at: o.confirmed_at,
    hint:
      proposal === "theirs" ? "Proposta à espera da sua resposta" : proposal === "mine" ? "Proposta à espera do produtor" : "O produtor propõe dia e hora",
  });
  steps.push({ title: "Produtos recebidos", at: o.delivered_at, hint: "Confirma quando receber" });
  if (o.status === "cancelled") steps.push({ title: "Cancelado", at: o.cancelled_at, danger: true });
  return steps;
}

/** Cartão «Estado» do comprador no web (w04). */
export function BuyerStatusSteps({ order, proposal }: { order: Order; proposal: "mine" | "theirs" | null }) {
  const steps = buyerSteps(order, proposal);
  const cancelled = order.status === "cancelled";
  // Um passo conta como feito se tiver hora ou se um passo seguinte já estiver feito.
  const done = steps.map((s, i) => !!s.at || steps.slice(i + 1).some((n) => !!n.at && !n.danger));
  const current = cancelled ? -1 : done.findIndex((d) => !d);
  return (
    <section aria-labelledby={`estado-${order.id}`} className={cn(CARD, "gap-3.5")}>
      <h2 id={`estado-${order.id}`} className="m-0 text-[16px] leading-[1.22] font-semibold">
        Estado
      </h2>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {steps.map((s, i) => {
          const isDone = done[i];
          const isCurrent = i === current;
          const sub = isDone ? (s.at ? formatWhen(s.at) : null) : isCurrent ? (s.wait ?? s.hint) : s.hint;
          if (cancelled && !isDone && !s.danger) return null;
          return (
            <li key={s.title} className="flex items-start gap-2.5" aria-current={isCurrent ? "step" : undefined}>
              {s.danger ? (
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-bad-bg text-bad-ink">
                  <X size={14} strokeWidth={2.6} aria-hidden />
                </span>
              ) : isDone ? (
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                  <Check size={14} strokeWidth={3} aria-hidden />
                </span>
              ) : isCurrent ? (
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-warn-bg text-warn-ink">
                  <Clock size={14} strokeWidth={2.4} aria-hidden />
                </span>
              ) : (
                <span aria-hidden="true" className="size-6 shrink-0 rounded-full border-2 border-line" />
              )}
              <span className="flex flex-col">
                <span className="text-[13px] font-semibold">
                  {s.title}
                  <span className="sr-only">{isDone ? " (feito)" : isCurrent ? " (agora)" : ""}</span>
                </span>
                {sub && <span className="text-[12px] text-ink3">{sub}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Topo simples com o total e o estado (entregue e cancelado). */
export function StatusTop({ order, layout }: { order: Order; layout: "mobile" | "web" }) {
  const cancelled = order.status === "cancelled";
  return (
    <section
      aria-label="Estado do pedido"
      className={cn(
        "flex shrink-0 items-start justify-between gap-2 bg-surface",
        layout === "mobile" ? "mx-3.5 mt-0.5 rounded-3xl px-4 py-3.5" : "rounded-[26px] p-5",
      )}
    >
      <div>
        <div className="text-[12px] text-ink3">Total</div>
        <div className={cn("text-[26px] leading-[34px] font-bold", cancelled && "text-ink3 line-through")}>{formatKz(order.total)}</div>
      </div>
      <StatusBadge order={order} />
    </section>
  );
}
