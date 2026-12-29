import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Ensina ao tailwind-merge as cores do tema, para `className` poder substituir as do componente.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: [
        "ring", "bg", "surface", "fill", "seg", "ink", "ink2", "ink3", "line", "primary", "on-primary", "link", "sprout", "on-sprout",
        "bar", "bar-ink", "bar-fill", "bar-text", "tag", "tag-ink", "tag-hole",
        "ticket", "ticket-ink", "ticket-ink2", "ticket-fill", "ticket-line",
        "warn-bg", "warn-ink", "ok-bg", "ok-ink", "info-bg", "info-ink", "bad-bg", "bad-ink", "done-bg", "done-ink",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
