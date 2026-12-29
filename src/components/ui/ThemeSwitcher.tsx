"use client";

import { setTheme, useDarkVisible, useTheme } from "@/lib/theme";
import { cn } from "@/lib/cn";
import { AutoThemeIcon, MoonIcon, SunIcon } from "./icons";
import { SegmentedControl } from "./SegmentedControl";

const OPTIONS = [
  { value: "claro", label: "Claro", icon: <SunIcon size={16} /> },
  { value: "escuro", label: "Escuro", icon: <MoonIcon size={16} /> },
  { value: "auto", label: "Auto", icon: <AutoThemeIcon size={16} /> },
] as const;

/** Perfil → Aparência (08, w06). */
export function ThemeSwitcher({ className }: { className?: string }) {
  return <SegmentedControl label="Aparência" value={useTheme()} onChange={setTheme} options={OPTIONS} className={cn("[&_button]:font-semibold", className)} />;
}

/** Botão sol/lua do cabeçalho web: passa para o contrário do que está visível e fixa a escolha. */
export function ThemeToggle({ className }: { className?: string }) {
  const dark = useDarkVisible();
  const label = dark ? "Mudar para modo claro" : "Mudar para modo escuro";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setTheme(dark ? "claro" : "escuro")}
      className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-ink transition-colors hover:bg-fill", className)}
    >
      {dark ? <SunIcon size={20} /> : <MoonIcon size={20} />}
    </button>
  );
}
