import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

type Props = {
  name: string | null | undefined;
  /** own: a própria conta, redonda e sempre no verde do talão. Os outros são quadrados arredondados com uma cor fixa por nome. */
  tone?: "own" | "other";
  size?: number;
  className?: string;
  /** Se faltar, o avatar é decorativo (aria-hidden). */
  label?: string;
};

// Cores dos avatares (plano, secção 3): iguais nos dois temas, sempre com texto branco.
const COLORS = ["bg-[#3C4B36]", "bg-[#7A4A50]", "bg-[#1B357E]", "bg-ticket"];

function colorOf(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 143 + c.codePointAt(0)!) % 65521;
  return COLORS[h % COLORS.length];
}

export function Avatar({ name, tone = "other", size = 44, className, label }: Props) {
  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.31), borderRadius: tone === "own" ? "50%" : Math.round(size * 0.325) }}
      className={cn("inline-flex shrink-0 items-center justify-center font-semibold text-white", tone === "own" ? "bg-ticket" : colorOf(name ?? ""), className)}
    >
      {initials(name)}
    </span>
  );
}
