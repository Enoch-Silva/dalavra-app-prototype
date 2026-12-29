"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { syncThemeColor } from "@/lib/theme";

/** Com o tema forçado, corrige o theme-color que o servidor escreveu (também depois de navegar). */
export function ThemeColor() {
  const pathname = usePathname();
  useEffect(() => syncThemeColor(), [pathname]);
  return null;
}
