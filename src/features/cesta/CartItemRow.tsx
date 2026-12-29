"use client";

import { Trash2 } from "lucide-react";
import { QtyStepper } from "@/components/ui";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { formatKz, UNIT_LABEL } from "@/lib/format";
import type { CartNotice, ItemProblem } from "./snapshot";
import type { CartItem } from "./store";
import { productThumbUrl } from "./thumb";

type Props = {
  item: CartItem;
  notices?: CartNotice[];
  problem: ItemProblem | null;
  /** Erro do envio (ou da verificação) que se refere a este produto. */
  error?: string | null;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
};

const text = (code: string, name: string) => errorMessage({ message: code }, name).message;

/** Artigo da cesta (design 03 e w03): foto, nome, preço unitário, quantidade, total e remover. */
export function CartItemRow({ item, notices = [], problem, error, onQuantity, onRemove }: Props) {
  const src = productThumbUrl(item.imagePath);
  const priceNotice = notices.find((n) => n.kind === "price");
  const messages: { tone: "warn" | "danger"; text: string }[] = [];
  if (problem === "unavailable") messages.push({ tone: "danger", text: text("PRODUCT_UNAVAILABLE", item.name) });
  else if (problem === "soldout") messages.push({ tone: "danger", text: text("OUT_OF_STOCK", item.name) });
  else {
    if (priceNotice) messages.push({ tone: "warn", text: text("PRICE_CHANGED", item.name) });
    if (notices.some((n) => n.kind === "stock")) messages.push({ tone: "warn", text: text("OUT_OF_STOCK", item.name) });
  }
  if (error && !messages.some((m) => m.text === error)) messages.push({ tone: "danger", text: error });

  return (
    <div id={`artigo-${item.productId}`} className="scroll-mt-24 lg:scroll-mt-0">
      <div
        className={cn(
          "grid grid-cols-[78px_minmax(0,1fr)_auto] gap-x-3 gap-y-2 [grid-template-areas:'img_info_total'_'img_step_trash']",
          "lg:grid-cols-[72px_minmax(0,1fr)_auto_minmax(84px,auto)_44px] lg:items-center lg:gap-x-3.5 lg:[grid-template-areas:'img_info_step_total_trash']",
          "lg:grid-cols-[72px_minmax(0,1fr)_auto_96px_44px] lg:items-center lg:gap-x-4 lg:[grid-template-areas:'img_info_step_total_trash']",
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- imagens já comprimidas; sem otimização paga
          <img
            src={src}
            alt={item.name}
            width={78}
            height={88}
            loading="lazy"
            decoding="async"
            className={cn("h-[88px] w-[78px] self-start rounded-[18px] object-cover [grid-area:img] lg:size-[72px] lg:self-center", problem && "opacity-60")}
          />
        ) : (
          <span aria-hidden="true" className="h-[88px] w-[78px] self-start rounded-[18px] bg-fill [grid-area:img] lg:size-[72px] lg:self-center" />
        )}
        <div className="flex min-w-0 flex-col [grid-area:info]">
          <span className="text-[14px] leading-[19px] font-semibold lg:text-[15px] lg:leading-[22px]">{item.name}</span>
          <span className="text-[12px] text-ink3 lg:text-[13px]">
            {priceNotice && (
              <>
                <s className="text-ink3">{formatKz(priceNotice.from)}</s>{" "}
              </>
            )}
            {formatKz(item.price)} / {UNIT_LABEL[item.unit]}
          </span>
        </div>
        <span className="self-start text-right text-[14px] font-bold whitespace-nowrap [grid-area:total] lg:self-center lg:text-[16px]">
          {formatKz(item.price * item.quantity)}
        </span>
        <div className="flex items-center [grid-area:step]">
          {problem !== "unavailable" && problem !== "soldout" && (
            <QtyStepper
              value={item.quantity}
              onChange={onQuantity}
              unit={item.unit}
              name={item.name}
              max={Math.max(item.stock, item.quantity)}
            />
          )}
        </div>
        <button
          type="button"
          aria-label={`Remover ${item.name}`}
          title={`Remover ${item.name}`}
          onClick={onRemove}
          className="relative flex size-9 items-center justify-center self-center justify-self-end rounded-[14px] text-ink3 [grid-area:trash] before:absolute before:-inset-1 hover:text-bad-ink lg:size-11 lg:before:hidden"
        >
          <Trash2 size={18} aria-hidden />
        </button>
      </div>
      {messages.length > 0 && (
        <div role={messages.some((m) => m.tone === "danger") ? "alert" : "status"} className="mt-2.5 flex flex-col gap-1.5">
          {messages.map((m) => (
            <p
              key={m.text}
              className={cn(
                "m-0 rounded-[14px] px-3.5 py-2.5 text-[12px] leading-[17px]",
                m.tone === "danger" ? "bg-bad-bg text-bad-ink" : "bg-warn-bg text-warn-ink",
              )}
            >
              {m.text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
