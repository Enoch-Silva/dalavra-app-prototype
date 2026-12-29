"use client";

import { Banknote, CalendarDays, Check, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Badge, StatusBadge } from "@/components/ui/StatusBadge";
import { Ticket } from "@/components/ui/Ticket";
import { BoxIcon, PinIcon } from "@/components/ui/icons";
import { pickupPlace } from "@/features/cesta/texts";
import { cn } from "@/lib/cn";
import { formatLongDate, formatRelativeDay } from "@/lib/dates";
import { formatKz } from "@/lib/format";
import { fulfillmentWords } from "@/lib/order-status";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { whatsappLink } from "@/lib/whatsapp";
import { placeLine } from "./labels";

// Cartões da entrega (designs 04, 18–22, w11 e w12), partilhados pelo topo do comprador e do produtor.

type Order = Tables<"orders">;
type Proposal = Tables<"delivery_proposals">;
export type CardLayout = "mobile" | "web";

/** Margem do que fica por cima do chat no telemóvel. */
export const OVER_CHAT = "mx-3.5 mt-0.5";

/** mobile: por cima do chat · web: coluna direita. */
export const cardFrame = (layout: CardLayout, className?: string) =>
  cn("flex shrink-0 flex-col bg-surface", layout === "mobile" ? cn(OVER_CHAT, "rounded-3xl px-4 pt-4 pb-3.5") : "rounded-[26px] p-5", className);

/** «Sábado, 21 nov, 10h–12h» e o local. */
export function WhenWhere({ order, date, window }: { order: Order; date: string; window: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-start gap-2 text-[14px] leading-5 font-semibold lg:text-[15px]">
        <CalendarDays size={18} aria-hidden className="shrink-0" />
        <span>
          {formatLongDate(date)}, <span className="whitespace-nowrap">{window}</span>
        </span>
      </span>
      <span className="flex items-start gap-2 text-[13px] leading-5">
        <PinIcon size={18} className="shrink-0" />
        {placeLine(order)}
      </span>
    </div>
  );
}

export function WhatsAppLink({ phone, text, label = "WhatsApp", className }: { phone: string; text: string; label?: string; className?: string }) {
  return (
    <a
      href={whatsappLink(phone, text)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-fill px-3.5 text-[13px] font-semibold text-ink no-underline hover:text-ink hover:brightness-95",
        className,
      )}
    >
      <MessageCircle size={18} aria-hidden />
      {label}
    </a>
  );
}

/** «Entrega combinada» já paga (20): o dia em grande, o local e o que vier a seguir. */
export function AgreedCard({ order, layout, children }: { order: Order; layout: CardLayout; children?: ReactNode }) {
  const id = `combinado-${layout}-${order.id}`;
  return (
    <section aria-labelledby={id} className={cardFrame(layout, "gap-2.5")}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="m-0 text-[13px] font-medium text-ink2">
          {fulfillmentWords(order.fulfillment).agreed}
        </h2>
        <StatusBadge order={order} />
      </div>
      {order.scheduled_date && (
        <div>
          <div className="text-[26px] leading-8 font-bold tracking-[-0.02em]">{formatLongDate(order.scheduled_date)}</div>
          <div className="text-[18px] font-semibold text-link">{order.scheduled_window}</div>
        </div>
      )}
      <span className="flex items-start gap-2 text-[13px] leading-5">
        <PinIcon size={18} className="shrink-0" />
        {placeLine(order)}
      </span>
      {children}
    </section>
  );
}

const payWhere = (order: Order) => (order.fulfillment === "pickup" ? "no levantamento" : "na entrega");

const PAY_METHODS: { value: Enums<"pay_method">; label: string }[] = [
  { value: "cash", label: "Dinheiro" },
  { value: "mcx", label: "Multicaixa Express" },
];

/** Combinado e por pagar (21): talão com o dia, o valor fixo, «Vou pagar com» e «Recebi os produtos». */
export function AgreedTicket({
  order,
  layout,
  value,
  onChange,
  onReceived,
  busy,
}: {
  order: Order;
  layout: CardLayout;
  value: Enums<"pay_method"> | null;
  onChange: (m: Enums<"pay_method">) => void;
  onReceived: () => void;
  busy: boolean;
}) {
  const id = `combinado-${layout}-${order.id}`;
  return (
    <Ticket
      as="section"
      aria-labelledby={id}
      className={layout === "mobile" ? OVER_CHAT : undefined}
      footer={
        <div className="flex flex-col gap-2.5">
          <div aria-hidden="true" className="text-[12px] text-ticket-ink2">
            Vou pagar com
          </div>
          <SegmentedControl label="Vou pagar com" tone="ticket" value={value} onChange={onChange} options={PAY_METHODS} />
          <Button variant="sprout" block className="min-h-[50px]" icon={<BoxIcon size={18} />} loading={busy} onClick={onReceived}>
            Recebi os produtos
          </Button>
        </div>
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id={id} className="m-0 text-[12px] font-medium text-ticket-ink2">
            {fulfillmentWords(order.fulfillment).agreed}
          </h2>
          {order.scheduled_date && (
            <div className="text-[17px] leading-6 font-semibold">
              {formatLongDate(order.scheduled_date)}, <span className="whitespace-nowrap">{order.scheduled_window}</span>
            </div>
          )}
          <div className="text-[12px] text-ticket-ink2">{placeLine(order)}</div>
        </div>
        <StatusBadge order={order} />
      </div>
      <div className="mt-3 text-[12px] text-ticket-ink2">A pagar {payWhere(order)}, preço fixo</div>
      <div className="text-[36px] leading-[44px] font-bold">{formatKz(order.total)}</div>
    </Ticket>
  );
}

/** «Paga no levantamento, preço fixo» (04, cartão TD-1043). */
export function PayLaterCard({ order, layout }: { order: Order; layout: CardLayout }) {
  const where = order.fulfillment === "pickup" ? pickupPlace(order.producer_name) : "quando receber os produtos";
  return (
    <section aria-label="Pagamento" className={cardFrame(layout)}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[12px] text-ink3">Paga {payWhere(order)}, preço fixo</div>
          <div className="text-[26px] leading-[34px] font-bold">{formatKz(order.total)}</div>
        </div>
        <StatusBadge order={order} />
      </div>
      <div className="text-[12px] leading-[18px] text-ink2">Em dinheiro ou Multicaixa Express, {where}. O produtor propõe o dia no chat.</div>
    </section>
  );
}

/** Proposta aberta vista pelo produtor: à espera do cliente, ou sugerida por ele. */
export function OpenProposalCard({
  order,
  proposal,
  own,
  layout,
  children,
}: {
  order: Order;
  proposal: Proposal;
  own: boolean;
  layout: CardLayout | "detail";
  children: ReactNode;
}) {
  const id = `proposta-${layout}-${order.id}`;
  return (
    <section aria-labelledby={id} className={layout === "detail" ? "flex flex-col gap-3 rounded-3xl bg-surface px-4 py-[18px]" : cardFrame(layout, "gap-3")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="m-0 text-[14px] font-semibold">
          {fulfillmentWords(order.fulfillment).proposal}
        </h2>
        <Badge tone="warn" className="text-[11px]">
          {own ? "À espera do cliente" : "À espera da sua resposta"}
        </Badge>
      </div>
      <WhenWhere order={order} date={proposal.date} window={proposal.time_window} />
      {children}
    </section>
  );
}

/** «Levantamento hoje, 14h–16h» (22). */
export function ScheduleBanner({ order, now, children }: { order: Order; now: Date; children?: ReactNode }) {
  if (!order.scheduled_date) return null;
  const relative = formatRelativeDay(order.scheduled_date, now);
  return (
    <section aria-label={fulfillmentWords(order.fulfillment).agreed} className="flex flex-col">
      <Notice
        tone="info"
        icon={<CalendarDays size={18} aria-hidden className="shrink-0" />}
        title={
          <>
            {fulfillmentWords(order.fulfillment).Noun} {relative[0].toLowerCase() + relative.slice(1)}, <span className="whitespace-nowrap">{order.scheduled_window}</span>
          </>
        }
      >
        {placeLine(order)}
        {children}
      </Notice>
    </section>
  );
}

/** «Receber no local, preço fixo do pedido» e como o cliente paga (22). */
export function CollectCard({ order, layout }: { order: Order; layout: "detail" | "web" }) {
  const id = `cobrar-${layout}-${order.id}`;
  const method = order.pay_on_delivery_method;
  return (
    <Ticket
      as="section"
      aria-labelledby={id}
      footer={
        <div className="flex items-center gap-2.5 text-[13px]">
          <Banknote size={22} aria-hidden className="shrink-0" />
          <span>
            {method ? (
              <>
                <strong className="font-bold">O cliente paga {method === "cash" ? "em dinheiro" : "por Multicaixa Express"}.</strong>
                {method === "cash" && " Tenha troco."}
              </>
            ) : (
              "Em dinheiro ou Multicaixa Express."
            )}
          </span>
        </div>
      }
    >
      <h2 id={id} className="m-0 text-[12px] font-normal text-ticket-ink2">
        {order.fulfillment === "pickup" ? "Receber no local" : "Receber na entrega"}, preço fixo do pedido
      </h2>
      <div className="text-[44px] leading-[54px] font-bold tracking-[-0.03em]">{formatKz(order.total)}</div>
    </Ticket>
  );
}

export type DeliveryChecks = { products: boolean; money: boolean };

/** «Na hora da entrega»: as duas confirmações antes de fechar o pedido (22). */
export function DeliveryChecklist({ order, checks, onChange }: { order: Order; checks: DeliveryChecks; onChange: (c: DeliveryChecks) => void }) {
  const rows: { key: keyof DeliveryChecks; label: string }[] = [{ key: "money", label: `Recebi os ${formatKz(order.total)}` }];
  // Se o cliente já confirmou que recebeu, só falta o dinheiro.
  if (order.status !== "delivered") rows.unshift({ key: "products", label: "Confirmei os produtos com o cliente" });
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1 rounded-3xl border-0 bg-surface px-4 py-[18px] lg:rounded-[26px] lg:p-5">
      <legend className="float-left m-0 p-0 text-[15px] font-semibold">Na hora {order.fulfillment === "delivery" ? "da entrega" : "do levantamento"}</legend>
      {rows.map((r) => (
        <label key={r.key} className="flex min-h-11 cursor-pointer items-center gap-3 text-[14px]">
          <input
            type="checkbox"
            checked={checks[r.key]}
            onChange={(e) => onChange({ ...checks, [r.key]: e.target.checked })}
            className="m-0 size-6 shrink-0 accent-primary"
          />
          {r.label}
        </label>
      ))}
    </fieldset>
  );
}

/** «Recebi o pagamento e entreguei» e a explicação (22). */
export function CompleteButton({ order, checks, busy, onClick }: { order: Order; checks: DeliveryChecks; busy: boolean; onClick: () => void }) {
  const delivered = order.status === "delivered";
  return (
    <>
      <Button size="lg" block className="px-3" icon={<Check size={18} aria-hidden className="shrink-0" />} loading={busy} disabled={!checks.money || (!delivered && !checks.products)} onClick={onClick}>
        {delivered ? "Recebi o pagamento" : "Recebi o pagamento e entreguei"}
      </Button>
      <p className="m-0 text-center text-[12px] leading-[18px] text-ink3">
        {delivered ? "O cliente já confirmou que recebeu os produtos. Falta registar o pagamento." : "Fecha o pedido como Entregue e regista o pagamento."}
      </p>
    </>
  );
}
