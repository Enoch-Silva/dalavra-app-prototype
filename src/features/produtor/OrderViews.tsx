"use client";

import Link from "next/link";
import { ButtonLink, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatWhen } from "@/lib/dates";
import { formatKz } from "@/lib/format";
import {
  cardHighlight,
  fulfillmentLine,
  isToConfirm,
  itemsSummary,
  orderAction,
  orderHeading,
  orderLink,
  paidWhen,
  proofCell,
  type ProducerOrder,
} from "./orders";

/** Cartão de pedido do telemóvel (10): também na lista completa. */
export function OrderCard({ order, now }: { order: ProducerOrder; now: Date }) {
  const highlight = cardHighlight(order, now);
  const cancelled = order.status === "cancelled";
  return (
    <article className="flex flex-col gap-3 rounded-3xl bg-surface p-4">
      <div className="flex justify-between gap-2.5">
        <div className="min-w-0">
          <div className="text-[12px] text-ink3">{orderHeading(order, now)}</div>
          <h3 className="m-0 text-[16px] font-semibold">{order.buyer_name}</h3>
          <div className="text-[12px] text-ink3">{itemsSummary(order.order_items)}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={cn("text-[17px] font-bold whitespace-nowrap", cancelled && "text-ink3 line-through")}>{formatKz(order.total)}</span>
          <StatusBadge order={order} className="text-[11px]" />
        </div>
      </div>
      {highlight && <div className={cn("text-[12px] font-semibold", highlight.tone === "proof" ? "text-link" : "text-info-ink")}>{highlight.text}</div>}
      <ButtonLink href={orderLink(order.ref)} variant={isToConfirm(order) ? "primary" : "soft"} block>
        {isToConfirm(order) ? "Ver e confirmar pagamento" : "Abrir pedido"} <span className="sr-only">{order.ref}</span>
      </ButtonLink>
    </article>
  );
}

/** «Pagos recentemente» (10). */
export function PaidRow({ order, now }: { order: ProducerOrder; now: Date }) {
  const when = order.paid_at ? paidWhen(order.paid_at, now) : null;
  return (
    <Link href={orderLink(order.ref)} className="flex min-h-11 items-center justify-between gap-2.5 border-t border-line py-3 text-ink no-underline hover:text-link">
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold">{order.buyer_name}</span>
        <span className="block text-[12px] text-ink3">
          {order.ref}
          {when && `, ${when[0].toLowerCase()}${when.slice(1)}`}
        </span>
      </span>
      <span className="text-[15px] font-bold whitespace-nowrap">{formatKz(order.total)}</span>
    </Link>
  );
}

const th = "px-2.5 pt-2 pb-3 text-[12px] font-medium whitespace-nowrap";
const td = "border-t border-line px-2.5 py-3.5 align-middle";

/** Tabela de pedidos do web (w07): também na lista completa. */
export function OrdersTable({ orders, now, caption }: { orders: ProducerOrder[]; now: Date; caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-left text-ink3">
            <th scope="col" className={th}>
              Pedido
            </th>
            <th scope="col" className={th}>
              Cliente
            </th>
            <th scope="col" className={th}>
              Produtos
            </th>
            <th scope="col" className={th}>
              Total
            </th>
            <th scope="col" className={th}>
              Comprovativo
            </th>
            <th scope="col" className={th}>
              Estado
            </th>
            <th scope="col" className={th}>
              <span className="sr-only">Ação</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const line = fulfillmentLine(o, now);
            const proof = proofCell(o);
            const action = orderAction(o);
            const cancelled = o.status === "cancelled";
            return (
              <tr key={o.id}>
                <td className={td}>
                  <span className="block font-semibold whitespace-nowrap">{o.ref}</span>
                  <span className="block text-[12px] whitespace-nowrap text-ink3">{formatWhen(o.created_at, now)}</span>
                </td>
                <td className={cn(td, "min-w-[118px] font-semibold")}>{o.buyer_name}</td>
                <td className={td}>
                  {itemsSummary(o.order_items)}
                  {line && <span className="block text-[12px] text-ink3">{line}</span>}
                </td>
                <td className={cn(td, "font-semibold whitespace-nowrap", cancelled && "text-ink3 line-through")}>{formatKz(o.total)}</td>
                <td className={cn(td, "whitespace-nowrap", proof.tone === "none" && "text-ink3")}>{proof.text}</td>
                <td className={td}>
                  <StatusBadge order={o} className="text-[11px]" />
                </td>
                <td className={cn(td, "text-right")}>
                  <ButtonLink href={orderLink(o.ref)} variant={action === "confirm" ? "primary" : "soft"} size="sm" className="rounded-[14px] whitespace-nowrap">
                    {action === "confirm" ? "Confirmar" : action === "chat" ? "Abrir chat" : "Ver"} <span className="sr-only">{o.ref}</span>
                  </ButtonLink>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
