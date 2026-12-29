"use client";

import Link from "next/link";
import { Avatar, Notice, RadioCard, Skeleton } from "@/components/ui";
import { formatKz } from "@/lib/format";
import { AddressBox } from "./AddressBox";
import { CartItemRow } from "./CartItemRow";
import { deliveryBlockedMessage, groupTotals, type EffectiveChoice } from "./rules";
import { itemProblem, type CartNotice, type CartSnapshot, type ProducerSnapshot } from "./snapshot";
import type { CartGroup, ProducerChoice } from "./store";
import { deliveryZonesText, paymentOptions, pickupPlace } from "./texts";

export type GroupErrors = {
  /** Erros sem produto (opções, morada, produtor). */
  messages: string[];
  byProduct: Record<string, string>;
  /** PROFILE_INCOMPLETE e afins: mostrar ligação para /perfil. */
  profileLink?: boolean;
};

type Props = {
  group: CartGroup;
  producer: ProducerSnapshot | undefined;
  snapshot: CartSnapshot | undefined;
  /** A carregar a primeira revalidação. */
  loading: boolean;
  choice: EffectiveChoice | undefined;
  addressesLoading: boolean;
  notices: Record<string, CartNotice[]>;
  errors?: GroupErrors;
  onChoice: (choice: ProducerChoice) => void;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
};

/** Um cartão por produtor (design 03 e w03). */
export function ProducerCard({ group, producer, snapshot, loading, choice, addressesLoading, notices, errors, onChoice, onQuantity, onRemove }: Props) {
  const pid = group.producerId;
  const name = producer?.name ?? group.producerName;
  const place = pickupPlace(name);
  const location = [producer?.municipality, producer?.province].filter(Boolean).join(", ");
  const totals = groupTotals(group, choice?.fulfillment, producer);
  const delivery = choice?.fulfillment === "delivery";
  const blocked = choice ? deliveryBlockedMessage(choice.delivery) : null;

  return (
    <section
      id={`produtor-${pid}`}
      aria-labelledby={`grupo-${pid}`}
      className="flex scroll-mt-24 lg:scroll-mt-0 flex-col gap-4 rounded-[26px] bg-surface px-4 py-[18px] lg:gap-[18px] lg:p-6"
    >
      <div className="flex items-center gap-3">
        <Avatar name={name} size={42} className="lg:hidden" />
        <Avatar name={name} size={46} className="hidden lg:inline-flex" />
        <div className="flex min-w-0 flex-col">
          <h2 id={`grupo-${pid}`} className="m-0 text-[15px] font-semibold lg:text-[17px] lg:leading-[1.22]">
            {name}
          </h2>
          {location && <span className="text-[12px] text-ink3 lg:text-[13px]">{location}</span>}
        </div>
      </div>

      {group.items.map((item) => (
        <CartItemRow
          key={item.productId}
          item={item}
          notices={notices[item.productId]}
          problem={itemProblem(item, snapshot)}
          error={errors?.byProduct[item.productId]}
          onQuantity={(q) => onQuantity(item.productId, q)}
          onRemove={() => onRemove(item.productId)}
        />
      ))}

      {errors && errors.messages.length > 0 && (
        <Notice tone="danger" role="alert">
          {errors.messages.map((m) => (
            <p key={m} className="m-0">
              {m}
            </p>
          ))}
          {errors.profileLink && (
            <Link href="/perfil" className="font-semibold text-bad-ink underline">
              Completar o perfil
            </Link>
          )}
        </Notice>
      )}

      {!producer || !choice ? (
        loading ? (
          <div className="flex flex-col gap-2.5" aria-hidden="true">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-[62px] w-full rounded-2xl" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-[62px] w-full rounded-2xl" />
          </div>
        ) : (
          <TotalLine total={totals.total} />
        )
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <h3 id={`receber-${pid}`} className="m-0 text-[13px] font-semibold">
              Como quer receber?
            </h3>
            <div role="radiogroup" aria-labelledby={`receber-${pid}`} className={radios}>
              {producer.pickupEnabled && (
                <RadioCard
                  name={`receber-${pid}`}
                  value="pickup"
                  checked={choice.fulfillment === "pickup"}
                  onChange={() => onChoice({ fulfillment: "pickup" })}
                  title={`Levantar ${place}`}
                  aside="Grátis"
                  description={[producer.pickupAddress && [producer.pickupAddress, producer.municipality].filter(Boolean).join(", "), producer.pickupHours]
                    .filter(Boolean)
                    .join(". ")}
                />
              )}
              {producer.deliveryEnabled && (
                <RadioCard
                  name={`receber-${pid}`}
                  value="delivery"
                  checked={choice.fulfillment === "delivery"}
                  onChange={() => onChoice({ fulfillment: "delivery" })}
                  title="Entrega ao domicílio"
                  aside={producer.deliveryFee > 0 ? formatKz(producer.deliveryFee) : "Grátis"}
                  description={deliveryZonesText(producer.zones.map((z) => z.name))}
                  disabled={!choice.delivery.ok}
                  disabledReason={blocked}
                />
              )}
            </div>
            {!producer.deliveryEnabled && blocked && <p className="m-0 text-[12px] leading-[18px] text-ink3 lg:hidden">{blocked}</p>}
          </div>

          {delivery && <AddressBox producerId={pid} address={choice.address} inZone={choice.addressInZone} loading={addressesLoading} />}

          {choice.fulfillment && (
            <div className="flex flex-col gap-2">
              <h3 id={`pagar-${pid}`} className="m-0 text-[13px] font-semibold">
                Quando quer pagar?
              </h3>
              <div role="radiogroup" aria-labelledby={`pagar-${pid}`} className={radios}>
                {paymentOptions(choice.fulfillment, place).map((o) => (
                  <RadioCard
                    key={o.value}
                    name={`pagar-${pid}`}
                    value={o.value}
                    checked={choice.paymentTiming === o.value}
                    onChange={() => onChoice({ paymentTiming: o.value })}
                    title={o.title}
                    description={
                      o.webDescription ? (
                        <>
                          <span className="lg:hidden">{o.description}</span>
                          <span className="hidden lg:inline">{o.webDescription}</span>
                        </>
                      ) : (
                        o.description
                      )
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {/* Resumo do pedido: linhas no telemóvel (03), uma só linha no web (w03). */}
          <div className="flex flex-col gap-1 border-t border-line pt-3 text-[13px] lg:hidden">
            {delivery && (
              <>
                <div className="flex justify-between text-ink3">
                  <span>Produtos</span>
                  <span>{formatKz(totals.items)}</span>
                </div>
                <div className="flex justify-between text-ink3">
                  <span>Entrega</span>
                  <span>{totals.fee > 0 ? formatKz(totals.fee) : "Grátis"}</span>
                </div>
              </>
            )}
            <TotalLine total={totals.total} />
          </div>
          <div className="hidden items-baseline gap-3.5 border-t border-line pt-3.5 lg:flex">
            <span className="mr-auto text-[12px] text-ink3">
              {delivery
                ? `Produtos ${formatKz(totals.items)}, entrega ${totals.fee > 0 ? formatKz(totals.fee) : "grátis"}`
                : !producer.deliveryEnabled
                  ? blocked
                  : null}
            </span>
            <span className="text-[13px] text-ink3">Total</span>
            <span className="text-[22px] font-bold">{formatKz(totals.total)}</span>
          </div>
        </>
      )}
    </section>
  );
}

const radios = "flex flex-col gap-2 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]";

function TotalLine({ total }: { total: number }) {
  return (
    <div className="flex justify-between text-[15px] font-bold">
      <span>Total deste pedido</span>
      <span>{formatKz(total)}</span>
    </div>
  );
}
