export type Theme = "claro" | "escuro" | "auto";

export const THEME_KEY = "tema";

/** --bg de cada tema, para o theme-color do browser. */
export const THEME_BG = { claro: "#F5F8F3", escuro: "#0F160C" } as const;

export function isTheme(value: unknown): value is Theme {
  return value === "claro" || value === "escuro" || value === "auto";
}

/** Corre no <head>, antes de pintar: evita o clarão branco para quem escolheu escuro. */
export const themeScript = `(function(){var t;try{t=localStorage.getItem('${THEME_KEY}')}catch(e){}document.documentElement.dataset.tema=(t==='claro'||t==='escuro')?t:'auto'})()`;
