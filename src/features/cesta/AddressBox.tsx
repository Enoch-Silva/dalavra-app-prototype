import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { PinIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { addressLine, type AddressOption } from "./rules";

type Props = {
  producerId: string;
  address: AddressOption | null;
  inZone: boolean;
  loading?: boolean;
  className?: string;
};

/** Ligação para escolher a morada (design 03/w03 → 17). A página de moradas volta com ?morada=&produtor=. */
export function moradasHref(producerId: string): string {
  return `/perfil/moradas?produtor=${encodeURIComponent(producerId)}&next=/cesta`;
}

/** «Entregar em Casa / Rua 12, Casa 34, Kikuxi — Viana» com «Alterar». */
export function AddressBox({ producerId, address, inZone, loading, className }: Props) {
  return (
    <div className={cn("flex items-center gap-2.5 px-0.5 lg:gap-3 lg:px-1", className)}>
      <PinIcon size={20} className="shrink-0 lg:size-[22px]" />
      <div className="min-w-0 flex-1 text-[12px] leading-[17px] lg:text-[13px] lg:leading-[19px]">
        <span className="block font-semibold">Entregar em {!loading && address?.label}</span>
        {loading ? (
          <span aria-hidden="true" className="mt-1 block h-4 w-40 animate-pulse rounded bg-fill" />
        ) : (
          <span className="block text-ink3">{address ? addressLine(address) : "Escolha uma morada dentro da zona de entrega."}</span>
        )}
        {!loading && address && !inZone && (
          <span className="mt-0.5 flex items-center gap-1 font-medium text-bad-ink">
            <AlertTriangle size={14} aria-hidden className="shrink-0" />
            Fora da zona de entrega deste produtor
          </span>
        )}
      </div>
      <Link
        href={moradasHref(producerId)}
        aria-label={address ? `Alterar a morada de entrega, ${address.label}` : "Alterar a morada de entrega"}
        className="inline-flex min-h-11 items-center text-[13px] font-semibold text-link no-underline"
      >
        Alterar
      </Link>
    </div>
  );
}
