// Que ficheiros da build entram no precache do service worker. Usado por src/app/serwist/[path]/route.ts.
// Só o essencial para a página /~offline abrir sem rede e com estilo: o JS de arranque do Next,
// o JS do layout e da página /~offline, o CSS, a Poppins pré-carregada e os ícones dos avisos.
// O resto (JS de outras rotas, fotos) vai para a cache à medida que se usa.

export type PrecacheEntry = { url: string; revision?: string | null; size?: number; integrity?: string };

/** Ícones usados pelos avisos (o 192 também é o ícone da app). */
export const PRECACHED_PUBLIC = ["public/icons/icon-192.png", "public/icons/badge-96.png"];

function basename(file: string) {
  const i = file.lastIndexOf("/");
  return i === -1 ? file : file.slice(i + 1);
}

/**
 * Nomes dos chunks de que a página /~offline precisa:
 * `rootMainFiles` do build-manifest.json (sem os polyfills para browsers antigos) e os chunks
 * referidos no client-reference-manifest da página (o layout com os Providers e a própria página).
 * Devolve null se faltar informação: nesse caso fica todo o JS (mais pesado, mas seguro).
 */
export function essentialChunks(input: {
  buildManifest: { rootMainFiles?: string[]; polyfillFiles?: string[] } | null;
  offlineClientManifest: string | null;
}): Set<string> | null {
  const root = input.buildManifest?.rootMainFiles;
  if (!root?.length || !input.offlineClientManifest) return null;
  const polyfills = new Set((input.buildManifest?.polyfillFiles ?? []).map(basename));
  const fromPage = [...input.offlineClientManifest.matchAll(/["']([^"'\s]+\.(?:js|css))["']/g)].map((m) => basename(m[1]));
  // O formato deste ficheiro é interno do Next: se não se reconhecer nada, fica todo o JS.
  if (fromPage.length === 0) return null;
  const names = new Set<string>([...root.map(basename), ...fromPage]);
  for (const p of polyfills) names.delete(p);
  return names;
}

/**
 * Filtra as entradas do precache (caminhos ainda relativos ao projeto, ex.: `.next/static/chunks/a.js`).
 * Fica: o CSS, a Poppins pré-carregada (`*.p.*.woff2`), o JS essencial e os ícones dos avisos.
 */
export function selectPrecache<T extends PrecacheEntry>(entries: T[], distDir: string, essential: Set<string> | null): T[] {
  const staticDir = `${distDir.replace(/\/?$/, "/")}static/`;
  return entries.filter((e) => {
    if (PRECACHED_PUBLIC.includes(e.url)) return true;
    if (!e.url.startsWith(staticDir)) return false;
    const name = basename(e.url);
    if (name.endsWith(".css")) return true;
    if (name.endsWith(".woff2")) return /\.p\./.test(name);
    if (name.endsWith(".js")) {
      // Manifestos do router de páginas antigas: não são precisos no App Router.
      if (/^_(buildManifest|ssgManifest|clientMiddlewareManifest)\.js$/.test(name)) return false;
      return essential ? essential.has(name) : true;
    }
    return false;
  });
}
