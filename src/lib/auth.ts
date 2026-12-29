import "server-only";
import { redirect } from "next/navigation";
import { createClient, type ServerClient } from "@/lib/supabase/server";

/** Id do utilizador com sessão, ou null. getClaims() valida o JWT. */
export async function getUserId(supabase: ServerClient): Promise<string | null> {
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

/**
 * Para páginas protegidas: o proxy.ts já redireciona, mas o servidor verifica outra vez.
 * `next` é o caminho para onde voltar depois de entrar.
 */
export async function requireUser(next: string): Promise<{ supabase: ServerClient; userId: string }> {
  const supabase = await createClient();
  const userId = await getUserId(supabase);
  if (!userId) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return { supabase, userId };
}

/** Para o painel: sem perfil de produtor vai para /vender. */
export async function requireProducer(next: string) {
  const { supabase, userId } = await requireUser(next);
  const { data: producer } = await supabase.from("producers").select("*").eq("id", userId).maybeSingle();
  if (!producer) redirect("/vender");
  return { supabase, userId, producer };
}
