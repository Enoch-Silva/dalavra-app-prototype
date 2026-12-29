import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

type Props = { icon: ReactNode; title: string; children: ReactNode; actions: ReactNode; tone?: "soft" | "warn" };

/** 404 e erro (Fase 11, por desenhar): coluna estreita como o ecrã sem rede. */
export function FullPageMessage({ icon, title, children, actions, tone = "soft" }: Props) {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col items-center justify-center gap-4 bg-bg px-6 py-10 text-center">
      <Logo />
      <span
        aria-hidden="true"
        className={
          tone === "warn"
            ? "flex size-16 items-center justify-center rounded-[22px] bg-warn-bg text-warn-ink"
            : "flex size-16 items-center justify-center rounded-[22px] bg-sprout text-on-sprout"
        }
      >
        {icon}
      </span>
      <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em]">{title}</h1>
      <p className="m-0 text-[14px] leading-[22px] text-ink2">{children}</p>
      <div className="mt-2 flex w-full flex-col gap-2">{actions}</div>
    </main>
  );
}
