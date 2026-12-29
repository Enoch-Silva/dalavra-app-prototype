import { cn } from "@/lib/cn";

/** Bloco cinzento enquanto os dados chegam. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-[14px] bg-fill", className)} />;
}

/** Texto para leitores de ecrã enquanto uma zona carrega. */
export function LoadingText({ children = "A carregar…" }: { children?: string }) {
  return (
    <span role="status" className="sr-only">
      {children}
    </span>
  );
}
