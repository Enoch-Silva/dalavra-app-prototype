"use client";

import Link from "next/link";
import { MessageCircle, Paperclip, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { Button, ButtonLink, StatusBadge } from "@/components/ui";
import { StoreIcon, TruckIcon } from "@/components/ui/icons";
import { pickupPlace } from "@/features/cesta/texts";
import { productThumbUrl } from "@/features/cesta/thumb";
import { cn } from "@/lib/cn";
import { formatFullDate, formatListDay, formatShortDate, luandaDate } from "@/lib/dates";
import { formatKz, plural } from "@/lib/format";
import { orderStatusKey } from "@/lib/order-status";
import type { BuyerOrder } from "./queries";

type Props = {
  order: BuyerOrder;
  /** Pedido aberto na coluna da direita (web). */
  selected?: boolean;
  onRepeat?: (order: BuyerOrder) => void;
  repeating?: boolean;
};

/**
 * Cartão de um pedido na lista do comprador.
 * Telemóvel (05): fotos, resumo, «Abrir chat» ou «Repetir pedido». Web (w04, coluna esquerda): compacto, marcado se aberto.
 */
export function OrderCard({ order, selected = false, onRepeat, repeating }: Props) {
  const key = orderStatusKey(order);
  const cancelled = key === "cancelled";
  const closed = cancelled || key === "delivered";
  const proofSent = !!order.proof_sent_at && order.payment_status === "unpaid" && !cancelled;
  const href = `/pedidos/${encodeURIComponent(order.ref)}`;
  const unreadText = order.unread === 1 ? "1 mensagem nova" : `${order.unread} mensagens novas`;

  const hint = proofSent
    ? { icon: <Paperclip size={14} aria-hidden />, text: "Comprovativo enviado" }
    : order.proposalWaiting
      ? { icon: order.fulfillment === "delivery" ? <TruckIcon size={14} /> : <StoreIcon size={14} />, text: order.fulfillment === "delivery" ? "Nova proposta de entrega" : "Nova proposta de levantamento" }
      : null;

  return (
    <article
      className={cn(
        "relative flex flex-col gap-3 rounded-3xl bg-surface px-4 pt-3.5 pb-4 lg:gap-1.5 lg:rounded-[20px] lg:py-3.5",
        selected && "lg:shadow-[inset_0_0_0_2px_var(--primary)]",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[12px] text-ink3">
        <span className="lg:hidden">
          {order.ref}, {formatFullDate(luandaDate(order.created_at))}
        </span>
        <span className="hidden lg:inline">
          {order.ref}, {formatListDay(order.created_at)}
        </span>
        <StatusBadge order={order} className="text-[11px]" />
      </div>

      <div className="flex items-center gap-3 lg:items-start lg:gap-2">
        <Thumbs order={order} faded={cancelled} />
        <div className="flex min-w-0 flex-1 flex-col lg:gap-1.5">
          <h2 className="m-0 text-[14px] leading-[19px] font-semibold">
            <Link
              href={href}
              aria-current={selected ? "true" : undefined}
              className="text-ink no-underline after:absolute after:inset-0 after:rounded-3xl after:content-[''] hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring lg:after:rounded-[20px]"
            >
              {order.producer_name}
            </Link>
          </h2>
          {hint ? (
            <Hint icon={hint.icon}>{hint.text}</Hint>
          ) : (
            <span className="text-[12px] text-ink3 lg:hidden">
              {key === "delivered" && order.delivered_at
                ? `Recebido a ${formatShortDate(luandaDate(order.delivered_at))}`
                : plural(order.items.length, "produto", "produtos")}
            </span>
          )}
          {order.unread > 0 && (
            <Hint icon={<MessageCircle size={14} aria-hidden />} className="hidden lg:flex">
              {unreadText}
            </Hint>
          )}
          {!hint && !order.unread && !closed && order.fulfillment === "pickup" && (
            <Hint icon={<StoreIcon size={14} />} className="hidden lg:flex">
              Levantar {pickupPlace(order.producer_name)}
            </Hint>
          )}
        </div>
        <span className={cn("text-[16px] font-bold whitespace-nowrap lg:text-[14px] lg:leading-[19px] lg:font-semibold", cancelled && "text-ink3 line-through")}>
          {formatKz(order.total)}
        </span>
      </div>

      {!closed && (
        <ButtonLink
          href={href}
          variant={order.unread > 0 ? "primary" : "soft"}
          aria-label={order.unread > 0 ? `Abrir chat, ${unreadText}` : undefined}
          icon={<MessageCircle size={18} aria-hidden />}
          className="relative z-10 lg:hidden"
        >
          Abrir chat
          {order.unread > 0 && (
            <span aria-hidden="true" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sprout px-1.5 text-[11px] text-on-sprout">
              {order.unread}
            </span>
          )}
        </ButtonLink>
      )}

      {closed && onRepeat && (
        <Button variant="soft" block loading={repeating} icon={<RotateCcw size={18} aria-hidden />} onClick={() => onRepeat(order)} className="relative z-10 lg:mt-1 lg:min-h-11 lg:text-[13px]">
          Repetir pedido
        </Button>
      )}
    </article>
  );
}

function Hint({ icon, className, children }: { icon: ReactNode; className?: string; children: ReactNode }) {
  return (
    <span className={cn("flex items-center gap-1.5 text-[12px] font-semibold text-link [&>svg]:shrink-0", className)}>
      {icon}
      {children}
    </span>
  );
}

/** Até duas fotos sobrepostas (só no telemóvel). */
function Thumbs({ order, faded }: { order: BuyerOrder; faded: boolean }) {
  const shown = order.items.slice(0, 2);
  if (!shown.length) return null;
  return (
    <div className="flex shrink-0 lg:hidden">
      {shown.map((item, i) => {
        const src = productThumbUrl(item.image_path);
        const cls = cn("size-[46px] rounded-[15px] border-2 border-surface object-cover", i > 0 && "-ml-[18px]", faded && "opacity-70");
        return src ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagens já comprimidas; sem otimização paga
          <img key={i} src={src} alt={item.name} width={46} height={46} loading="lazy" decoding="async" className={cls} />
        ) : (
          <span key={i} aria-hidden="true" className={cn(cls, "bg-fill")} />
        );
      })}
    </div>
  );
}
