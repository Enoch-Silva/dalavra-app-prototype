"use client";

import { AlertCircle, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { IconButton } from "@/components/ui/IconButton";
import { Notice } from "@/components/ui/Notice";
import { LoadingText, Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { TopBar } from "@/components/ui/TopBar";
import { useCart } from "@/features/cesta/store";
import { formatAddress, isInZone, joinNames, pickInitialAddress, type Address, type DeliveryZone, type Geo } from "./addresses";
import { AddressForm } from "./AddressForm";
import { withQuery } from "./redirects";
import type { AddressData } from "./schemas";
import { useAddresses, useDeleteAddress, useSaveAddress, useSetDefaultAddress } from "./use-addresses";

export type AddressSelectConfig = {
  zone: DeliveryZone;
  /** Nomes dos municípios da zona, para o subtítulo. */
  zoneNames: string[];
  /** Para onde voltar (caminho interno, normalmente /cesta). */
  next: string;
  /** Morada já escolhida na cesta. */
  preferredId: string | null;
};

type Props = {
  /** Lista lida no servidor; sem ela (erro de leitura) carrega no cliente. */
  initialAddresses?: Address[];
  geo: Geo;
  /**
   * "card": só o cartão «As minhas moradas» do w06, dentro de /perfil (web).
   * "page": o ecrã /perfil/moradas (17 no telemóvel, cartão do w06 no web).
   */
  variant: "card" | "page";
  /** Com `?produtor=`: escolher a morada para a cesta (17). */
  select?: AddressSelectConfig | null;
};

const MANAGE_SUBTITLE = "Usadas quando escolhe entrega ao domicílio.";
const REFERENCE_HELP = "Indique um ponto de referência. Ajuda o produtor a encontrar a casa sem precisar de ligar.";

function zoneSubtitle(select: AddressSelectConfig) {
  const { zone, zoneNames } = select;
  if (!zone.deliveryEnabled || zoneNames.length === 0) return `${zone.producerName} não faz entregas ao domicílio.`;
  return `${zone.producerName} entrega em ${joinNames(zoneNames)}`;
}

/** Lista de moradas: criar, editar, apagar e tornar padrão; ou escolher uma para a cesta. */
export function AddressManager({ initialAddresses, geo, variant, select }: Props) {
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const headingId = useId();
  const query = useAddresses(initialAddresses);
  const addresses = query.data ?? [];
  const save = useSaveAddress();
  const remove = useDeleteAddress();
  const makeDefault = useSetDefaultAddress();

  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [toDelete, setToDelete] = useState<Address | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);

  // A tocada, senão a que veio da cesta, senão a padrão, senão a primeira; sempre dentro da zona
  // (se a escolhida for apagada ou sair da zona, volta-se a esta regra).
  const selected = select ? pickInitialAddress(addresses, select.zone, chosen ?? select.preferredId) : null;

  async function onSave(values: AddressData) {
    const current = editing;
    if (!current) return;
    try {
      const row = await save.mutateAsync({
        id: current === "new" ? null : current.id,
        values,
        // A primeira morada fica logo como padrão.
        makeDefault: current === "new" && addresses.length === 0,
      });
      toast.success("Morada guardada.");
      setEditing(null);
      if (select && isInZone(row, select.zone)) setChosen(row.id);
    } catch (e) {
      toast.error(errorMessage(e as { message?: string }).message);
    }
  }

  async function onDelete() {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success("Morada apagada.");
      setToDelete(null);
    } catch (e) {
      toast.error(errorMessage(e as { message?: string }).message);
    }
  }

  function onMakeDefault(address: Address) {
    makeDefault.mutate(address.id, {
      onSuccess: () => toast.success(`«${address.label}» é agora a morada padrão.`),
      onError: (e) => toast.error(errorMessage(e).message),
    });
  }

  function confirmChoice() {
    if (!select || !selected) return;
    useCart.getState().setChoice(select.zone.producerId, { addressId: selected });
    router.push(withQuery(select.next, { morada: selected, produtor: select.zone.producerId }));
  }

  const startNew = () => setEditing("new");
  const title = select ? "Morada de entrega" : "As minhas moradas";
  const subtitle = select ? zoneSubtitle(select) : MANAGE_SUBTITLE;
  const isCard = variant === "card";
  const Heading = isCard ? "h2" : "h1";
  const itemHeading = isCard ? "h3" : "h2";

  const sheets = (
    <>
      <BottomSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Nova morada" : "Editar morada"}
        footer={
          <div className="flex flex-col gap-2 lg:flex-row-reverse">
            <Button type="submit" form={formId} size="lg" block loading={save.isPending}>
              Guardar morada
            </Button>
            {editing && editing !== "new" && (
              <Button
                variant="danger-text"
                size="lg"
                block
                disabled={save.isPending}
                onClick={() => {
                  setToDelete(editing);
                  setEditing(null);
                }}
              >
                Apagar morada
              </Button>
            )}
          </div>
        }
      >
        {editing && (
          <AddressForm key={editing === "new" ? "nova" : editing.id} id={formId} geo={geo} address={editing === "new" ? null : editing} onSubmit={onSave} />
        )}
      </BottomSheet>
      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={onDelete}
        loading={remove.isPending}
        danger
        title={`Apagar a morada «${toDelete?.label ?? ""}»?`}
        confirmLabel="Apagar"
      >
        Os pedidos já enviados mantêm a morada que tinham.
      </ConfirmDialog>
    </>
  );

  const empty = query.isPending ? (
    <div className="flex flex-col gap-3">
      <LoadingText />
      <Skeleton className="h-[120px] rounded-[22px]" />
    </div>
  ) : query.isError && addresses.length === 0 ? (
    <Notice tone="danger" role="alert">
      Não foi possível carregar as moradas.{" "}
      <button type="button" onClick={() => query.refetch()} className="font-semibold underline">
        Tentar outra vez
      </button>
    </Notice>
  ) : (
    addresses.length === 0 && <p className="m-0 text-[14px] leading-[21px] text-ink3">Ainda não tem moradas.</p>
  );

  const list = select ? (
    <div role="radiogroup" aria-label="As minhas moradas" className="flex flex-col gap-2.5 lg:grid lg:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(260px,1fr))]">
      {addresses.map((a) => (
        <SelectableAddress
          key={a.id}
          address={a}
          line={formatAddress(a, geo)}
          inZone={isInZone(a, select.zone)}
          checked={a.id === selected}
          onChoose={() => setChosen(a.id)}
          onEdit={() => setEditing(a)}
        />
      ))}
    </div>
  ) : (
    <ul role="list" className="m-0 flex list-none flex-col gap-2.5 p-0 lg:gap-3 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
      {addresses.map((a) => (
        <AddressCard
          key={a.id}
          address={a}
          line={formatAddress(a, geo)}
          heading={itemHeading}
          busy={makeDefault.isPending && makeDefault.variables === a.id}
          onEdit={() => setEditing(a)}
          onMakeDefault={() => onMakeDefault(a)}
        />
      ))}
    </ul>
  );

  const addButtonWeb = !select && (
    <Button variant="soft" onClick={startNew} icon={<Plus size={18} aria-hidden />}>
      Adicionar morada
    </Button>
  );

  const webHeader = (
    <div className="hidden flex-wrap items-center justify-between gap-2.5 lg:flex">
      <div>
        <Heading id={headingId} className="m-0 text-[20px] leading-[1.22] font-semibold tracking-[-0.01em]">
          {title}
        </Heading>
        <p className="m-0 text-[13px] leading-[1.55] text-ink3">{subtitle}</p>
      </div>
      {addButtonWeb}
    </div>
  );

  if (isCard) {
    return (
      <section aria-labelledby={headingId} className="hidden flex-col gap-4 rounded-[26px] bg-surface p-6 lg:flex">
        {webHeader}
        {empty}
        {list}
        {sheets}
      </section>
    );
  }

  return (
    <div className="flex flex-col">
      <TopBar
        title={title}
        subtitle={subtitle}
        backHref={select ? select.next : "/perfil"}
        backLabel={select ? "Voltar à cesta" : "Voltar ao perfil"}
      />
      <section className="flex flex-col gap-2.5 px-4 pt-2 pb-6 lg:gap-4 lg:rounded-[26px] lg:bg-surface lg:p-6">
        {webHeader}
        {empty}
        {list}
        <Button variant="soft" size="lg" onClick={startNew} icon={<Plus size={18} aria-hidden />} className={cn(select ? "lg:min-h-12" : "lg:hidden")}>
          Adicionar morada
        </Button>
        <Notice tone="help" className={cn(!select && "lg:hidden")}>
          {REFERENCE_HELP}
        </Notice>
        {select && (
          <>
            <div aria-hidden="true" className="h-[88px] lg:hidden" />
            <div className="fixed inset-x-0 bottom-0 z-30 bg-bg px-5 pt-4 pb-[max(20px,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:bg-transparent lg:p-0">
              <Button size="lg" block disabled={!selected} onClick={confirmChoice} className="lg:inline-flex lg:w-auto lg:min-w-[280px]">
                Usar esta morada
              </Button>
            </div>
          </>
        )}
      </section>
      {sheets}
    </div>
  );
}

function AddressCard({
  address,
  line,
  heading: H,
  busy,
  onEdit,
  onMakeDefault,
}: {
  address: Address;
  line: string;
  heading: "h2" | "h3";
  busy: boolean;
  onEdit: () => void;
  onMakeDefault: () => void;
}) {
  const action = "inline-flex min-h-11 items-center bg-transparent pr-3 text-[13px] font-semibold text-link hover:underline disabled:opacity-50";
  return (
    <li className="flex flex-col gap-1 rounded-[22px] bg-surface px-4 pt-4 pb-1.5 lg:rounded-[20px] lg:bg-fill">
      <div className="flex items-center justify-between gap-2">
        <H className="m-0 text-[15px] font-bold">{address.label}</H>
        {address.is_default && <DefaultTag className="bg-sprout text-on-sprout" />}
      </div>
      <span className="text-[13px]">{line}</span>
      {address.reference && <span className="text-[12px] text-ink3">Ref.: {address.reference}</span>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onEdit} aria-label={`Editar a morada ${address.label}`} className={action}>
          Editar
        </button>
        {!address.is_default && (
          <button
            type="button"
            onClick={onMakeDefault}
            disabled={busy}
            aria-busy={busy || undefined}
            aria-label={`Tornar padrão a morada ${address.label}`}
            className={action}
          >
            Tornar padrão
          </button>
        )}
      </div>
    </li>
  );
}

/** Etiqueta «Padrão». */
function DefaultTag({ className }: { className?: string }) {
  return <span className={cn("inline-flex h-[22px] shrink-0 items-center rounded-[7px] px-2 text-[11px] font-semibold", className)}>Padrão</span>;
}

function SelectableAddress({
  address,
  line,
  inZone,
  checked,
  onChoose,
  onEdit,
}: {
  address: Address;
  line: string;
  inZone: boolean;
  checked: boolean;
  onChoose: () => void;
  onEdit: () => void;
}) {
  const id = useId();
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-[22px] bg-surface py-4 pr-3 pl-4 lg:bg-fill",
        checked && "shadow-[inset_0_0_0_2px_var(--primary)]",
        "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
      )}
    >
      <input
        id={id}
        type="radio"
        name="morada"
        value={address.id}
        checked={checked}
        disabled={!inZone}
        onChange={onChoose}
        aria-describedby={inZone ? undefined : `${id}-aviso`}
        className="m-0 size-[22px] shrink-0 accent-primary focus-visible:outline-none disabled:opacity-60"
      />
      <label htmlFor={id} className={cn("flex min-w-0 flex-1 flex-col", inZone ? "cursor-pointer" : "text-ink2")}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-semibold">{address.label}</span>
          {address.is_default && (
            <DefaultTag className="bg-fill lg:bg-surface" />
          )}
        </span>
        <span className="text-[13px] leading-5 text-ink2">{line}</span>
        {address.reference && <span className="text-[12px] text-ink3">Ref.: {address.reference}</span>}
        {!inZone && (
          <span id={`${id}-aviso`} className="mt-1.5 flex items-start gap-1.5 text-[12px] font-semibold text-bad-ink">
            <AlertCircle size={15} aria-hidden className="mt-0.5 shrink-0" />
            Fora da zona de entrega deste produtor
          </span>
        )}
      </label>
      <IconButton label={`Editar morada ${address.label}`} onClick={onEdit} className="text-ink3">
        <Pencil size={18} aria-hidden />
      </IconButton>
    </div>
  );
}
