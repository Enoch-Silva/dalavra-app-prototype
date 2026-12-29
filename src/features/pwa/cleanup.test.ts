import { afterEach, describe, expect, it, vi } from "vitest";
import { CACHE_NAMES } from "./cache-rules";
import { clearPrivateCaches, unsubscribePush } from "./cleanup";

describe("limpeza ao terminar sessão", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("apaga as caches privadas e mantém fotos, estáticos, fontes e precache", async () => {
    const names = [CACHE_NAMES.pages, CACHE_NAMES.photos, CACHE_NAMES.static, CACHE_NAMES.fonts, "serwist-precache-v2-https://dalavra.ao/", "apis", "cross-origin"];
    const deleted: string[] = [];
    vi.stubGlobal("caches", {
      keys: async () => names,
      delete: async (name: string) => {
        deleted.push(name);
        return true;
      },
    });
    await clearPrivateCaches();
    expect(deleted.sort()).toEqual([CACHE_NAMES.pages, "apis", "cross-origin"].sort());
  });

  it("nunca falha a saída", async () => {
    vi.stubGlobal("caches", {
      keys: async () => {
        throw new Error("indisponível");
      },
    });
    await expect(clearPrivateCaches()).resolves.toBeUndefined();
    await expect(unsubscribePush()).resolves.toBeUndefined();
  });
});
