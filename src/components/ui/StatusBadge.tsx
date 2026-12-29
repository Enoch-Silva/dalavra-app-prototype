import { cn } from "@/lib/cn";
import { orderStatus, STATUS_LABEL, type StatusKey, type StatusTone } from "@/lib/order-status";
import type { Tables } from "@/lib/supabase/database.types";

const tones: Record<StatusTone, string> = {
  warn: "bg-warn-bg text-warn-ink",
  ok: "bg-ok-bg text-ok-ink",
  info: "bg-info-bg text-info-ink",
  done: "bg-done-bg text-done-ink",
  danger: "bg-bad-bg text-bad-ink",
};

type Props =
  | { order: Pick<Tables<"orders">, "status" | "payment_status">; status?: never; className?: string }
  | { status: StatusKey; order?: never; className?: string };

/** Etiqueta do estado do pedido (secção 6). */
export function StatusBadge({ order, status, className }: Props) {
  const s = order ? orderStatus(order) : { label: STATUS_LABEL[status!], tone: toneOf(status!) };
  return (
    <span className={cn("inline-flex h-[26px] shrink-0 items-center rounded-lg px-2.5 text-[12px] font-semibold", tones[s.tone], className)}>
      {s.label}
    </span>
  );
}

function toneOf(key: StatusKey): StatusTone {
  return ({ pending: "warn", paid: "ok", confirmed: "info", delivered: "done", cancelled: "danger" } as const)[key];
}

/** Etiqueta genérica com as mesmas cores. */
export function Badge({ tone, children, className }: { tone: StatusTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-[26px] shrink-0 items-center rounded-lg px-2.5 text-[12px] font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}
