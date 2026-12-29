import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { LoadingText, Skeleton } from "@/components/ui/Skeleton";
import { requireUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import type { DeliveryZone } from "@/features/conta/addresses";
import { AddressManager, type AddressSelectConfig } from "@/features/conta/AddressManager";
import { getGeo } from "@/features/conta/geo";
import { withQuery } from "@/features/conta/redirects";

export const metadata: Metadata = { title: "Moradas" };

const uuid = z.uuid();
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * /perfil/moradas: 17 (telemóvel) e cartão «As minhas moradas» do w06 (web).
 * Com `?produtor=<id>&next=/cesta` serve para escolher a morada de entrega:
 * marca as que estão fora da zona do produtor e volta com `?morada=<id>&produtor=<id>`.
 */
export default function MoradasPage({ searchParams }: PageProps<"/perfil/moradas">) {
  return (
    <Suspense fallback={<MoradasSkeleton />}>
      <Moradas searchParams={searchParams} />
    </Suspense>
  );
}

async function Moradas({ searchParams }: { searchParams: PageProps<"/perfil/moradas">["searchParams"] }) {
  const params = await searchParams;
  const producerParam = first(params.produtor);
  const producerId = uuid.safeParse(producerParam).success ? producerParam! : null;
  const next = safeNext(first(params.next), "/cesta");
  const preferredId = first(params.morada) ?? null;

  const self = withQuery("/perfil/moradas", { produtor: producerId, next: producerId ? next : null, morada: preferredId });
  const { supabase } = await requireUser(self);

  const [addresses, geo, producer, zones] = await Promise.all([
    supabase.from("addresses").select("*").order("created_at"),
    getGeo(),
    producerId ? supabase.from("producers").select("id, name, delivery_enabled").eq("id", producerId).maybeSingle() : null,
    producerId ? supabase.from("producer_delivery_zones").select("municipality_id").eq("producer_id", producerId) : null,
  ]);

  let select: AddressSelectConfig | null = null;
  if (producer?.data) {
    const municipalityIds = (zones?.data ?? []).map((z) => z.municipality_id);
    const zone: DeliveryZone = {
      producerId: producer.data.id,
      producerName: producer.data.name,
      deliveryEnabled: producer.data.delivery_enabled,
      municipalityIds,
    };
    const zoneNames = geo.municipalities.filter((m) => municipalityIds.includes(m.id)).map((m) => m.name);
    select = { zone, zoneNames, next, preferredId };
  }

  return <AddressManager variant="page" select={select} initialAddresses={addresses.error ? undefined : addresses.data} geo={geo} />;
}

function MoradasSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-5 pt-3.5 lg:rounded-[24px] lg:border lg:border-line lg:bg-surface lg:p-6">
      <LoadingText />
      <Skeleton className="h-11 w-2/3 lg:h-12" />
      <Skeleton className="h-[110px] rounded-[18px]" />
      <Skeleton className="h-[110px] rounded-[18px]" />
      <Skeleton className="h-[50px] rounded-full" />
    </div>
  );
}
