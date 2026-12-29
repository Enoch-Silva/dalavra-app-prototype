import { describe, expect, it } from "vitest";
import { essentialChunks, selectPrecache, type PrecacheEntry } from "./precache";

const buildManifest = {
  polyfillFiles: ["static/chunks/polyfill.js"],
  rootMainFiles: ["static/chunks/main.js", "static/chunks/react.js", "static/chunks/turbopack-x.js"],
};
// Excerto com o formato do client-reference-manifest do Next 16.
const offlineClientManifest = `(() => {
const p0 = "/_next/static/chunks/", p1 = "server/chunks/ssr/", p2 = "static/chunks/";
const s = [p0+"layout.js",p1+"[root-of-the-server]__x._.js",p0+"link.js",p2+"app.css"];
})()`;

function entry(url: string): PrecacheEntry {
  return { url, revision: null, size: 1 };
}

const entries = [
  entry(".next/static/chunks/main.js"),
  entry(".next/static/chunks/react.js"),
  entry(".next/static/chunks/turbopack-x.js"),
  entry(".next/static/chunks/layout.js"),
  entry(".next/static/chunks/link.js"),
  entry(".next/static/chunks/painel.js"),
  entry(".next/static/chunks/polyfill.js"),
  entry(".next/static/chunks/app.css"),
  entry(".next/static/BUILD/_buildManifest.js"),
  entry(".next/static/media/poppins-latin.p.abc.woff2"),
  entry(".next/static/media/poppins-devanagari.abc.woff2"),
  entry("public/categorias/legumes.jpg"),
  entry("public/campo-hero.jpg"),
  entry("public/icons/icon-192.png"),
  entry("public/icons/badge-96.png"),
  entry("public/icons/icon-512.png"),
];

describe("precache", () => {
  it("fica só o essencial para a página sem rede", () => {
    const essential = essentialChunks({ buildManifest, offlineClientManifest });
    const urls = selectPrecache(entries, ".next", essential).map((e) => e.url);
    expect(urls).toEqual([
      ".next/static/chunks/main.js",
      ".next/static/chunks/react.js",
      ".next/static/chunks/turbopack-x.js",
      ".next/static/chunks/layout.js",
      ".next/static/chunks/link.js",
      ".next/static/chunks/app.css",
      ".next/static/media/poppins-latin.p.abc.woff2",
      "public/icons/icon-192.png",
      "public/icons/badge-96.png",
    ]);
  });

  it("sem os manifestos da build fica todo o JS, mas nunca as fotos", () => {
    const essential = essentialChunks({ buildManifest: null, offlineClientManifest: null });
    expect(essential).toBeNull();
    const urls = selectPrecache(entries, ".next/", essential).map((e) => e.url);
    expect(urls).toContain(".next/static/chunks/painel.js");
    expect(urls).not.toContain("public/campo-hero.jpg");
    expect(urls).not.toContain("public/categorias/legumes.jpg");
    expect(urls).not.toContain(".next/static/BUILD/_buildManifest.js");
  });

  it("um manifesto da página que não se reconhece conta como em falta", () => {
    expect(essentialChunks({ buildManifest, offlineClientManifest: "nada" })).toBeNull();
  });
});
