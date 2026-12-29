import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createSerwistRoute } from "@serwist/turbopack";
import { essentialChunks, PRECACHED_PUBLIC, selectPrecache } from "@/features/pwa/precache";

const DIST_DIR = ".next";

function read(file: string): string | null {
  try {
    return readFileSync(path.join(process.cwd(), file), "utf-8");
  } catch {
    return null;
  }
}

function readJson<T>(file: string): T | null {
  const text = read(file);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

// Versão da página sem rede no precache. Tem de mudar sempre que o HTML dela muda (texto ou
// nomes dos chunks, que mudam também com as variáveis NEXT_PUBLIC_*): commit + manifestos da build.
function offlineRevision(): string {
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
    "";
  const parts = [`${DIST_DIR}/build-manifest.json`, `${DIST_DIR}/server/app/~offline/page_client-reference-manifest.js`, "src/app/~offline/page.tsx"]
    .map(read)
    .filter((p): p is string => p !== null);
  if (!commit && parts.length === 0) return "dev";
  return createHash("sha256").update([commit, ...parts].join("\n")).digest("hex").slice(0, 16);
}

const route = createSerwistRoute({
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
  additionalPrecacheEntries: [{ url: "/~offline", revision: offlineRevision() }],
  // Só o essencial: sem as fotos de public/ (categorias, campo) e sem o JS das outras rotas.
  globPatterns: [`${DIST_DIR}/static/**/*.{js,css,woff2}`, ...PRECACHED_PUBLIC],
  manifestTransforms: [
    (entries) => {
      const essential = essentialChunks({
        buildManifest: readJson(`${DIST_DIR}/build-manifest.json`),
        offlineClientManifest: read(`${DIST_DIR}/server/app/~offline/page_client-reference-manifest.js`),
      });
      return { manifest: selectPrecache(entries, DIST_DIR, essential), warnings: [] };
    },
  ],
});

// Com Cache Components não se exportam `dynamic`, `dynamicParams` nem `revalidate`.
export const { generateStaticParams, GET } = route;
