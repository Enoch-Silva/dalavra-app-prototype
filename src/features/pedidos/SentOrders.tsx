"use client";

import { Check, MessageCircle } from "lucide-react";
import { ButtonLink, EmptyState, LoadingText, Notice, Skeleton, StatusBadge, Ticket } from "@/components/ui";
import { ReceiptIcon } from "@/components/ui/icons";
import { pickupPlace } from "@/features/cesta/texts";
import { useSession } from "@/features/conta/use-session";
import { cn } from "@/lib/cn";
import { formatKz, formatPhone, nationalPhone } from "@/lib/format";
import { CopyRow } from "./CopyButton";
import { useCheckoutOrders, type CheckoutOrder } from "./queries";
import { orderLine, sentSummary } from "./sent";

const awaitingPayment = (o: CheckoutOrder) => o.payment_timing === "prepaid" && o.payment_status === "unpaid" && o.status !== "cancelled";
const payOnReceipt = (o: CheckoutOrder) => o.payment_timing === "on_delivery" && o.payment_status === "unpaid" && (o.status === "pending" || o.status === "confirmed");

/**
 * «Pedidos enviados» (04). No web aparece na coluna da direita de /pedidos, por baixo da faixa verde do w04
 * (o cabeçalho e os botões do fim são só do telemóvel).
 */
export function SentOrders({ checkoutId }: { checkoutId: string }) {
  const { userId, loading } = useSession();
  const query = useCheckoutOrders(checkoutId, userId);
  const orders = query.data ?? [];

  if (loading || (userId && query.isPending)) return <SentOrdersSkeleton />;

  if (query.isError) {
    return (
      <div className="px-4 pt-9 lg:px-0 lg:pt-0">
        <Notice tone="danger" role="alert">
          <p className="m-0">Não foi possível carregar os pedidos. Verifique a ligação.</p>
          <button type="button" onClick={() => void query.refetch()} className="mt-1 h-11 font-semibold text-bad-ink underline">
            Tentar outra vez
          </button>
        </Notice>
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="px-4 pt-9 lg:px-0 lg:pt-0">
        <EmptyState icon={<ReceiptIcon size={30} />} title="Não encontrámos estes pedidos" action={<ButtonLink href="/pedidos">Ver os meus pedidos</ButtonLink>} />
      </div>
    );
  }

  const prepaid = orders.filter(awaitingPayment);
  const stepNoun = prepaid.length && prepaid.every((o) => o.fulfillment === "pickup") ? "do levantamento" : "da entrega";

  return (
    <div className="flex min-h-dvh flex-col pb-5 lg:min-h-0 lg:px-0 lg:pb-0">
      <header className="flex flex-col items-start gap-3.5 px-5 pt-9 lg:hidden">
        <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-[22px] bg-sprout text-on-sprout">
          <Check size={34} strokeWidth={2.6} />
        </span>
        <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em]">Pedidos enviados</h1>
        <p className="m-0 -mt-1.5 text-[14px] leading-[22px] text-ink2">{sentSummary(orders)}</p>
      </header>

      {prepaid.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-3 p-5 lg:px-0 lg:pt-0">
          {[
            "Abra o Multicaixa Express no telemóvel.",
            "Envie o valor para o número do produtor e escreva a referência do pedido.",
            <>
              Envie a captura do pagamento no chat do pedido. O produtor confirma, o pedido passa a <strong className="font-bold">Pago</strong> e ele
              propõe o dia e a hora {stepNoun}.
            </>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden="true" className="flex size-[26px] shrink-0 items-center justify-center rounded-[9px] bg-fill text-[12px] font-bold">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 pt-[3px] text-[13px] leading-5">{step}</span>
            </li>
          ))}
        </ol>
      )}

      <div className={cn("flex flex-col gap-3 px-4 lg:px-0", !prepaid.length && "pt-5 lg:pt-0")}>
        {orders.map((o) => (
          <SentOrderCard key={o.id} order={o} />
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-1 px-5 pt-9 lg:hidden">
        <ButtonLink href="/pedidos" size="lg" block>
          Ver os meus pedidos
        </ButtonLink>
        <ButtonLink href="/" variant="ghost" size="sm" block className="text-[14px]">
          Continuar a comprar
        </ButtonLink>
      </div>
    </div>
  );
}

function SentOrderCard({ order }: { order: CheckoutOrder }) {
  const pickup = order.fulfillment === "pickup";
  const id = `enviado-${order.id}`;
  const toPay = awaitingPayment(order);
  const small = toPay ? "text-ticket-ink2" : "text-ink3";
  const heading = (
    <div className="flex justify-between gap-2">
      <div className="min-w-0">
        <div className={cn("text-[12px]", small)}>Pedido {order.ref}</div>
        <h2 id={id} className="m-0 text-[16px] font-semibold">
          {order.producer_name}
        </h2>
        <div className={cn("text-[12px] leading-[18px]", small)}>{orderLine(order)}</div>
      </div>
      <StatusBadge order={order} />
    </div>
  );
  const chat = (
    <ButtonLink
      href={`/pedidos/${encodeURIComponent(order.ref)}`}
      variant={toPay ? "sprout" : "soft"}
      block
      className="min-h-[50px]"
      icon={<MessageCircle size={18} aria-hidden />}
    >
      Abrir chat do pedido
    </ButtonLink>
  );

  if (toPay) {
    return (
      <Ticket
        as="section"
        aria-labelledby={id}
        footer={
          <div className="flex flex-col gap-3">
            {order.mcxPhone && (
              <CopyRow
                name="Número Multicaixa Express"
                text={formatPhone(order.mcxPhone)}
                value={nationalPhone(order.mcxPhone).replace(/\s/g, "")}
                label="Copiar número"
                copiedMessage="Número copiado"
              />
            )}
            <CopyRow name="Referência" text={order.ref} value={order.ref} label="Copiar referência" copiedMessage="Referência copiada" />
            {chat}
          </div>
        }
      >
        {heading}
        <div className="mt-3.5 text-[12px] text-ticket-ink2">Valor a pagar</div>
        <div className="text-[36px] leading-[44px] font-bold tracking-[-0.02em]">{formatKz(order.total)}</div>
      </Ticket>
    );
  }

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-3xl bg-surface px-4 py-[18px] lg:rounded-[26px] lg:p-5">
      {heading}
      {payOnReceipt(order) && (
        <div className="border-t border-line pt-3">
          <div className="text-[12px] text-ink3">{pickup ? "Paga no levantamento" : "Paga na entrega"}, preço fixo</div>
          <div className="text-[26px] leading-[34px] font-bold">{formatKz(order.total)}</div>
          <div className="text-[12px] leading-[18px] text-ink2">
            Em dinheiro ou Multicaixa Express, {pickup ? `${pickupPlace(order.producer_name)}.` : "quando receber os produtos."} O produtor propõe o dia no
            chat.
          </div>
        </div>
      )}
      {chat}
    </section>
  );
}

export function SentOrdersSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 pt-9 pb-6 lg:px-0 lg:pt-0 lg:pb-0">
      <LoadingText>A carregar os pedidos enviados…</LoadingText>
      <div aria-hidden="true" className="flex flex-col gap-3.5 px-1 pb-4 lg:hidden">
        <Skeleton className="size-16 rounded-[22px]" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-[120px] w-full rounded-3xl" />
      <Skeleton className="h-[320px] w-full rounded-3xl" />
    </div>
  );
}
