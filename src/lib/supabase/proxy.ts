import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/** Caminhos que pedem sessão. O servidor volta a verificar em cada página. */
const PROTECTED = ["/pedidos", "/perfil", "/vender", "/painel"];

export function isProtectedPath(pathname: string) {
  return PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Renova a sessão em cada pedido e redireciona para /entrar quando falta. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const env = publicEnv();

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
        },
      },
    },
  );

  // Não pôr código entre createServerClient e getClaims: a sessão pode deixar de ser renovada.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  const { pathname, search } = request.nextUrl;
  if (!userId && isProtectedPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }

  // Páginas com sessão nunca vão para caches partilhadas nem para o service worker.
  if (userId) response.headers.set("Cache-Control", "private, no-store");
  // O service worker só guarda páginas marcadas "0": o Next põe `no-store` em todas as páginas
  // dinâmicas, por isso o Cache-Control não chega para saber se havia sessão (src/features/pwa/cache-rules.ts).
  response.headers.set("x-dalavra-sessao", userId ? "1" : "0");
  return response;
}
