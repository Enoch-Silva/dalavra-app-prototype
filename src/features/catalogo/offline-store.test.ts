import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  RECENT_KEY,
  RECENT_MAX,
  parseRecent,
  pushRecent,
  rememberCatalogTime,
  rememberProduct,
  useCatalogSavedAt,
  useRecentlyViewed,
} from "./offline-store";
import type { CatalogProduct } from "./types";

const product = (id: string, name = `Produto ${id}`): CatalogProduct => ({
  id,
  name,
  price: 1500,
  unit: "kg",
  stock: 10,
  deliveryAvailable: true,
  producerDelivers: true,
  producerId: "p1",
  producerName: "Quinta Nova Esperança",
  municipality: "Viana",
  imagePath: `p1/${id}/foto.webp`,
  createdAt: "2026-12-24T10:00:00+00:00",
});

beforeEach(() => localStorage.clear());

describe("pushRecent", () => {
  it("põe o último aberto à frente, sem repetidos", () => {
    let list = pushRecent([], product("a"), 1);
    list = pushRecent(list, product("b"), 2);
    list = pushRecent(list, product("a", "Novo nome"), 3);
    expect(list.map((p) => [p.id, p.viewedAt])).toEqual([
      ["a", 3],
      ["b", 2],
    ]);
    expect(list[0].name).toBe("Novo nome");
  });

  it(`guarda no máximo ${RECENT_MAX}`, () => {
    let list = pushRecent([], product("x0"), 0);
    for (let i = 1; i < 20; i++) list = pushRecent(list, product(`x${i}`), i);
    expect(list).toHaveLength(RECENT_MAX);
    expect(list[0].id).toBe("x19");
  });
});

describe("parseRecent", () => {
  it("ignora JSON estragado e entradas incompletas", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("{")).toEqual([]);
    expect(parseRecent(JSON.stringify({ a: 1 }))).toEqual([]);
    const ok = { ...product("a"), viewedAt: 1 };
    expect(parseRecent(JSON.stringify([ok, { id: "b" }, null]))).toEqual([ok]);
  });
});

describe("guardar no telemóvel", () => {
  it("rememberProduct atualiza «Vistos recentemente»", () => {
    const { result } = renderHook(() => useRecentlyViewed());
    expect(result.current).toEqual([]);
    act(() => rememberProduct(product("a")));
    act(() => rememberProduct(product("b")));
    expect(result.current.map((p) => p.id)).toEqual(["b", "a"]);
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toHaveLength(2);
  });

  it("guarda a hora a que a lista foi carregada", () => {
    const { result } = renderHook(() => useCatalogSavedAt());
    expect(result.current).toBeNull();
    act(() => rememberCatalogTime("2026-12-24T09:32:00.000Z"));
    expect(result.current).toBe("2026-12-24T09:32:00.000Z");
  });
});
