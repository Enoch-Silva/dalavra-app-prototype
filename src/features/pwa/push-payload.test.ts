import { describe, expect, it } from "vitest";
import { buildPushPayload, parsePushPayload, safePath, tagFromUrl } from "./push-payload";

describe("tagFromUrl", () => {
  it("tira a referência do pedido do url", () => {
    expect(tagFromUrl("/pedidos/TD-1042")).toBe("TD-1042");
    expect(tagFromUrl("/painel/pedidos/TD-1042")).toBe("TD-1042");
    expect(tagFromUrl("/pedidos/TD-1042/")).toBe("TD-1042");
    expect(tagFromUrl("/pedidos/TD-1042?separador=chat#fim")).toBe("TD-1042");
  });

  it("sem pedido no url devolve null", () => {
    expect(tagFromUrl("/pedidos")).toBeNull();
    expect(tagFromUrl("/")).toBeNull();
    expect(tagFromUrl("")).toBeNull();
    expect(tagFromUrl(null)).toBeNull();
    expect(tagFromUrl("/pedidos/enviados/abc/mais")).toBeNull();
  });
});

describe("buildPushPayload", () => {
  it("usa a referência como tag", () => {
    expect(buildPushPayload({ title: "Pagamento confirmado", body: "O produtor confirmou.", url: "/pedidos/TD-7" })).toEqual({
      title: "Pagamento confirmado",
      body: "O produtor confirmou.",
      url: "/pedidos/TD-7",
      tag: "TD-7",
    });
  });

  it("sem referência usa a tag geral", () => {
    expect(buildPushPayload({ title: "a", body: "b", url: "/" }).tag).toBe("dalavra");
  });
});

describe("parsePushPayload", () => {
  it("aceita só caminhos internos", () => {
    expect(parsePushPayload({ title: "x", url: "https://mau.exemplo/x" }).url).toBe("/");
    expect(parsePushPayload({ title: "x", url: "//mau.exemplo/x" }).url).toBe("/");
    expect(safePath("/pedidos/TD-1")).toBe("/pedidos/TD-1");
  });

  it("tem valores por omissão", () => {
    expect(parsePushPayload(null)).toEqual({ title: "daLavra", body: "", url: "/", tag: "dalavra" });
    expect(parsePushPayload({ title: "Nova mensagem", body: "Olá", url: "/pedidos/TD-9" })).toEqual({
      title: "Nova mensagem",
      body: "Olá",
      url: "/pedidos/TD-9",
      tag: "TD-9",
    });
  });
});
