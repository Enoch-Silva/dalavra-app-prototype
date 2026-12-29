import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Props = HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "article" | "li"; padded?: boolean };

/** Cartão sobre o fundo da página, sem contorno. */
export function Card({ as: Tag = "div", padded = true, className, ...props }: Props) {
  return <Tag className={cn("rounded-[24px] bg-surface lg:rounded-[26px]", padded && "px-4 py-[18px] lg:p-5", className)} {...props} />;
}
