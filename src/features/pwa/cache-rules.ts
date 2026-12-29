// Regras do service worker (src/app/sw.ts). Puras, sem DOM nem React, para se testarem
// e para a limpeza ao terminar sessão (cleanup.ts) saber que caches pode manter.

/** Nomes das caches do service worker. Mudar a versão apaga a cache antiga na ativação. */
export const CACHE_NAMES = {
  /** Páginas públicas do catálogo, só sem sessão. Privada para efeitos de limpeza. */
  pages: "dalavra-paginas-v1",
  /** Fotos dos produtos (bucket público), das categorias e do início. */
  photos: "dalavra-fotos-v1",
  /** JavaScript e CSS do Next (/_next/static), com nome único por versão. */
  static: "dalavra-estaticos-v1",
  /** Poppins (self-hosted pelo next/font em /_next/static/media). */
  fonts: "dalavra-fontes-v1",
} as const;

/** Prefixo da cache de precache do Serwist (a página /~offline e o JS essencial). */
export const PRECACHE_PREFIX = "serwist-precache";

/** Caches sem dados da conta: ficam ao terminar sessão. As restantes apagam-se. */
export function isPublicCache(name: string): boolean {
  return (
    name === CACHE_NAMES.photos ||
    name === CACHE_NAMES.static ||
    name === CACHE_NAMES.fonts ||
    name.startsWith(PRECACHE_PREFIX)
  );
}

/** Caches que este service worker conhece. As outras (versões antigas, defaultCache) apagam-se. */
export function isKnownCache(name: string): boolean {
  return name === CACHE_NAMES.pages || isPublicCache(name);
}

/** Páginas da app que têm dados da conta ou ações: nunca vão para a cache. */
const PRIVATE_PREFIXES = [
  "/painel",
  "/api",
  "/pedidos",
  "/perfil",
  "/vender",
  "/cesta",
  "/auth",
  "/entrar",
  "/criar-conta",
  "/recuperar",
  "/nova-palavra-passe",
  "/sair",
  "/dev",
  "/serwist",
];

function hasPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((p) => hasPrefix(pathname, p));
}

/** Páginas públicas do catálogo que podem ficar guardadas para ver sem rede. */
export function isCatalogPage(pathname: string): boolean {
  return pathname === "/" || /^\/(produto|produtor)\/[^/]+\/?$/.test(pathname);
}

/** Chamadas ao Supabase com sessão ou dados privados (REST, Auth, Realtime, Storage privado). */
export function isPrivateSupabaseCall(url: URL): boolean {
  const p = url.pathname;
  if (p.startsWith("/rest/v1") || p.startsWith("/auth/v1") || p.startsWith("/realtime/v1") || p.startsWith("/functions/v1") || p.startsWith("/graphql/v1")) {
    return true;
  }
  if (p.startsWith("/storage/v1/")) {
    // Só o bucket público das fotos pode ir para a cache. URLs assinadas, autenticadas e uploads não.
    return !isProductPhoto(url);
  }
  return false;
}

/** Fotos dos produtos: bucket público product-images (qualquer origem do Supabase). */
export function isProductPhoto(url: URL): boolean {
  return url.pathname.startsWith("/storage/v1/object/public/product-images/") && !url.searchParams.has("token");
}

/** Fotos da própria app: categorias, hero e rodapé do web, e o campo da entrada. */
export function isAppPhoto(url: URL, origin: string): boolean {
  return url.origin === origin && (url.pathname.startsWith("/categorias/") || url.pathname.startsWith("/fotos/") || url.pathname === "/campo-hero.jpg");
}

export function isNextStatic(url: URL, origin: string): boolean {
  return url.origin === origin && url.pathname.startsWith("/_next/static/");
}

export function isFont(url: URL, origin: string): boolean {
  return isNextStatic(url, origin) && /\.(woff2?|ttf|otf)$/i.test(url.pathname);
}

/**
 * Cookies de sessão do @supabase/ssr: `sb-<projeto>-auth-token`, às vezes partido em `.0`, `.1`…
 * (o `-code-verifier` do PKCE não é sessão).
 */
export function hasSupabaseSessionCookie(names: readonly string[]): boolean {
  return names.some((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n));
}

/**
 * Cabeçalho que o proxy.ts põe em cada resposta: "1" com sessão, "0" sem sessão.
 * É preciso porque o Next marca todas as páginas dinâmicas com `private, no-store`,
 * tenham ou não sessão: o Cache-Control sozinho não distingue uma página pública de uma privada.
 */
export const SESSION_HEADER = "x-dalavra-sessao";

/** Ficheiros iguais para todos: JS/CSS/fontes do Next, ícones e fotos da app. */
export function isPublicAsset(url: URL, origin: string): boolean {
  return isNextStatic(url, origin) || isAppPhoto(url, origin) || (url.origin === origin && url.pathname.startsWith("/icons/"));
}

function forbidsStore(cacheControl: string | null | undefined): boolean {
  return !!cacheControl && /(^|[\s,])(no-store|private)([\s,;=]|$)/i.test(cacheControl);
}

export type CacheCandidate = {
  /** URL absoluto do pedido. */
  url: string;
  /** Origem da app (self.location.origin). */
  origin: string;
  method: string;
  status: number;
  /** Cabeçalho Cache-Control da resposta. */
  cacheControl: string | null;
  /** Valor de SESSION_HEADER na resposta. */
  session?: string | null;
  /** Há cookie de sessão do Supabase (só se sabe onde o service worker tem CookieStore). */
  sessionCookie?: boolean;
};

/**
 * Pode esta resposta ir para a cache do service worker?
 * Nunca: respostas com sessão, páginas privadas (/painel, /pedidos, /perfil…), /api,
 * chamadas privadas ao Supabase (REST, Auth, Realtime, Storage privado) e URLs assinadas.
 *
 * - Ficheiros públicos (JS/CSS, fontes, ícones, fotos): sim, salvo `private`/`no-store`.
 * - Páginas: só as que o proxy.ts marcou sem sessão (SESSION_HEADER = "0") e sem cookie de
 *   sessão à vista. Sem a marca, não. Aqui o `no-store` do Next não conta (vem em todas as
 *   páginas dinâmicas); o `private, no-store` que o proxy põe com sessão vem sempre com "1".
 */
export function canCache(c: CacheCandidate): boolean {
  if (c.method.toUpperCase() !== "GET") return false;
  if (c.status !== 200) return false;

  let url: URL;
  try {
    url = new URL(c.url);
  } catch {
    return false;
  }
  if (url.searchParams.has("token")) return false; // URL assinada

  if (url.origin === c.origin) {
    if (isPrivatePath(url.pathname)) return false;
    if (isPublicAsset(url, c.origin)) return !forbidsStore(c.cacheControl);
    if (!isCatalogPage(url.pathname)) return false;
    return c.session === "0" && !c.sessionCookie;
  }
  return isProductPhoto(url) && !isPrivateSupabaseCall(url) && !forbidsStore(c.cacheControl);
}
