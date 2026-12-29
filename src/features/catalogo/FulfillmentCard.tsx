import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { feeText, joinList } from "./text";
import type { ProducerInfo } from "./types";

type Props = {
  producer: ProducerInfo;
  /** No detalhe: o produto permite entrega? Na página do produtor fica por omissão (true). */
  productDeliverable?: boolean;
  /** Título também no telemóvel (página do produtor). No 02 a lista não tem título. */
  showTitle?: boolean;
  className?: string;
};

function Row({ label, title, children }: { label: string; title?: string; children?: ReactNode }) {
  return (
    <>
      <dt className="text-ink3">{label}</dt>
      <dd className="m-0">
        {title && (
          <strong className={cn("font-semibold", !!children && "hidden lg:block")}>{title}</strong>
        )}
        {children}
      </dd>
    </>
  );
}

/** Entrega, levantamento e pagamento (02, w02). */
export function FulfillmentCard({ producer, productDeliverable = true, showTitle, className }: Props) {
  const delivery = producer.deliveryEnabled && productDeliverable;
  const pickupDetails = [producer.pickupAddress, producer.pickupHours].filter(Boolean).join(". ");

  return (
    <section aria-labelledby="entrega-pagamento" className={cn("flex flex-col gap-2.5", className)}>
      <h2 id="entrega-pagamento" className={cn("m-0 text-[17px] leading-[1.22] font-semibold", !showTitle && "sr-only lg:not-sr-only")}>
        Entrega e pagamento
      </h2>
      <dl className="m-0 grid grid-cols-[86px_minmax(0,1fr)] gap-x-3 gap-y-2.5 text-[13px] leading-5 lg:grid-cols-[96px_minmax(0,1fr)]">
        {delivery && (
          <Row label="Entrega" title={`Entrega ao domicílio, ${feeText(producer.deliveryFee).toLowerCase().replace("kz", "Kz")}`}>
            {producer.zones.length > 0 ? joinList(producer.zones) : null}
          </Row>
        )}
        {producer.pickupEnabled && (
          <Row label="Levantar" title="Levantar na quinta, grátis">
            {pickupDetails || null}
          </Row>
        )}
        <dt className="text-ink3">Pagamento</dt>
        <dd className="m-0">
          <span className="lg:hidden">Agora ou quando receber, por Multicaixa Express ou em dinheiro. O preço fica fixo no pedido.</span>
          <span className="hidden lg:inline">
            <strong className="font-semibold">Pague agora ou só quando receber</strong>, em dinheiro ou Multicaixa Express. O preço fica fixo no pedido.
          </span>
        </dd>
      </dl>
    </section>
  );
}
