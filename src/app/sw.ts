/// <reference lib="esnext" />
/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig, SerwistPlugin, StrategyHandler } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist, Strategy } from "serwist";
import {
  CACHE_NAMES,
  SESSION_HEADER,
  canCache,
  hasSupabaseSessionCookie,
  isAppPhoto,
  isCatalogPage,
  isFont,
  isKnownCache,
  isNextStatic,
  isProductPhoto,
} from "../features/pwa/cache-rules";
import { NOTIFICATION_BADGE, NOTIFICATION_ICON, parsePushPayload, safePath } from "../features/pwa/push-payload";

// Service worker do daLavra (Fase 10). As regras de cache estão em src/features/pwa/cache-rules.ts.
// Nunca vai para a cache: respostas com sessão, /painel, /api, /pedidos, /perfil, /vender, /cesta,
// /entrar, /auth, chamadas ao Supabase (REST, Auth, Realtime) e URLs assinadas.
// Este ficheiro é compilado pelo esbuild (src/app/serwist/[path]/route.ts): sem `process.env.*`
// além de NODE_ENV e sem imports com «@/».

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const ORIGIN = self.location.origin;
const DAY = 24 * 60 * 60;

type CookieStoreLike = { getAll(): Promise<{ name: string }[]> };

/** Há cookie de sessão do Supabase? Só se sabe onde existe CookieStore (Chrome, Safari 18.4+). */
async function sessionCookiePresent(): Promise<boolean> {
  const store = (self as unknown as { cookieStore?: CookieStoreLike }).cookieStore;
  if (!store) return false;
  try {
    return hasSupabaseSessionCookie((await store.getAll()).map((c) => c.name));
  } catch {
    return false;
  }
}

/** Recusa guardar o que canCache() não deixa (sessão, privados, assinados, não-200). */
function privacyPlugin({ checkCookies = false } = {}): SerwistPlugin {
  return {
    cacheWillUpdate: async ({ request, response }) => {
      const ok = canCache({
        url: request.url,
        origin: ORIGIN,
        method: request.method,
        status: response.status,
        cacheControl: response.headers.get("cache-control"),
        session: response.headers.get(SESSION_HEADER),
        sessionCookie: checkCookies ? await sessionCookiePresent() : false,
      });
      return ok ? response : null;
    },
  };
}

/**
 * Cache-first para fotos. Um <img> de outra origem pede em `no-cors` e a resposta seria opaca
 * (sem estado, e o browser conta-a como vários MB na quota): pede-se em `cors`, que o Storage do
 * Supabase aceita. Se falhar, a foto aparece na mesma, mas não fica guardada.
 */
class PhotoCacheFirst extends Strategy {
  protected async _handle(request: Request, handler: StrategyHandler): Promise<Response | undefined> {
    const cached = await handler.cacheMatch(request);
    if (cached) return cached;
    if (request.mode === "no-cors" && new URL(request.url).origin !== ORIGIN) {
      try {
        return await handler.fetchAndCachePut(new Request(request.url, { mode: "cors", credentials: "omit" }));
      } catch {
        return handler.fetch(request);
      }
    }
    return handler.fetchAndCachePut(request);
  }
}

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: { cleanupOutdatedCaches: true },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Páginas do catálogo: rede primeiro; ao fim de 3 s ou sem rede, a cópia guardada (só sem sessão).
    {
      matcher: ({ request, url, sameOrigin }) => sameOrigin && request.mode === "navigate" && isCatalogPage(url.pathname),
      handler: new NetworkFirst({
        cacheName: CACHE_NAMES.pages,
        networkTimeoutSeconds: 3,
        matchOptions: { ignoreVary: true },
        plugins: [privacyPlugin({ checkCookies: true }), new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 7 * DAY, purgeOnQuotaError: true })],
      }),
    },
    // Outras páginas (com sessão ou ações): só rede. Sem rede, a página /~offline (fallbacks).
    {
      matcher: ({ request, sameOrigin }) => sameOrigin && request.mode === "navigate",
      handler: new NetworkOnly(),
    },
    // Fotos: produtos (bucket público), categorias e campo do início. Até 80, durante 30 dias.
    {
      matcher: ({ url }) => isProductPhoto(url) || isAppPhoto(url, ORIGIN),
      handler: new PhotoCacheFirst({
        cacheName: CACHE_NAMES.photos,
        matchOptions: { ignoreVary: true },
        plugins: [
          privacyPlugin(),
          new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 30 * DAY, maxAgeFrom: "last-used", purgeOnQuotaError: true }),
        ],
      }),
    },
    // Poppins (next/font, nome com hash).
    {
      matcher: ({ url }) => isFont(url, ORIGIN),
      handler: new CacheFirst({
        cacheName: CACHE_NAMES.fonts,
        plugins: [privacyPlugin(), new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 365 * DAY })],
      }),
    },
    // JS e CSS do Next (nome com hash): o que não está no precache fica à medida que se usa.
    {
      matcher: ({ url }) => isNextStatic(url, ORIGIN),
      handler: new CacheFirst({
        cacheName: CACHE_NAMES.static,
        plugins: [
          privacyPlugin(),
          new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * DAY, maxAgeFrom: "last-used", purgeOnQuotaError: true }),
        ],
      }),
    },
    // Tudo o resto (API, Supabase, RSC, URLs assinadas) não passa pelo service worker.
  ],
  fallbacks: {
    entries: [{ url: "/~offline", matcher: ({ request }) => request.destination === "document" }],
  },
});

// Apaga caches que este service worker não conhece (versões antigas, a defaultCache inicial).
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => !isKnownCache(name)).map((name) => caches.delete(name)))),
  );
});

// Avisos (web-push). O servidor manda { title, body, url, tag } — ver /api/push/dispatch.
self.addEventListener("push", (event) => {
  let raw: unknown = null;
  try {
    raw = event.data?.json();
  } catch {
    raw = { body: event.data?.text() };
  }
  const payload = parsePushPayload(raw);
  // `renotify` volta a avisar quando chega outro aviso do mesmo pedido (não está nos tipos do TS).
  const options: NotificationOptions & { renotify?: boolean } = {
    body: payload.body,
    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_BADGE,
    tag: payload.tag,
    renotify: true,
    lang: "pt",
    data: { url: payload.url },
  };
  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Tocar no aviso: foca a janela que já está nesse endereço, ou leva uma janela aberta até lá, ou abre uma.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(safePath((event.notification.data as { url?: unknown } | null)?.url), ORIGIN).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const same = windows.find((w) => w.url === target);
      if (same) {
        await same.focus();
        return;
      }
      const open = windows.find((w) => new URL(w.url).origin === ORIGIN);
      if (open) {
        try {
          await open.focus();
          await open.navigate(target);
          return;
        } catch {
          // Janela não controlada por este service worker: abre uma nova.
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

// O serviço de avisos renovou a subscrição (acontece sobretudo no Firefox): grava a nova.
self.addEventListener("pushsubscriptionchange", (event) => {
  const options = event.oldSubscription?.options;
  if (!options) return;
  event.waitUntil(
    (async () => {
      const subscription = await self.registration.pushManager.subscribe(options);
      await fetch("/api/push/subscribe", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
    })().catch(() => undefined),
  );
});

serwist.addEventListeners();
