import { cn } from "@/lib/cn";
import { formatKz } from "@/lib/format";

type Props = { value: number; strike?: boolean; className?: string };

/** Valor em kwanzas; riscado nos pedidos cancelados. */
export function Price({ value, strike, className }: Props) {
  return <span className={cn("font-bold whitespace-nowrap", strike && "text-ink3 line-through", className)}>{formatKz(value)}</span>;
}
