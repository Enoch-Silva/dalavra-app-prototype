import type { MetadataRoute } from "next";

// Manifesto da PWA (Fase 10). O badge dos avisos (/icons/badge-96.png) é usado pelo service worker.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "daLavra",
    short_name: "daLavra",
    description: "Produtos frescos, direto de quem produz.",
    lang: "pt",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#F5F8F3",
    background_color: "#F5F8F3",
    categories: ["shopping", "food"],
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Atalhos ao manter o ícone premido (Android). Sem sessão, /pedidos leva a entrar e volta.
    shortcuts: [
      { name: "Os meus pedidos", short_name: "Pedidos", url: "/pedidos", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: "Cesta", short_name: "Cesta", url: "/cesta", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
