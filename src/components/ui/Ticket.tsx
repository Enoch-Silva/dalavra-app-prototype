import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = {
  /** Parte de cima: valor, estado. */
  children: ReactNode;
  /** Parte de baixo, depois do picotado: número, referência, botões. */
  footer: ReactNode;
  className?: string;
  as?: "div" | "section";
} & Pick<React.AriaAttributes, "aria-label" | "aria-labelledby">;

/** Talão: tudo o que é pagamento. Verde-escuro com picotado; os recortes têm a cor da página. */
export function Ticket({ children, footer, className, as: Tag = "div", ...aria }: Props) {
  const notch = "absolute top-0 size-5 rounded-full bg-bg";
  return (
    <Tag className={cn("on-dark shrink-0 overflow-hidden rounded-[22px] bg-ticket text-ticket-ink lg:rounded-[26px]", className)} {...aria}>
      <div className="px-5 pt-[18px] pb-1.5">{children}</div>
      <div aria-hidden="true" className="relative h-5">
        <span className={cn(notch, "-left-2.5")} />
        <span className={cn(notch, "-right-2.5")} />
        <span className="absolute inset-x-[18px] top-[9px] border-t-2 border-dashed border-ticket-line" />
      </div>
      <div className="px-5 pt-1.5 pb-[18px]">{footer}</div>
    </Tag>
  );
}
