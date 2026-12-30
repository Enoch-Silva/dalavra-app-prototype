import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebHero, SLIDES, SLIDE_MS } from "./WebHero";

let canPlay = true;
let decode: () => Promise<void>;

beforeEach(() => {
  canPlay = true;
  decode = () => Promise.resolve();
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: canPlay, addEventListener: () => {}, removeEventListener: () => {} }));
  // O jsdom não tem decode() nem mede elementos.
  HTMLImageElement.prototype.decode = () => decode();
  vi.spyOn(HTMLImageElement.prototype, "getBoundingClientRect").mockReturnValue({ bottom: 800 } as DOMRect);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** A fotografia à vista (a única que não está escondida dos leitores de ecrã) e o texto à vista. */
const visible = () => screen.getByRole("img").getAttribute("alt");
const shownText = () => [...document.querySelectorAll('[data-active="true"]')].map((e) => e.firstElementChild?.textContent);
const mounted = () => document.querySelectorAll("img").length;

describe("WebHero", () => {
  it("passa por todas as fotografias, cada uma com o seu texto, a cada 7 segundos, e volta à primeira", async () => {
    expect(SLIDES.length).toBeGreaterThanOrEqual(5);
    expect(SLIDE_MS).toBe(7000);
    render(<WebHero />);
    for (const slide of [...SLIDES, SLIDES[0]]) {
      expect(visible()).toBe(slide.alt);
      expect(shownText()).toEqual([slide.title]);
      await wait(SLIDE_MS - 1);
      expect(visible()).toBe(slide.alt);
      expect(shownText()).toEqual([slide.title]);
      await wait(1);
    }
    expect(visible()).toBe(SLIDES[1].alt);
  });

  it("cada fotografia tem um texto diferente, mas o título da página não muda", async () => {
    expect(new Set(SLIDES.map((s) => s.title)).size).toBe(SLIDES.length);
    expect(new Set(SLIDES.map((s) => s.text)).size).toBe(SLIDES.length);
    render(<WebHero />);
    await wait(SLIDE_MS * 2);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual([SLIDES[0].title]);
  });

  it("ao abrir não há animação; depois cada texto entra com a sua", async () => {
    expect(new Set(SLIDES.map((s) => s.motion)).size).toBe(SLIDES.length);
    render(<WebHero />);
    const animated = () => [...document.querySelectorAll('[class*="animate-hero-"]')];
    expect(animated()).toEqual([]);
    for (const slide of [...SLIDES.slice(1), SLIDES[0]]) {
      await wait(SLIDE_MS);
      expect(animated().length).toBeGreaterThan(0);
      // Só se anima o texto à vista, e as palavras separadas continuam a formar a frase.
      expect(animated().every((e) => e.closest('[data-active="true"]'))).toBe(true);
      expect(shownText()).toEqual([slide.title]);
    }
  });

  it("só descarrega a fotografia seguinte, não todas de uma vez", async () => {
    render(<WebHero />);
    expect(mounted()).toBe(2);
    await wait(SLIDE_MS);
    expect(mounted()).toBe(3);
  });

  it("fica na primeira no telemóvel ou com «reduzir movimento»", async () => {
    canPlay = false;
    render(<WebHero />);
    await wait(SLIDE_MS * 3);
    expect(visible()).toBe(SLIDES[0].alt);
    expect(mounted()).toBe(1);
  });

  it("não avança com o hero fora do ecrã", async () => {
    vi.mocked(HTMLImageElement.prototype.getBoundingClientRect).mockReturnValue({ bottom: -10 } as DOMRect);
    render(<WebHero />);
    await wait(SLIDE_MS * 2);
    expect(visible()).toBe(SLIDES[0].alt);
  });

  it("se a fotografia falhar, mantém a atual e tenta outra vez", async () => {
    decode = () => Promise.reject(new Error("sem rede"));
    render(<WebHero />);
    await wait(SLIDE_MS);
    expect(visible()).toBe(SLIDES[0].alt);
    decode = () => Promise.resolve();
    await wait(SLIDE_MS);
    expect(visible()).toBe(SLIDES[1].alt);
  });
});
