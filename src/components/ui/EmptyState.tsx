import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string };

export function EmptyState({ icon, title, children, action, className }: Props) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-[26px] bg-surface px-6 py-10 text-center", className)}>
      {icon && (
        <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-[22px] bg-fill text-link">
          {icon}
        </span>
      )}
      <h2 className="m-0 text-[18px] font-semibold">{title}</h2>
      {children && <div className="max-w-[320px] text-[13px] leading-[20px] text-ink3">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
