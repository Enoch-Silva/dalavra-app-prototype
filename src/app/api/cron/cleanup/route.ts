import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/features/pwa/server/cron-auth";
import { cleanupOrderImages, type CleanupDeps } from "@/features/pwa/server/image-cleanup";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

// Chamada todos os dias pelo pg_cron (daily-cleanup, 03:17): apaga as imagens do chat dos pedidos
// pagos ou cancelados há mais de 30 dias, pela API do Storage, e põe `image_path` a null.

const BUCKET = "order-images";

// Os tipos da base (feitos para a sessão do utilizador) não têm Update em order_messages:
// nem a RLS deixa. O cliente de serviço só limpa `image_path`, aqui.
const CLEAR_IMAGE = { image_path: null } as unknown as never;

export async function POST(request: Request) {
  const env = serverEnv();
  if (!isAuthorizedCron(request.headers.get("authorization"), env.CRON_SECRET)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const admin = createAdminClient();
  const deps: CleanupDeps = {
    async findExpired(cutoff, limit) {
      const { data, error } = await admin
        .from("order_messages")
        .select("id, image_path, orders!inner(id)")
        .not("image_path", "is", null)
        .or(`paid_at.lt."${cutoff}",cancelled_at.lt."${cutoff}"`, { referencedTable: "orders" })
        .order("created_at", { ascending: true })
        .limit(limit);
      if (error) throw new Error(`find ${error.code}`);
      return data.flatMap((m) => (m.image_path ? [{ id: m.id, image_path: m.image_path }] : []));
    },
    async removeFiles(paths) {
      const { error } = await admin.storage.from(BUCKET).remove(paths);
      if (error) throw new Error(`storage ${error.name}`);
    },
    async clearImagePaths(ids) {
      const { error } = await admin.from("order_messages").update(CLEAR_IMAGE).in("id", ids);
      if (error) throw new Error(`update ${error.code}`);
    },
    now: () => new Date(),
  };

  try {
    const result = await cleanupOrderImages(deps);
    if (result.failedBatches) console.warn("cron/cleanup: lote por limpar", { failedBatches: result.failedBatches });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("cron/cleanup: erro", { message: error instanceof Error ? error.message : "desconhecido" });
    return NextResponse.json({ error: "CLEANUP_FAILED" }, { status: 500 });
  }
}
