import type { Metadata } from "next";
import { Suspense } from "react";
import { requireProducer } from "@/lib/auth";
import { Dashboard } from "@/features/produtor/Dashboard";
import { fetchDashboard, fetchInProgress, fetchOrdersPage, fetchPaidRecently, fetchProductCounts } from "@/features/produtor/queries";
import { DashboardSkeleton } from "@/features/produtor/skeletons";

export const metadata: Metadata = { title: "Painel do produtor" };

/** /painel (10, w07). */
export default function PainelPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <PainelContent />
    </Suspense>
  );
}

async function PainelContent() {
  const { supabase, producer } = await requireProducer("/painel");
  // Primeira pintura com os dados do servidor. O que falhar aqui, o cliente volta a ler.
  const [dashboard, counts, inProgress, paid, recent] = await Promise.all([
    fetchDashboard(supabase).catch(() => null),
    fetchProductCounts(supabase, producer.id).catch(() => null),
    fetchInProgress(supabase, producer.id).catch(() => null),
    fetchPaidRecently(supabase, producer.id).catch(() => null),
    fetchOrdersPage(supabase, producer.id, "all", null, 8)
      .then((p) => p.rows)
      .catch(() => null),
  ]);
  return <Dashboard producer={{ id: producer.id, name: producer.name }} initial={{ dashboard, counts, inProgress, paid, recent }} />;
}
