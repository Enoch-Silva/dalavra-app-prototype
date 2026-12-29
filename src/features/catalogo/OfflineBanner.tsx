import { RotateCw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Faixa «Sem internet» do ecrã 26, no catálogo e na página de recurso sem rede (onde é o título). */
export function OfflineBanner({ heading: Heading = "p", className, children }: { heading?: "h1" | "p"; className?: string; children: ReactNode }) {
  return (
    <div role="status" className={cn("mx-4 flex flex-col items-start gap-2.5 rounded-[24px] bg-warn-bg p-[18px] text-warn-ink lg:mx-0", className)}>
      <WifiOff size={30} aria-hidden />
      <Heading className="m-0 text-[24px] font-semibold">Sem internet</Heading>
      <p className="m-0 -mt-1 text-[13px] leading-5">{children}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex min-h-11 items-center gap-2 rounded-[14px] bg-bar px-4 text-[13px] font-semibold text-bar-text"
      >
        <RotateCw size={16} aria-hidden />
        Tentar de novo
      </button>
    </div>
  );
}
