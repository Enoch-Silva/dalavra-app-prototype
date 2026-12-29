"use client";

import { Send } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { StoreIcon, TruckIcon } from "@/components/ui/icons";
import { useNow } from "@/features/produtor/use-now";
import { cn } from "@/lib/cn";
import { isWindowOver, quickDayLabel, quickDays, TIME_WINDOWS, todayISO, type TimeWindow } from "@/lib/dates";
import { fulfillmentWords } from "@/lib/order-status";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { useOrderRpc } from "./actions";
import { placeLine } from "./labels";
import type { OrderRole } from "./types";

type Order = Tables<"orders">;

type FormProps = {
  order: Order;
  role: OrderRole;
  onChanged: () => void;
  onSent?: () => void;
  layout: "sheet" | "card";
};

/** Onde se entrega ou levanta, escolhido pelo cliente. */
function PlaceBox({ order, sheet }: { order: Order; sheet: boolean }) {
  const fw = fulfillmentWords(order.fulfillment);
  const delivery = order.fulfillment === "delivery";
  const Icon = delivery ? TruckIcon : StoreIcon;
  return (
    <div className={cn("flex gap-3", sheet && "rounded-[18px] bg-surface p-3.5")}>
      <Icon size={22} className="shrink-0" />
      <div className="min-w-0">
        <div className="text-[12px] text-ink3">{fw.place}, escolha do cliente</div>
        <div className="text-[14px] leading-5 font-semibold">{placeLine(order)}</div>
        {order.place_reference && <div className="text-[12px] text-ink3">{delivery ? `Ref.: ${order.place_reference}` : order.place_reference}</div>}
      </div>
    </div>
  );
}

function ChipGroup({ label, sheet, children }: { label: string; sheet: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="m-0 text-[13px] font-semibold">
        {label}
      </h3>
      <div className={cn("grid gap-1.5", sheet ? "grid-cols-4 max-[340px]:grid-cols-2" : "grid-cols-2")}>{children}</div>
    </div>
  );
}

/** Dia ou hora: 48 px; por escolher é branco na folha e verde-claro no cartão. */
function Option({ sheet, className, ...props }: ComponentProps<typeof Chip> & { sheet: boolean }) {
  return <Chip className={cn("min-h-12 px-1.5 py-1 disabled:cursor-not-allowed", sheet && !props.pressed && "bg-surface", className)} {...props} />;
}

/**
 * Dia, hora e nota da proposta (18 e w12): três dias rápidos, «Outro dia» e quatro horários.
 * Serve o produtor («Propor entrega») e as duas partes em «Sugerir outra».
 */
export function ProposeForm({ order, role, onChanged, onSent, layout }: FormProps) {
  const sheet = layout === "sheet";
  const now = useNow();
  const { busy, run } = useOrderRpc(onChanged);
  const [picked, setPicked] = useState<string | null>(null);
  const [other, setOther] = useState<string | null>(null);
  const [window, setWindow] = useState<TimeWindow | null>(null);
  const [note, setNote] = useState("");

  const today = todayISO(now);
  const date = other ?? picked;
  const past = !!date && date < today;
  const over = !!date && !!window && isWindowOver(date, window, now);
  const ready = !!date && !past && !!window && !over;
  const to = role === "producer" ? "o cliente" : "o produtor";
  const fw = fulfillmentWords(order.fulfillment);

  const help = (
    <p className="m-0 text-[12px] leading-[18px] text-ink3">
      {to[0].toUpperCase() + to.slice(1)} pode aceitar ou sugerir outra hora.{" "}
      {layout === "sheet" ? `Depois de aceite, o pedido mostra ${fw.noun === "entrega" ? "a entrega combinada" : "o levantamento combinado"}.` : "Fica registado no pedido."}
    </p>
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready || busy) return;
        const sent = await run(() =>
          createClient().rpc("propose_delivery", { p_order: order.id, p_date: date, p_window: window, p_note: note.trim() || null }),
        );
        if (sent) onSent?.();
      }}
    >
      <PlaceBox order={order} sheet={sheet} />

      <ChipGroup label="Dia" sheet={sheet}>
        {quickDays(now).map((day) => (
          <Option
            sheet={sheet}
            key={day}
            pressed={other === null && picked === day}
            onClick={() => {
              setPicked(day);
              setOther(null);
            }}
          >
            {quickDayLabel(day, now)}
          </Option>
        ))}
        <Option sheet={sheet} pressed={other !== null} aria-expanded={other !== null} onClick={() => setOther((v) => v ?? "")}>
          Outro dia
        </Option>
      </ChipGroup>
      {other !== null && (
        <Field label="Escolha o dia" type="date" min={today} value={other} onChange={(e) => setOther(e.target.value)} error={past ? "Escolha hoje ou outro dia." : undefined} />
      )}

      <ChipGroup label="Hora" sheet={sheet}>
        {TIME_WINDOWS.map((w) => {
          const disabled = !!date && isWindowOver(date, w, now);
          return (
            <Option key={w} sheet={sheet} pressed={window === w && !disabled} disabled={disabled} onClick={() => setWindow(w)}>
              {w}
            </Option>
          );
        })}
      </ChipGroup>

      <Field label={`Nota para ${to}`} optional maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />

      {layout === "sheet" && help}
      <Button type="submit" size="lg" block icon={<Send size={18} aria-hidden />} loading={busy} disabled={!ready}>
        Enviar proposta
      </Button>
      {layout === "card" && help}
    </form>
  );
}

/** Folha «Propor entrega» / «Sugerir outra» (diálogo no web). */
export function ProposeSheet({ open, onClose, title, ...form }: Omit<FormProps, "layout" | "onSent"> & { open: boolean; onClose: () => void; title: string }) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      {/* Desmonta ao fechar: a próxima proposta começa em branco. */}
      {open && <ProposeForm {...form} layout="sheet" onSent={onClose} />}
    </BottomSheet>
  );
}
