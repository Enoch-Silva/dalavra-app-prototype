import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconLink } from "./IconButton";

type Props = {
  title: ReactNode;
  subtitle?: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  /** Por omissão só aparece no telemóvel (no web há o cabeçalho do shell). */
  always?: boolean;
  className?: string;
};

/**
 * Cabeçalho dos ecrãs mobile. Com «voltar», uma linha compacta (03, 11, 13, 17);
 * sem ele, título grande de ecrã principal (05, 12).
 */
export function TopBar({ title, subtitle, backHref, backLabel = "Voltar", actions, always, className }: Props) {
  if (!backHref) {
    return (
      <header className={cn("flex items-start justify-between gap-2.5 px-5 pt-[22px] pb-1", !always && "lg:hidden", className)}>
        <div className="min-w-0">
          <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em]">{title}</h1>
          {subtitle && <p className="m-0 mt-1 text-[13px] leading-[21px] text-ink2">{subtitle}</p>}
        </div>
        {actions}
      </header>
    );
  }
  return (
    <header className={cn("flex shrink-0 items-center gap-3 px-4 pt-3.5 pb-2.5", !always && "lg:hidden", className)}>
      <IconLink href={backHref} label={backLabel} variant="soft">
        <ChevronLeft size={20} aria-hidden />
      </IconLink>
      <div className="flex min-w-0 flex-1 flex-col">
        <h1 className="m-0 truncate text-[17px] leading-[23px] font-semibold">{title}</h1>
        {subtitle && <span className="text-[12px] text-ink3">{subtitle}</span>}
      </div>
      {actions}
    </header>
  );
}
