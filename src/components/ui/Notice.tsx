import { Check, CircleHelp, Info, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "ok" | "warn" | "info" | "help" | "danger";

const tones: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok-ink",
  warn: "bg-warn-bg text-warn-ink",
  info: "bg-info-bg text-info-ink",
  help: "bg-fill text-ink2",
  danger: "bg-bad-bg text-bad-ink",
};

const icons: Record<Tone, ReactNode> = {
  ok: <Check size={18} aria-hidden className="shrink-0" />,
  warn: <ShieldAlert size={18} aria-hidden className="shrink-0" />,
  info: <Info size={18} aria-hidden className="shrink-0" />,
  help: <CircleHelp size={18} aria-hidden className="shrink-0" />,
  danger: <ShieldAlert size={18} aria-hidden className="shrink-0" />,
};

type Props = { tone?: Tone; title?: ReactNode; children?: ReactNode; icon?: ReactNode | false; className?: string; role?: "status" | "alert" };

/** Caixa de aviso (ok, aviso, info) e caixa de ajuda (help). */
export function Notice({ tone = "help", title, children, icon, className, role }: Props) {
  return (
    <div role={role} className={cn("flex gap-2.5 rounded-[18px] px-3.5 py-[13px]", tones[tone], className)}>
      {icon === false ? null : (icon ?? icons[tone])}
      <div className="flex min-w-0 flex-col gap-0.5 text-[12px] leading-[18px]">
        {title && <p className="m-0 text-[14px] font-semibold">{title}</p>}
        {children && <div className="m-0">{children}</div>}
      </div>
    </div>
  );
}
