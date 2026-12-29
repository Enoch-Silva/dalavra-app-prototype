import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeSwitcher, ThemeToggle } from "@/components/ui/ThemeSwitcher";
import { isDark, setTheme } from "./theme";
import { THEME_BG, THEME_KEY, themeScript } from "./theme-script";

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root.dataset.tema = "auto";
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  document.head.innerHTML =
    '<meta name="theme-color" media="(prefers-color-scheme: light)" content=""><meta name="theme-color" media="(prefers-color-scheme: dark)" content="">';
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const colors = () => [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content);

describe("escolha do tema", () => {
  it("auto segue o sistema; claro e escuro não", () => {
    expect(isDark("auto", true)).toBe(true);
    expect(isDark("auto", false)).toBe(false);
    expect(isDark("claro", true)).toBe(false);
    expect(isDark("escuro", false)).toBe(true);
  });

  it("o script do <head> repõe a escolha guardada e ignora valores estranhos", () => {
    for (const [saved, expected] of [["escuro", "escuro"], ["claro", "claro"], ["roxo", "auto"], [null, "auto"]] as const) {
      localStorage.clear();
      if (saved) localStorage.setItem(THEME_KEY, saved);
      new Function(themeScript)();
      expect(root.dataset.tema).toBe(expected);
    }
  });

  it("guarda a escolha e acerta a cor da barra do browser; auto apaga-a", () => {
    setTheme("escuro");
    expect(localStorage.getItem(THEME_KEY)).toBe("escuro");
    expect(colors()).toEqual([THEME_BG.escuro, THEME_BG.escuro]);
    setTheme("auto");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(colors()).toEqual([THEME_BG.claro, THEME_BG.escuro]);
  });

  it("o botão sol/lua fixa o contrário do que está visível", () => {
    render(createElement(ThemeToggle));
    fireEvent.click(screen.getByRole("button", { name: "Mudar para modo escuro" }));
    expect(root.dataset.tema).toBe("escuro");
    expect(screen.getByRole("button", { name: "Mudar para modo claro" })).toBeTruthy();
  });

  it("o seletor do Perfil mostra e muda a escolha", () => {
    render(createElement(ThemeSwitcher));
    fireEvent.click(screen.getByRole("button", { name: "Claro" }));
    expect(root.dataset.tema).toBe("claro");
    act(() => setTheme("auto"));
    expect(screen.getByRole("button", { name: "Auto" }).getAttribute("aria-pressed")).toBe("true");
  });
});
