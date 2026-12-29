import { describe, expect, it } from "vitest";
import { addDays, formatChatDay, formatLongDate, formatRelativeDay, formatTime, formatWhen, isWindowOver, luandaDate, quickDayLabel, quickDays, todayISO } from "./dates";

// 21 nov 2026 é um sábado.
const NOW = new Date("2026-11-21T09:32:00Z"); // 10:32 em Luanda

describe("datas em Africa/Luanda", () => {
  it("formatLongDate", () => {
    expect(formatLongDate("2026-11-21")).toBe("Sábado, 21 nov");
    expect(formatLongDate("2026-11-19")).toBe("Quinta, 19 nov");
  });
  it("hoje segue o fuso de Luanda, não o UTC", () => {
    // 23:30 UTC de dia 20 já é dia 21 em Luanda (UTC+1)
    expect(luandaDate(new Date("2026-11-20T23:30:00Z"))).toBe("2026-11-21");
    expect(todayISO(NOW)).toBe("2026-11-21");
  });
  it("hora", () => {
    expect(formatTime(NOW)).toBe("10:32");
  });
  it("formatWhen", () => {
    expect(formatWhen(NOW, NOW)).toBe("Hoje, 10:32");
    expect(formatWhen(new Date("2026-11-20T16:05:00Z"), NOW)).toBe("Ontem, 17:05");
    expect(formatWhen(new Date("2026-11-08T12:00:00Z"), NOW)).toBe("8 nov");
  });
  it("dias relativos", () => {
    expect(formatRelativeDay("2026-11-21", NOW)).toBe("hoje");
    expect(formatRelativeDay("2026-11-22", NOW, true)).toBe("Amanhã");
    expect(formatRelativeDay("2026-11-25", NOW)).toBe("Quarta, 25 nov");
    expect(formatChatDay(NOW, NOW)).toBe("Hoje");
  });
  it("addDays atravessa meses e anos", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("quickDays começa hoje e salta o domingo (design 18)", () => {
    expect(quickDays(new Date("2026-11-20T09:00:00Z"))).toEqual(["2026-11-20", "2026-11-21", "2026-11-23"]);
    expect(quickDays(NOW)).toEqual(["2026-11-21", "2026-11-23", "2026-11-24"]);
    expect(quickDays(new Date("2026-11-22T09:00:00Z"))).toEqual(["2026-11-22", "2026-11-23", "2026-11-24"]);
    expect(quickDayLabel("2026-11-21", NOW)).toBe("Hoje, sáb 21");
    expect(quickDayLabel("2026-11-23", NOW)).toBe("Seg 23");
  });
  it("isWindowOver só fecha os horários de hoje que já acabaram", () => {
    expect(isWindowOver("2026-11-21", "8h–10h", NOW)).toBe(true); // são 10:32
    expect(isWindowOver("2026-11-21", "10h–12h", NOW)).toBe(false);
    expect(isWindowOver("2026-11-23", "8h–10h", NOW)).toBe(false);
  });
});
