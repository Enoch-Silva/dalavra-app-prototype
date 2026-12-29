import Link from "next/link";
import { cn } from "@/lib/cn";
import { LogoMark } from "./icons";

type Props = { href?: string; label?: string; size?: number; className?: string; };

/** Logótipo escolhido: opção A, Rebento. */
export function Logo({ href = "/", label = "daLavra, início", size, className }: Props) {
  const content = (
    <>
      <LogoMark size={size ?? 34} className={size ? undefined : "lg:size-[38px]"} />
      <span className="text-[20px] lg:text-[22px] font-bold tracking-[-0.02em]">
        <span className="text-ink">da</span>
        <span className="text-link">Lavra</span>
      </span>
    </>
  );
  return (
    <Link href={href} aria-label={label} className={cn("flex shrink-0 min-h-11 items-center gap-[9px] no-underline", className)}>
      {content}
    </Link>
  );
}
