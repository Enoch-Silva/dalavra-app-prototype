import { describe, expect, it } from "vitest";
import { addressSchema, loginSchema, newPasswordSchema, phoneSchema, profileSchema, signupMetadata, signupSchema } from "./schemas";

const firstError = (r: { success: boolean; error?: { issues: { message: string; path: PropertyKey[] }[] } }) =>
  r.error?.issues[0]?.message;

describe("phoneSchema", () => {
  it("normaliza para +2449XXXXXXXX", () => {
    expect(phoneSchema.parse("923 456 789")).toBe("+244923456789");
    expect(phoneSchema.parse("+244 923456789")).toBe("+244923456789");
    expect(phoneSchema.parse("00244923456789")).toBe("+244923456789");
    expect(phoneSchema.parse("  900-000-303 ")).toBe("+244900000303");
  });

  it("recusa números que não são telemóveis angolanos", () => {
    expect(firstError(phoneSchema.safeParse(""))).toBe("Indique o número de telemóvel.");
    expect(phoneSchema.safeParse("823 456 789").success).toBe(false);
    expect(phoneSchema.safeParse("92345678").success).toBe(false);
    expect(phoneSchema.safeParse("+351 912 345 678").success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("e-mail válido e palavra-passe preenchida", () => {
    expect(loginSchema.parse({ email: " ana@exemplo.ao ", password: "x" })).toEqual({ email: "ana@exemplo.ao", password: "x" });
    expect(firstError(loginSchema.safeParse({ email: "", password: "x" }))).toBe("Indique o e-mail.");
    expect(firstError(loginSchema.safeParse({ email: "ana", password: "x" }))).toBe("Indique um e-mail válido.");
    expect(firstError(loginSchema.safeParse({ email: "ana@exemplo.ao", password: "" }))).toBe("Indique a palavra-passe.");
  });
});

describe("signupSchema", () => {
  const valid = { full_name: " Ana Domingos ", phone: "923 456 789", email: "ana@exemplo.ao", password: "segredo123", terms: true };

  it("sai pronto para o options.data do signUp", () => {
    const data = signupSchema.parse(valid);
    expect(data).toEqual({ full_name: "Ana Domingos", phone: "+244923456789", email: "ana@exemplo.ao", password: "segredo123", terms: true });
    expect(signupMetadata(data)).toEqual({ full_name: "Ana Domingos", phone: "+244923456789", terms: true });
  });

  it("exige os termos", () => {
    expect(firstError(signupSchema.safeParse({ ...valid, terms: false }))).toBe("Aceite os termos para continuar.");
  });

  it("palavra-passe com pelo menos 8 caracteres", () => {
    expect(firstError(signupSchema.safeParse({ ...valid, password: "1234567" }))).toBe("Use pelo menos 8 caracteres.");
    expect(newPasswordSchema.safeParse({ password: "12345678" }).success).toBe(true);
  });

  it("nome com pelo menos 2 letras", () => {
    expect(firstError(signupSchema.safeParse({ ...valid, full_name: " A " }))).toBe("Indique o nome completo.");
  });
});

describe("profileSchema", () => {
  it("aceita o telefone já formatado que aparece no campo", () => {
    expect(profileSchema.parse({ full_name: "Ana", phone: "+244 900 000 303" })).toEqual({ full_name: "Ana", phone: "+244900000303" });
  });
});

describe("addressSchema", () => {
  const valid = { label: "Casa", street: "Rua 12, Casa 34, Kikuxi", municipality_id: "101", reference: "" };

  it("converte o município e põe a referência vazia a null", () => {
    expect(addressSchema.parse(valid)).toEqual({ label: "Casa", street: "Rua 12, Casa 34, Kikuxi", municipality_id: 101, reference: null });
    expect(addressSchema.parse({ ...valid, reference: "  portão verde " }).reference).toBe("portão verde");
  });

  it("segue os limites da tabela addresses", () => {
    expect(addressSchema.safeParse({ ...valid, label: "" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...valid, label: "x".repeat(41) }).success).toBe(false);
    expect(addressSchema.safeParse({ ...valid, street: "R1" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...valid, reference: "x".repeat(201) }).success).toBe(false);
    expect(firstError(addressSchema.safeParse({ ...valid, municipality_id: "" }))).toBe("Escolha o município.");
  });
});
