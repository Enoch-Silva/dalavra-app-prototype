import { describe, expect, it } from "vitest";
import {
  CACHE_NAMES,
  canCache,
  hasSupabaseSessionCookie,
  isCatalogPage,
  isKnownCache,
  isPrivatePath,
  isPrivateSupabaseCall,
  isPublicCache,
  type CacheCandidate,
} from "./cache-rules";

const ORIGIN = "https://dalavra.ao";
const SUPABASE = "https://abcd.supabase.co";
const NEXT_DYNAMIC = "private, no-cache, no-store, max-age=0, must-revalidate";

function candidate(url: string, extra: Partial<CacheCandidate> = {}): CacheCandidate {
  return { url, origin: ORIGIN, method: "GET", status: 200, cacheControl: null, ...extra };
}

describe("canCache — páginas do catálogo", () => {
  it("guarda o catálogo sem sessão, mesmo com o no-store que o Next põe nas páginas dinâmicas", () => {
    expect(canCache(candidate(`${ORIGIN}/`, { session: "0", cacheControl: NEXT_DYNAMIC }))).toBe(true);
    expect(canCache(candidate(`${ORIGIN}/produto/123`, { session: "0" }))).toBe(true);
    expect(canCache(candidate(`${ORIGIN}/produtor/abc?x=1`, { session: "0" }))).toBe(true);
  });

  it("não guarda respostas com sessão", () => {
    expect(canCache(candidate(`${ORIGIN}/`, { session: "1", cacheControl: "private, no-store" }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/produto/123`, { session: "1" }))).toBe(false);
  });

  it("não guarda se houver cookie de sessão do Supabase", () => {
    expect(canCache(candidate(`${ORIGIN}/`, { session: "0", sessionCookie: true }))).toBe(false);
  });

  it("sem a marca do proxy não guarda páginas", () => {
    expect(canCache(candidate(`${ORIGIN}/`))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/`, { session: null }))).toBe(false);
  });

  it("não guarda páginas que não sejam do catálogo", () => {
    expect(canCache(candidate(`${ORIGIN}/ajuda`, { session: "0" }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/produto/1/editar`, { session: "0" }))).toBe(false);
  });

  it("só guarda GET com 200", () => {
    expect(canCache(candidate(`${ORIGIN}/`, { session: "0", method: "POST" }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/`, { session: "0", status: 404 }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/`, { session: "0", status: 0 }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/`, { session: "0", status: 302 }))).toBe(false);
  });
});

describe("canCache — nunca", () => {
  it("/painel, /pedidos, /perfil, /vender, /cesta, /entrar e /auth", () => {
    for (const path of ["/painel", "/painel/pedidos/TD-1042", "/pedidos", "/pedidos/TD-1042", "/perfil", "/perfil/moradas", "/vender", "/cesta", "/entrar", "/auth/callback"]) {
      expect(canCache(candidate(`${ORIGIN}${path}`, { session: "0" })), path).toBe(false);
    }
  });

  it("/api", () => {
    expect(canCache(candidate(`${ORIGIN}/api/push/subscribe`, { session: "0" }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/api`, { session: "0" }))).toBe(false);
  });

  it("URLs assinadas do Storage", () => {
    expect(canCache(candidate(`${SUPABASE}/storage/v1/object/sign/order-images/o1/a.webp?token=abc`))).toBe(false);
    expect(canCache(candidate(`${SUPABASE}/storage/v1/object/public/product-images/p/1/a.webp?token=abc`))).toBe(false);
    expect(canCache(candidate(`${SUPABASE}/storage/v1/object/authenticated/order-images/o1/a.webp`))).toBe(false);
  });

  it("REST, Auth e Realtime do Supabase", () => {
    expect(canCache(candidate(`${SUPABASE}/rest/v1/orders?select=*`))).toBe(false);
    expect(canCache(candidate(`${SUPABASE}/auth/v1/user`))).toBe(false);
    expect(canCache(candidate(`${SUPABASE}/realtime/v1/websocket`))).toBe(false);
  });

  it("outras origens", () => {
    expect(canCache(candidate("https://exemplo.com/foto.jpg"))).toBe(false);
  });
});

describe("canCache — ficheiros públicos", () => {
  it("fotos do bucket público, das categorias e do início", () => {
    expect(canCache(candidate(`${SUPABASE}/storage/v1/object/public/product-images/p/1/a-400.webp`))).toBe(true);
    expect(canCache(candidate(`${ORIGIN}/categorias/legumes.jpg`))).toBe(true);
    expect(canCache(candidate(`${ORIGIN}/campo-hero.jpg`))).toBe(true);
    expect(canCache(candidate(`${ORIGIN}/fotos/hero-1280.webp`))).toBe(true);
  });

  it("JS, CSS e fontes do Next, mesmo com sessão", () => {
    expect(canCache(candidate(`${ORIGIN}/_next/static/chunks/abc.js`, { sessionCookie: true }))).toBe(true);
    expect(canCache(candidate(`${ORIGIN}/_next/static/media/x.p.woff2`))).toBe(true);
  });

  it("respeita private/no-store nos ficheiros", () => {
    expect(canCache(candidate(`${ORIGIN}/_next/static/chunks/abc.js`, { cacheControl: "no-store" }))).toBe(false);
    expect(canCache(candidate(`${SUPABASE}/storage/v1/object/public/product-images/p/1/a.webp`, { cacheControl: "private, max-age=60" }))).toBe(false);
    expect(canCache(candidate(`${ORIGIN}/categorias/legumes.jpg`, { cacheControl: "public, max-age=3600" }))).toBe(true);
  });
});

describe("caminhos", () => {
  it("catálogo", () => {
    expect(isCatalogPage("/")).toBe(true);
    expect(isCatalogPage("/produto/abc")).toBe(true);
    expect(isCatalogPage("/produtor/abc/")).toBe(true);
    expect(isCatalogPage("/produtos")).toBe(false);
    expect(isCatalogPage("/pedidos")).toBe(false);
  });

  it("privados", () => {
    expect(isPrivatePath("/painel")).toBe(true);
    expect(isPrivatePath("/painelx")).toBe(false);
    expect(isPrivatePath("/apis")).toBe(false);
    expect(isPrivatePath("/api/cron/cleanup")).toBe(true);
  });

  it("Supabase privado", () => {
    expect(isPrivateSupabaseCall(new URL(`${SUPABASE}/storage/v1/object/public/product-images/a.webp`))).toBe(false);
    expect(isPrivateSupabaseCall(new URL(`${SUPABASE}/storage/v1/object/order-images/a.webp`))).toBe(true);
    expect(isPrivateSupabaseCall(new URL(`${SUPABASE}/storage/v1/object/public/outro-bucket/a.webp`))).toBe(true);
  });
});

describe("cookies e caches", () => {
  it("reconhece o cookie de sessão do Supabase", () => {
    expect(hasSupabaseSessionCookie(["sb-abcd-auth-token"])).toBe(true);
    expect(hasSupabaseSessionCookie(["outro", "sb-abcd-auth-token.0"])).toBe(true);
    expect(hasSupabaseSessionCookie(["sb-abcd-auth-token-code-verifier"])).toBe(false);
    expect(hasSupabaseSessionCookie([])).toBe(false);
  });

  it("ao sair ficam só as caches públicas", () => {
    expect(isPublicCache(CACHE_NAMES.photos)).toBe(true);
    expect(isPublicCache(CACHE_NAMES.static)).toBe(true);
    expect(isPublicCache(CACHE_NAMES.fonts)).toBe(true);
    expect(isPublicCache("serwist-precache-v2-https://dalavra.ao/")).toBe(true);
    expect(isPublicCache(CACHE_NAMES.pages)).toBe(false);
    expect(isPublicCache("apis")).toBe(false);
    expect(isPublicCache("cross-origin")).toBe(false);
  });

  it("caches antigas não são conhecidas", () => {
    expect(isKnownCache(CACHE_NAMES.pages)).toBe(true);
    expect(isKnownCache("pages-rsc")).toBe(false);
    expect(isKnownCache("dalavra-fotos-v0")).toBe(false);
  });
});
