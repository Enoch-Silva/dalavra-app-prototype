import { describe, expect, it } from "vitest";
import { cursorFilter, decodeCursor, encodeCursor, orderColumns, paginate, type Cursor, type CursorRow } from "./cursor";

const ID_A = "0b5a6d3e-1f2a-4c3b-9d4e-5f6a7b8c9d0e";
const ID_B = "ffffffff-1f2a-4c3b-9d4e-5f6a7b8c9d0e";
const TS = "2026-12-24T10:00:00.123456+00:00";

const row = (id: string, created_at: string, price: number): CursorRow => ({ id, created_at, price });

describe("encodeCursor / decodeCursor", () => {
  it("ida e volta para «Mais recentes» com (created_at, id)", () => {
    const token = encodeCursor("recentes", row(ID_A, TS, 1500));
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor("recentes", token)).toEqual({ v: TS, id: ID_A });
  });

  it("ida e volta para as ordenações por preço com (price, id)", () => {
    const asc = encodeCursor("preco-asc", row(ID_B, TS, 900));
    const desc = encodeCursor("preco-desc", row(ID_B, TS, 900));
    expect(decodeCursor("preco-asc", asc)).toEqual({ v: 900, id: ID_B });
    expect(decodeCursor("preco-desc", desc)).toEqual({ v: 900, id: ID_B });
  });

  it("recusa o cursor de outra ordenação", () => {
    expect(decodeCursor("preco-asc", encodeCursor("recentes", row(ID_A, TS, 1)))).toBeNull();
    expect(decodeCursor("recentes", encodeCursor("preco-desc", row(ID_A, TS, 1)))).toBeNull();
  });

  it("recusa cursores estragados ou que tentem injetar filtros", () => {
    const forge = (data: unknown) => btoa(JSON.stringify(data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(decodeCursor("recentes", null)).toBeNull();
    expect(decodeCursor("recentes", "")).toBeNull();
    expect(decodeCursor("recentes", "não é base64!")).toBeNull();
    expect(decodeCursor("recentes", forge({ a: 1 }))).toBeNull();
    expect(decodeCursor("recentes", forge(["recentes", `${TS}",id.gt.0`, ID_A]))).toBeNull();
    expect(decodeCursor("recentes", forge(["recentes", TS, "1,id.gt.2"]))).toBeNull();
    expect(decodeCursor("preco-asc", forge(["preco-asc", "900", ID_A]))).toBeNull();
    expect(decodeCursor("preco-asc", forge(["preco-asc", 1.5, ID_A]))).toBeNull();
    expect(decodeCursor("preco-asc", forge(["preco-asc", -1, ID_A]))).toBeNull();
  });
});

describe("cursorFilter e orderColumns", () => {
  it("«Mais recentes»: depois de (created_at desc, id asc), a ordem do índice products_catalog", () => {
    expect(cursorFilter("recentes", { v: TS, id: ID_A })).toBe(
      `created_at.lt."${TS}",and(created_at.eq."${TS}",id.gt.${ID_A})`,
    );
    expect(orderColumns("recentes")).toEqual([
      { column: "created_at", ascending: false },
      { column: "id", ascending: true },
    ]);
  });

  it("preço crescente e decrescente, com desempate pelo id no mesmo sentido", () => {
    expect(cursorFilter("preco-asc", { v: 900, id: ID_A })).toBe(`price.gt.900,and(price.eq.900,id.gt.${ID_A})`);
    expect(cursorFilter("preco-desc", { v: 900, id: ID_A })).toBe(`price.lt.900,and(price.eq.900,id.lt.${ID_A})`);
    expect(orderColumns("preco-asc").map((o) => o.ascending)).toEqual([true, true]);
    expect(orderColumns("preco-desc").map((o) => o.ascending)).toEqual([false, false]);
  });
});

describe("paginate", () => {
  const rows = Array.from({ length: 5 }, (_, i) =>
    row(`0b5a6d3e-1f2a-4c3b-9d4e-5f6a7b8c9d0${i}`, `2026-12-2${4 - i}T10:00:00+00:00`, 100 * (i + 1)),
  );

  it("sem a linha extra não há página seguinte", () => {
    expect(paginate(rows.slice(0, 3), 3, "recentes")).toEqual({ rows: rows.slice(0, 3), nextCursor: null });
  });

  it("com a linha extra, corta e aponta o cursor para a última linha mostrada", () => {
    const page = paginate(rows.slice(0, 4), 3, "preco-asc");
    expect(page.rows).toHaveLength(3);
    expect(decodeCursor("preco-asc", page.nextCursor)).toEqual({ v: 300, id: rows[2].id });
  });

  it("simula o «Ver mais» até ao fim sem repetir nem saltar linhas", () => {
    // Ordem «Mais recentes»: created_at desc, id asc. Três linhas com a mesma hora.
    const all = [
      row("00000000-0000-4000-8000-000000000005", "2026-12-24T10:00:00+00:00", 1),
      row("00000000-0000-4000-8000-000000000003", "2026-12-24T09:00:00+00:00", 1),
      row("00000000-0000-4000-8000-000000000004", "2026-12-24T09:00:00+00:00", 1),
      row("00000000-0000-4000-8000-000000000006", "2026-12-24T09:00:00+00:00", 1),
      row("00000000-0000-4000-8000-000000000002", "2026-12-23T09:00:00+00:00", 1),
      row("00000000-0000-4000-8000-000000000001", "2026-12-22T09:00:00+00:00", 1),
    ];
    const after = (c: Cursor | null) =>
      all.filter((r) => !c || r.created_at < String(c.v) || (r.created_at === c.v && r.id > c.id));
    const seen: string[] = [];
    let token: string | null = null;
    do {
      const c: Cursor | null = token ? decodeCursor("recentes", token) : null;
      const page: { rows: CursorRow[]; nextCursor: string | null } = paginate(after(c).slice(0, 3), 2, "recentes");
      seen.push(...page.rows.map((r) => r.id));
      token = page.nextCursor;
    } while (token);
    expect(seen).toEqual(all.map((r) => r.id));
  });
});
