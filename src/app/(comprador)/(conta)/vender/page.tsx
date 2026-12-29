import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingText, Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { ProducerForm } from "@/features/produtor/ProducerForm";
import { producerDefaults } from "@/features/produtor/schemas";

export const metadata: Metadata = { title: "Vender no daLavra" };

/** /vender: ativar o perfil de produtor (09, w06) e, depois, editá-lo. */
export default function VenderPage() {
  return (
    <Suspense fallback={<VenderSkeleton />}>
      <VenderContent />
    </Suspense>
  );
}

async function VenderContent() {
  const { supabase, userId } = await requireUser("/vender");
  const [profile, producer, payment, zones, provinces, municipalities] = await Promise.all([
    supabase.from("profiles").select("phone").eq("id", userId).maybeSingle(),
    supabase.from("producers").select("*").eq("id", userId).maybeSingle(),
    supabase.from("producer_payment").select("mcx_phone").eq("producer_id", userId).maybeSingle(),
    supabase.from("producer_delivery_zones").select("municipality_id").eq("producer_id", userId),
    supabase.from("provinces").select("id, name").order("id"),
    supabase.from("municipalities").select("id, province_id, name").order("id"),
  ]);
  const firstError = [producer, provinces, municipalities].find((r) => r.error)?.error;
  if (firstError) throw firstError;

  const municipalityRows = municipalities.data ?? [];
  const defaults = producerDefaults({
    producer: producer.data,
    mcxPhone: payment.data?.mcx_phone ?? null,
    zones: (zones.data ?? []).map((z) => z.municipality_id),
    profilePhone: profile.data?.phone ?? null,
    municipalities: municipalityRows,
  });

  return (
    <ProducerForm
      // Depois de ativar, a mesma rota passa a editar: um formulário novo (as rotas ficam guardadas com <Activity>).
      key={producer.data ? "editar" : "criar"}
      userId={userId}
      isProducer={!!producer.data}
      defaults={defaults}
      provinces={provinces.data ?? []}
      municipalities={municipalityRows}
    />
  );
}

function VenderSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-5 pt-16 pb-7 lg:rounded-[26px] lg:bg-surface lg:p-6">
      <LoadingText />
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-5 w-72" />
      <Skeleton className="h-[52px] w-full" />
      <Skeleton className="h-24 w-full" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-[52px]" />
        <Skeleton className="h-[52px]" />
      </div>
      <Skeleton className="h-40 w-full rounded-3xl" />
      <Skeleton className="h-64 w-full rounded-3xl" />
    </div>
  );
}
