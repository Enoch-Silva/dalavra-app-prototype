import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingText, Skeleton } from "@/components/ui/Skeleton";
import { requireUser } from "@/lib/auth";
import { AddressManager } from "@/features/conta/AddressManager";
import { getGeo } from "@/features/conta/geo";
import { AccountHeader, AppearanceSection, ProfileLinks, SellerLink } from "@/features/conta/ProfileParts";
import { ProfileForm } from "@/features/conta/ProfileForm";
import { SignOutButton } from "@/features/conta/SignOutButton";
import { PushToggle } from "@/features/pwa/PushToggle";

export const metadata: Metadata = { title: "Perfil" };

/**
 * 08 (telemóvel) e w06 (web: cartões «Os meus dados» e «As minhas moradas»;
 * a coluna esquerda vem do layout (conta)).
 */
export default function PerfilPage() {
  return (
    <div className="flex flex-col lg:gap-4">
      <Suspense fallback={<PerfilSkeleton />}>
        <PerfilContent />
      </Suspense>
    </div>
  );
}

async function PerfilContent() {
  // O proxy.ts já redireciona quem não tem sessão; o servidor confirma.
  const { supabase, userId } = await requireUser("/perfil");
  const [claims, profile, producer, addresses, geo] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("profiles").select("full_name, phone").eq("id", userId).maybeSingle(),
    supabase.from("producers").select("name").eq("id", userId).maybeSingle(),
    supabase.from("addresses").select("*").order("created_at"),
    getGeo(),
  ]);
  const email = claims.data?.claims.email ?? null;
  const fullName = profile.data?.full_name ?? "";
  const producerName = producer.data?.name ?? null;

  return (
    <div className="flex flex-col pb-6 lg:gap-4 lg:pb-0">
      <h1 className="sr-only max-lg:hidden">O meu perfil</h1>
      <AccountHeader name={fullName} email={email} isProducer={producerName !== null} className="lg:hidden" />
      {/* Telemóvel: aparência primeiro (08); web: depois dos dados (w06). */}
      <div className="flex flex-col lg:flex-col-reverse lg:gap-4">
        <AppearanceSection />
        <ProfileForm userId={userId} fullName={fullName} phone={profile.data?.phone ?? null} email={email} />
      </div>
      <SellerLink producerName={producerName} className="lg:hidden" />
      <AddressManager variant="card" initialAddresses={addresses.error ? undefined : addresses.data} geo={geo} />
      <ProfileLinks className="lg:hidden" />
      {/* Interruptor de avisos (Fase 10). O design ainda não lhe deu lugar: fica junto das definições. */}
      <PushToggle />
      <SignOutButton className="px-5 pt-2.5 lg:hidden" />
    </div>
  );
}

function PerfilSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-5 pt-6 pb-6 lg:p-0">
      <LoadingText />
      <Skeleton className="h-16 rounded-[21px] lg:hidden" />
      <Skeleton className="h-[104px] rounded-3xl lg:order-1 lg:h-[160px]" />
      <Skeleton className="h-[270px] rounded-3xl lg:h-[260px]" />
      <Skeleton className="h-[90px] rounded-3xl lg:hidden" />
      <Skeleton className="hidden h-[240px] rounded-3xl lg:order-2 lg:block" />
    </div>
  );
}
