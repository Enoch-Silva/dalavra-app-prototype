import type { SVGProps } from "react";
import { cn } from "@/lib/cn";

// Ícones de traço do design que não têm igual no lucide-react.
// Os restantes vêm de lucide-react (mesma grelha 24×24, traço 2).

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, strokeWidth = 2, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Cesta (navegação e cabeçalho). */
export function BasketIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m15 11-1-7" />
      <path d="m9 11 1-7" />
      <path d="M3 11h18" />
      <path d="M4.5 11l1.6 8.1a1 1 0 0 0 1 .9h9.8a1 1 0 0 0 1-.9L19.5 11" />
    </Svg>
  );
}

/** Pedidos (talão). */
export function ReceiptIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </Svg>
  );
}

/** Banca do produtor (ao lado do nome do produtor nos cartões). */
export function StoreIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10v10h16V10" />
      <path d="M3 10l2-6h14l2 6zM10 20v-5h4v5" />
    </Svg>
  );
}

/** Entrega (carrinha). */
export function TruckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M2 6h12v10H2z" />
      <path d="M14 9h4l4 4v3h-8" />
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="18" r="2" />
    </Svg>
  );
}

/** Filtros (três linhas com botões). */
export function FiltersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </Svg>
  );
}

/** Localização. */
export function PinIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </Svg>
  );
}

/** Grelha (categoria «Todos» e «Painel»). */
export function GridIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </Svg>
  );
}

/** Casa (Início). */
export function HomeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-5.5h-5V21H5a1 1 0 0 1-1-1z" />
    </Svg>
  );
}

/** Pessoa (Perfil). */
export function UserIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
    </Svg>
  );
}

/** Caixa (Produtos do produtor). */
export function BoxIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
    </Svg>
  );
}

/** Rebento: o símbolo do logótipo (opção A). */
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ display: "block", flex: "0 0 auto" }}
    >
      <rect width="64" height="64" rx="15" fill="#006E01" />
      <path d="M14 47c5.5-3.2 11.6-4.8 18-4.8s12.5 1.6 18 4.8" fill="none" stroke="#13EC13" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M19 55c4.2-2.2 8.5-3.3 13-3.3s8.8 1.1 13 3.3" fill="none" stroke="#13EC13" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M32 42V25" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M32 31c-8.5 0-14-5-14.5-13 8.2 0 14 4.6 14.5 13z" fill="#FFFFFF" />
      <path d="M32 26c.6-9 6.8-14.6 16-15 0 9-6.4 15-16 15z" fill="#FFFFFF" />
    </svg>
  );
}

/** Sol (modo claro). */
export function SunIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" />
    </Svg>
  );
}

/** Lua (modo escuro). */
export function MoonIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
    </Svg>
  );
}

/** Meio claro, meio escuro (Auto). */
export function AutoThemeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4v16M12 8h5.5M12 12h8M12 16h5.5" />
    </Svg>
  );
}

/** Sulcos: as linhas do logótipo ampliadas. Só na faixa «Quero vender». */
export function Furrows({ wide = false, className }: { wide?: boolean; className?: string }) {
  const lines = wide
    ? ["M-20 64C288 10 862 10 1170 64", "M-20 82C288 28 862 28 1170 82", "M-20 99C288 45 862 45 1170 99"]
    : ["M-20 57C42 3 128 3 190 57", "M-20 69C42 15 128 15 190 69", "M-20 81C42 27 128 27 190 81"];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={wide ? "0 0 1150 80" : "0 0 170 56"}
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--sprout)"
      strokeWidth="7"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={cn("pointer-events-none absolute bottom-0 left-0 w-full opacity-[0.32]", wide ? "h-20" : "h-14", className)}
    >
      {lines.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
