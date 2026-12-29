import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { isEmailOtpType, resolveConfirmNext } from "@/features/conta/redirects";

/**
 * Destino dos links dos e-mails (confirmar conta, recuperar palavra-passe, mudar e-mail).
 *
 * Os modelos em supabase/templates/ apontam para
 * `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…&next=…`: o servidor troca o
 * token_hash por uma sessão (cookies) e segue para `next` (só caminhos internos).
 * Também aceita `?code=` (fluxo PKCE com os modelos de origem do Supabase), desde que o link
 * seja aberto no mesmo browser onde a conta foi criada.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const type = searchParams.get("type");
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");

  const origins = [origin];
  try {
    origins.push(new URL(publicEnv().NEXT_PUBLIC_SITE_URL).origin);
  } catch {
    // Sem NEXT_PUBLIC_SITE_URL válido aceita-se só a origem do pedido.
  }
  const next = resolveConfirmNext(searchParams.get("next"), origins, type);

  let ok = false;
  if (!searchParams.get("error")) {
    const supabase = await createClient();
    if (tokenHash && isEmailOtpType(type)) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      ok = !error;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
    }
  }

  redirect(ok ? next : "/entrar?erro=link");
}
