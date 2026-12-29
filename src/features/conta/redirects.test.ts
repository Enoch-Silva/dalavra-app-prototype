import { describe, expect, it } from "vitest";
import {
  afterAuthPath,
  authHref,
  confirmRedirectUrl,
  defaultNextFor,
  isEmailOtpType,
  resolveConfirmNext,
  withQuery,
} from "./redirects";

const SITE = "https://dalavra.ao";

describe("afterAuthPath", () => {
  it("aceita caminhos internos", () => {
    expect(afterAuthPath("/cesta")).toBe("/cesta");
    expect(afterAuthPath("/pedidos/TD-1043?x=1")).toBe("/pedidos/TD-1043?x=1");
  });

  it("recusa endereços externos e truques com barras", () => {
    expect(afterAuthPath("https://mau.example/roubar")).toBe("/");
    expect(afterAuthPath("//mau.example")).toBe("/");
    expect(afterAuthPath("/\\mau.example")).toBe("/");
    expect(afterAuthPath("javascript:alert(1)")).toBe("/");
    expect(afterAuthPath("cesta")).toBe("/");
  });

  it("não volta às páginas de acesso", () => {
    expect(afterAuthPath("/entrar")).toBe("/");
    expect(afterAuthPath("/entrar?next=/cesta")).toBe("/");
    expect(afterAuthPath("/criar-conta")).toBe("/");
    expect(afterAuthPath("/auth/confirm?next=/x")).toBe("/");
    expect(afterAuthPath("/entrada-nova")).toBe("/entrada-nova");
  });

  it("usa o fallback quando falta", () => {
    expect(afterAuthPath(null, "/perfil")).toBe("/perfil");
    expect(afterAuthPath("", "/perfil")).toBe("/perfil");
  });
});

describe("resolveConfirmNext", () => {
  const origins = [SITE];

  it("caminho por omissão conforme o tipo de link", () => {
    expect(defaultNextFor("recovery")).toBe("/nova-palavra-passe");
    expect(defaultNextFor("email_change")).toBe("/perfil");
    expect(defaultNextFor("email")).toBe("/");
    expect(resolveConfirmNext(null, origins, "recovery")).toBe("/nova-palavra-passe");
  });

  it("aceita caminhos internos", () => {
    expect(resolveConfirmNext("/cesta", origins, "email")).toBe("/cesta");
    expect(resolveConfirmNext("/nova-palavra-passe", origins, "recovery")).toBe("/nova-palavra-passe");
  });

  it("desembrulha o {{ .RedirectTo }} do próprio site", () => {
    expect(resolveConfirmNext(`${SITE}/auth/confirm?next=%2Fcesta`, origins, "email")).toBe("/cesta");
    expect(resolveConfirmNext(`${SITE}/auth/confirm?next=/pedidos`, origins, "email")).toBe("/pedidos");
    expect(resolveConfirmNext("/auth/confirm?next=/cesta", origins, "email")).toBe("/cesta");
  });

  it("o Site URL sozinho (quando o Supabase recusa o redirect) vai para o início", () => {
    expect(resolveConfirmNext(SITE, origins, "email")).toBe("/");
  });

  it("recusa outras origens e links em ciclo", () => {
    expect(resolveConfirmNext("https://mau.example/auth/confirm?next=/cesta", origins, "email")).toBe("/");
    expect(resolveConfirmNext("//mau.example", origins, "email")).toBe("/");
    expect(resolveConfirmNext(`${SITE}/auth/confirm?next=https://mau.example`, origins, "email")).toBe("/");
    expect(resolveConfirmNext(`${SITE}/auth/confirm?next=/auth/confirm`, origins, "email")).toBe("/");
    expect(resolveConfirmNext("lixo", origins, "recovery")).toBe("/nova-palavra-passe");
  });
});

describe("isEmailOtpType", () => {
  it("só os tipos do Supabase", () => {
    expect(isEmailOtpType("email")).toBe(true);
    expect(isEmailOtpType("recovery")).toBe(true);
    expect(isEmailOtpType("email_change")).toBe(true);
    expect(isEmailOtpType("sms")).toBe(false);
    expect(isEmailOtpType(null)).toBe(false);
  });
});

describe("confirmRedirectUrl", () => {
  it("passa sempre por /auth/confirm com o next codificado", () => {
    expect(confirmRedirectUrl(SITE, "/cesta")).toBe(`${SITE}/auth/confirm?next=%2Fcesta`);
    expect(confirmRedirectUrl(`${SITE}/`, "/nova-palavra-passe")).toBe(`${SITE}/auth/confirm?next=%2Fnova-palavra-passe`);
  });
});

describe("withQuery", () => {
  it("junta a morada e o produtor ao caminho de volta", () => {
    expect(withQuery("/cesta", { morada: "a1", produtor: "p1" })).toBe("/cesta?morada=a1&produtor=p1");
  });

  it("mantém os parâmetros que já existem e substitui os repetidos", () => {
    expect(withQuery("/cesta?x=1&morada=velha", { morada: "nova" })).toBe("/cesta?x=1&morada=nova");
  });

  it("null apaga", () => {
    expect(withQuery("/cesta?morada=a1", { morada: null })).toBe("/cesta");
  });
});

describe("authHref", () => {
  it("leva o next entre entrar e criar conta", () => {
    expect(authHref("/criar-conta", "/cesta")).toBe("/criar-conta?next=%2Fcesta");
    expect(authHref("/entrar", null)).toBe("/entrar");
    expect(authHref("/entrar", "/")).toBe("/entrar");
    expect(authHref("/entrar", "https://mau.example")).toBe("/entrar");
  });
});
