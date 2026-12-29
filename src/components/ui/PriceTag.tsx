import { cn } from "@/lib/cn";
import { formatKz, formatUnit, type ProductUnit } from "@/lib/format";

type Props = { value: number; unit: ProductUnit; size?: "md" | "lg"; className?: string };

/** Etiqueta de preço sobre a fotografia, com ponta e furo, como numa banca. */
export function PriceTag({ value, unit, size = "md", className }: Props) {
  return (
    <span
      className={cn(
        "tag-shape inline-flex items-center gap-1 rounded-r-[9px] bg-tag pr-2.5 pl-[15px] whitespace-nowrap text-tag-ink",
        size === "lg" ? "h-[38px]" : "h-[30px] lg:h-[34px]",
        className,
      )}
    >
      <span aria-hidden="true" className="mr-[3px] size-[5px] rounded-full bg-tag-hole" />
      <span className={cn("font-bold", size === "lg" ? "text-[19px]" : "text-[14px] lg:text-[15px]")}>{formatKz(value)}</span>
      <span className="text-[11px] font-medium">{formatUnit(unit)}</span>
    </span>
  );
}
