import { BoxIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { productImageUrl } from "@/lib/env";
import { smallVariant } from "@/lib/images";

type Props = {
  /** Caminho guardado em product_images.path (versão grande). Mostra-se a de 400 px. */
  path: string | null;
  size: number;
  /** Texto alternativo; vazio quando o nome já está ao lado. */
  alt?: string;
  dim?: boolean;
  className?: string;
};

/** Miniatura de produto (12, w09): versão de 400 px, carregada só quando aparece. */
export function ProductThumb({ path, size, alt = "", dim, className }: Props) {
  const src = path ? productImageUrl(smallVariant(path)) : null;
  const cls = cn("shrink-0 rounded-2xl object-cover", dim && "opacity-55", className);
  if (!src) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size }}
        className={cn(cls, "flex items-center justify-center bg-fill text-ink3")}
      >
        <BoxIcon size={Math.round(size * 0.4)} />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- as imagens já vêm comprimidas do telemóvel (images.unoptimized)
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      style={{ width: size, height: size }}
      className={cls}
    />
  );
}
