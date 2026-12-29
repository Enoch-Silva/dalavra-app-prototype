import { describe, expect, it } from "vitest";
import { formatItem, formatKz, formatNumber, formatPhone, formatUnit, initials, nationalPhone, normalizePhone } from "./format";

describe("formatKz", () => {
  it("agrupa milhares com ponto", () => {
    expect(formatKz(1500)).toBe("1.500 Kz");
    expect(formatKz(300)).toBe("300 Kz");
    expect(formatKz(10000)).toBe("10.000 Kz");
    expect(formatKz(1234567)).toBe("1.234.567 Kz");
    expect(formatKz(0)).toBe("0 Kz");
  });
  it("nunca mostra casas decimais", () => {
    expect(formatNumber(1500.9)).toBe("1.500");
  });
});

describe("unidades", () => {
  it("formatUnit e formatItem", () => {
    expect(formatUnit("kg")).toBe("/kg");
    expect(formatUnit("molho")).toBe("/molho");
    expect(formatItem("Tomate", 2, "kg")).toBe("Tomate 2 kg");
  });
});

describe("telefones", () => {
  it("normaliza números angolanos", () => {
    expect(normalizePhone("923 456 789")).toBe("+244923456789");
    expect(normalizePhone("+244 923 456 789")).toBe("+244923456789");
    expect(normalizePhone("00244923456789")).toBe("+244923456789");
    expect(normalizePhone("823456789")).toBeNull();
    expect(normalizePhone("92345678")).toBeNull();
  });
  it("formata para mostrar", () => {
    expect(formatPhone("+244900000303")).toBe("+244 900 000 303");
    expect(nationalPhone("+244900000303")).toBe("900 000 303");
  });
});

describe("initials", () => {
  it("usa as duas primeiras palavras", () => {
    expect(initials("Ana Domingos")).toBe("AD");
    expect(initials("Quinta Nova Esperança")).toBe("QN");
    expect(initials("Horta do Sr. Manuel")).toBe("HM");
    expect(initials("Ana")).toBe("AN");
    expect(initials("")).toBe("?");
  });
});
