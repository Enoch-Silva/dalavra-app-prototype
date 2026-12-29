"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, CircleHelp } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, ButtonLink, EmptyState, LoadingText, Notice, Skeleton, Ticket, TopBar } from "@/components/ui";
import { BasketIcon } from "@/components/ui/icons";
import { useSession } from "@/features/conta/use-session";
import { buyerOrdersKey } from "@/features/pedidos/queries";
import { markOrderSent } from "@/features/pwa/events";
import { formatKz, plural } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { useCartNotices } from "./notices";
import { buildOrders, describeSendError, submitCheckout, type SendChoice, type SendErrorView } from "./orders";
import { ProducerCard, type GroupErrors } from "./ProducerCard";
import { useAddresses, useCartSnapshot } from "./queries";
import { groupTotals, resolveChoice, validateGroup, type CartIssue, type EffectiveChoice } from "./rules";
import { groupByProducer, useCart, type CartGroup } from "./store";
import { defaultPaymentTiming } from "./texts";
import { useHydrated } from "./use-hydrated";

type CartErrors = {
  byProducer: Record<string, GroupErrors>;
  global: { message: string; profileLink: boolean } | null;
};

const NO_ERRORS: CartErrors = { byProducer: {}, global: null };

function errorsFromIssues(issues: CartIssue[]): CartErrors {
  const byProducer: Record<string, GroupErrors> = {};
  for (const i of issues) {
    const g = (byProducer[i.producerId] ??= { messages: [], byProduct: {} });
    if (i.productId) g.byProduct[i.productId] = i.message;
    else g.messages.push(i.message);
  }
  return { byProducer, global: null };
}

function mergeErrors(a: CartErrors, b: CartErrors): CartErrors {
  const byProducer: Record<string, GroupErrors> = { ...a.byProducer };
  for (const [pid, g] of Object.entries(b.byProducer)) {
    const cur = byProducer[pid];
    byProducer[pid] = cur
      ? {
          messages: [...new Set([...cur.messages, ...g.messages])],
          byProduct: { ...g.byProduct, ...cur.byProduct },
          profileLink: cur.profileLink || g.profileLink,
        }
      : g;
  }
  return { byProducer, global: a.global ?? b.global };
}

function errorsFromView(v: SendErrorView): CartErrors {
  if (!v.producerId) return { byProducer: {}, global: { message: v.message, profileLink: v.profileLink } };
  const g: GroupErrors = { messages: [], byProduct: {}, profileLink: v.profileLink };
  if (v.productId) g.byProduct[v.productId] = v.message;
  else g.messages.push(v.message);
  return { byProducer: { [v.producerId]: g }, global: null };
}

function scrollToError(target: { productId?: string | null; producerId?: string | null }) {
  const id = target.productId ? `artigo-${target.productId}` : target.producerId ? `produtor-${target.producerId}` : "cesta-enviar";
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }));
}

/** /cesta (design 03 e w03). A cesta vive em localStorage; é revalidada com o servidor ao abrir. */
export function CartView() {
  const hydrated = useHydrated();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const session = useSession();

  const items = useCart((s) => s.items);
  const choices = useCart((s) => s.choices);
  const setChoice = useCart((s) => s.setChoice);
  const setQuantity = useCart((s) => s.setQuantity);
  const removeItem = useCart((s) => s.remove);
  const notices = useCartNotices((s) => s.notices);
  const dismissNotice = useCartNotices((s) => s.dismiss);
  const groups = useMemo(() => groupByProducer(items), [items]);

  /** Depois do primeiro toque em «Enviar», a verificação local acompanha as mudanças da cesta. */
  const [attempted, setAttempted] = useState(false);
  /** Erro devolvido pelo create_orders, com a cesta em que aconteceu: deixa de aparecer quando a cesta muda. */
  const [serverErrors, setServerErrors] = useState<{ cart: string; errors: CartErrors } | null>(null);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const sendingRef = useRef(false);

  const snapshotQuery = useCartSnapshot(items, {
    enabled: hydrated && !session.loading && !sending && !leaving,
    userId: session.userId,
    onRecovered: (checkoutId, producerIds) => {
      // Um envio anterior já tinha criado os pedidos (a resposta perdeu-se): não se envia outra vez.
      setLeaving(true);
      markOrderSent();
      router.replace(`/pedidos/enviados/${checkoutId}`);
      useCart.getState().completeCheckout(producerIds);
      void queryClient.invalidateQueries({ queryKey: buyerOrdersKey });
    },
  });
  const snapshot = snapshotQuery.data ?? undefined;
  const addressesQuery = useAddresses(session.userId);
  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data]);

  // Volta de /perfil/moradas?produtor=…&next=/cesta com ?morada=<id>&produtor=<id>.
  const moradaParam = searchParams.get("morada");
  const produtorParam = searchParams.get("produtor");
  useEffect(() => {
    if (!hydrated || !moradaParam || !produtorParam) return;
    const inCart = Object.values(useCart.getState().items).some((i) => i.producerId === produtorParam);
    if (inCart) setChoice(produtorParam, { fulfillment: "delivery", addressId: moradaParam });
    router.replace("/cesta", { scroll: false });
  }, [hydrated, moradaParam, produtorParam, router, setChoice]);

  const effective = useMemo(() => {
    const out: Record<string, EffectiveChoice> = {};
    if (!snapshot) return out;
    for (const g of groups) {
      const producer = snapshot.producers[g.producerId];
      if (producer) out[g.producerId] = resolveChoice(choices[g.producerId], producer, g.items, addresses);
    }
    return out;
  }, [snapshot, groups, choices, addresses]);

  const localIssues = useMemo(
    () => (attempted ? groups.flatMap((g) => validateGroup(g, snapshot, effective[g.producerId])) : []),
    [attempted, groups, snapshot, effective],
  );
  const cartSignature = useMemo(() => JSON.stringify({ items, choices }), [items, choices]);
  const errors = mergeErrors(
    errorsFromIssues(localIssues),
    serverErrors && serverErrors.cart === cartSignature ? serverErrors.errors : NO_ERRORS,
  );

  const totals = groups.map((g) => ({
    group: g,
    ...groupTotals(g, effective[g.producerId]?.fulfillment ?? choices[g.producerId]?.fulfillment, snapshot?.producers[g.producerId]),
  }));
  const grandTotal = totals.reduce((sum, t) => sum + t.total, 0);
  const itemCount = Object.keys(items).length;

  function sendChoiceFor(g: CartGroup): SendChoice {
    const e = effective[g.producerId];
    if (e?.fulfillment) return { fulfillment: e.fulfillment, paymentTiming: e.paymentTiming, addressId: e.address?.id ?? null };
    // Sem revalidação (sem rede): vai o que está guardado e o servidor decide.
    const c = choices[g.producerId];
    const fulfillment = c?.fulfillment ?? "pickup";
    return { fulfillment, paymentTiming: c?.paymentTiming ?? defaultPaymentTiming(fulfillment), addressId: c?.addressId ?? null };
  }

  async function handleSend() {
    if (sendingRef.current || leaving || session.loading) return;
    if (!session.userId) {
      router.push("/entrar?next=/cesta");
      return;
    }
    setAttempted(true);
    setServerErrors(null);
    const issues = groups.flatMap((g) => validateGroup(g, snapshot, effective[g.producerId]));
    if (issues.length) {
      scrollToError(issues[0]);
      return;
    }
    const orders = buildOrders(groups, Object.fromEntries(groups.map((g) => [g.producerId, sendChoiceFor(g)])));
    const producerNames = Object.fromEntries(groups.map((g) => [g.producerId, g.producerName]));

    sendingRef.current = true;
    setSending(true);
    const supabase = createClient();
    const result = await submitCheckout(
      (args) => supabase.rpc("create_orders", args),
      orders,
      (checkoutId) => {
        setLeaving(true);
        router.push(`/pedidos/enviados/${checkoutId}`);
      },
    );
    sendingRef.current = false;
    setSending(false);

    if (result.ok) {
      markOrderSent();
      void queryClient.invalidateQueries({ queryKey: buyerOrdersKey });
      return;
    }
    const view = describeSendError(result.error, { items: useCart.getState().items, orders, userId: session.userId, producerNames });
    if (view.signIn) {
      router.push("/entrar?next=/cesta");
      return;
    }
    // A revalidação corre sozinha quando o envio acaba (a consulta volta a ficar ativa); estas forçam-na.
    if (view.revalidate) void snapshotQuery.refetch({ cancelRefetch: false });
    if (view.reloadAddresses) void addressesQuery.refetch({ cancelRefetch: false });
    setServerErrors({ cart: JSON.stringify({ items: useCart.getState().items, choices: useCart.getState().choices }), errors: errorsFromView(view) });
    scrollToError(view);
  }

  if (!hydrated || leaving) {
    return (
      <>
        <LoadingText>{leaving ? "A abrir os pedidos enviados…" : "A carregar a cesta…"}</LoadingText>
        <CartSkeleton />
      </>
    );
  }

  const subtitle = `${plural(itemCount, "artigo", "artigos")} de ${plural(groups.length, "produtor", "produtores")}`;

  if (groups.length === 0) {
    return (
      <div className="flex flex-col">
        <TopBar title="A minha cesta" backHref="/" backLabel="Continuar a comprar" />
        <div className="flex flex-col gap-5 px-4 pt-2 pb-6 lg:px-0 lg:pt-0">
          <h1 className="m-0 hidden text-[38px] leading-[1.22] font-semibold tracking-[-0.025em] lg:block">A minha cesta</h1>
          <EmptyState
            icon={<BasketIcon size={30} />}
            title="A sua cesta está vazia"
            action={
              <ButtonLink href="/" size="md">
                Ver produtos
              </ButtonLink>
            }
          >
            Junte produtos dos produtores perto de si e envie um pedido a cada um.
          </EmptyState>
        </div>
      </div>
    );
  }

  const n = groups.length;

  return (
    <div className="flex flex-col">
      <TopBar title="A minha cesta" subtitle={subtitle} backHref="/" backLabel="Continuar a comprar" />

      <div className="flex flex-col gap-3 px-4 pb-2 lg:gap-5 lg:px-0 lg:pb-2">
        <div className="hidden flex-wrap items-end justify-between gap-x-4 gap-y-2 lg:flex">
          <div>
            <h1 className="m-0 text-[38px] leading-[1.22] font-semibold tracking-[-0.025em]">A minha cesta</h1>
            <p className="m-0 text-[14px] leading-[1.55] text-ink3">{subtitle}</p>
          </div>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-link no-underline">
            <ChevronLeft size={16} strokeWidth={2.2} aria-hidden />
            Continuar a comprar
          </Link>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-5">
          <div className="flex min-w-0 flex-1 flex-col gap-3 lg:gap-4">
            <p className="m-0 px-1 pb-0.5 text-[13px] leading-5 text-ink2 lg:flex lg:gap-2.5 lg:rounded-[18px] lg:bg-fill lg:px-4 lg:py-3.5">
              <CircleHelp size={18} aria-hidden className="hidden shrink-0 lg:block" />
              <span>
                Cada produtor recebe um pedido separado e é pago diretamente por si<span className="hidden lg:inline">, por Multicaixa Express</span>.
              </span>
            </p>

            {snapshotQuery.isError && !snapshot && (
              <Notice tone="warn" role="status">
                <p className="m-0">Não foi possível confirmar os preços e o stock. Verifique a ligação.</p>
                <button
                  type="button"
                  onClick={() => void snapshotQuery.refetch()}
                  className="mt-1 min-h-11 font-semibold text-warn-ink underline"
                >
                  Tentar outra vez
                </button>
              </Notice>
            )}

            {groups.map((g) => (
              <ProducerCard
                key={g.producerId}
                group={g}
                producer={snapshot?.producers[g.producerId]}
                snapshot={snapshot}
                loading={!snapshot && !snapshotQuery.isError}
                choice={effective[g.producerId]}
                addressesLoading={!!session.userId && addressesQuery.isPending}
                notices={notices}
                errors={errors.byProducer[g.producerId]}
                onChoice={(c) => setChoice(g.producerId, c)}
                onQuantity={(productId, q) => {
                  dismissNotice(productId);
                  setQuantity(productId, q);
                }}
                onRemove={(productId) => {
                  dismissNotice(productId);
                  removeItem(productId);
                }}
              />
            ))}
          </div>

          <aside aria-label="Resumo da cesta" className="flex flex-col gap-3 lg:w-[360px] lg:shrink-0 lg:gap-4">
            <Ticket
              as="section"
              aria-label="Resumo"
              footer={
                <div className="flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-3 lg:block">
                    <div className="text-[13px] text-ticket-ink2">Total ({plural(n, "pedido", "pedidos")})</div>
                    <div className="text-[30px] font-bold tracking-[-0.02em] lg:text-[40px] lg:leading-[50px]">{formatKz(grandTotal)}</div>
                  </div>
                  {errors.global && (
                    <Notice tone="danger" role="alert">
                      <p className="m-0">{errors.global.message}</p>
                      {errors.global.profileLink && (
                        <Link href="/perfil" className="font-semibold text-bad-ink underline">
                          Completar o perfil
                        </Link>
                      )}
                    </Notice>
                  )}
                  <Button
                    id="cesta-enviar"
                    variant="sprout"
                    size="lg"
                    block
                    loading={sending}
                    disabled={session.loading}
                    onClick={() => void handleSend()}
                    className="scroll-mt-24 lg:scroll-mt-0"
                  >
                    Enviar {plural(n, "pedido", "pedidos")}
                  </Button>
                  <p className="m-0 hidden text-center text-[12px] leading-[18px] text-ticket-ink2 lg:block">
                    Os preços ficam fixos no pedido, pague agora ou quando receber.
                  </p>
                </div>
              }
            >
              <div className="flex flex-col gap-1.5 lg:gap-2.5">
                <h2 className="m-0 hidden text-[18px] leading-[1.22] font-semibold lg:block">Resumo</h2>
                {totals.map((t) => (
                  <div key={t.group.producerId} className="flex justify-between gap-2.5 text-[13px] lg:text-[14px]">
                    <span className="text-ticket-ink2">
                      {t.group.producerName}
                      {(t.fee > 0 || effective[t.group.producerId]?.fulfillment === "delivery") && <span className="hidden lg:inline">, com entrega</span>}
                    </span>
                    <span className="font-semibold whitespace-nowrap">{formatKz(t.total)}</span>
                  </div>
                ))}
              </div>
            </Ticket>
            <p className="m-0 px-2 text-center text-[12px] leading-[18px] text-ink3 lg:hidden">
              Os preços ficam fixos no pedido, pague agora ou quando receber. O produtor propõe o dia e a hora no chat.
            </p>

            <section aria-labelledby="como-funciona" className="hidden flex-col gap-3.5 rounded-[26px] bg-surface p-5 lg:flex">
              <h2 id="como-funciona" className="m-0 text-[16px] leading-[1.22] font-semibold">
                Como funciona
              </h2>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                {[
                  "Envia o pedido a cada produtor.",
                  "Paga agora por Multicaixa Express ou só quando receber.",
                  "Se pagou antes, envia o comprovativo no chat.",
                  "O produtor confirma, propõe dia e hora e recebe os produtos.",
                ].map((step, i) => (
                  <li key={step} className="flex gap-3 text-[13px] leading-5">
                    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-fill text-[11px] font-bold">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

export function CartSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 px-4 pt-4 pb-6 lg:px-0 lg:pt-0">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-10 w-full" />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
        <div className="flex flex-1 flex-col gap-4">
          <Skeleton className="h-[320px] w-full rounded-[26px]" />
          <Skeleton className="h-[220px] w-full rounded-[26px]" />
        </div>
        <Skeleton className="h-[200px] w-full rounded-[26px] lg:w-[360px]" />
      </div>
    </div>
  );
}
